import { cpuKeys, gpuKeys } from '../../site/lib/match.js';

const ENDPOINTS = {
  gpus: 'https://www.techpowerup.com/gpu-specs/api/mcp',
  cpus: 'https://www.techpowerup.com/cpu-specs/api/mcp',
};

async function callTool(endpoint, name, fetchImpl) {
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'user-agent': 'GameCardAI/1.0 (non-commercial compatibility catalog)',
    },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: { name, arguments: {} },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`TechPowerUp ${name}: HTTP ${response.status}`);
  const envelope = await response.json();
  if (envelope.error || envelope.result?.isError) throw new Error(`TechPowerUp ${name}: ${JSON.stringify(envelope.error || envelope.result)}`);
  const text = envelope.result?.content?.find(item => item.type === 'text')?.text;
  if (!text) throw new Error(`TechPowerUp ${name}: response contained no catalog data`);
  const payload = JSON.parse(text);
  if (payload.status !== 'success' || !Array.isArray(payload.results) || !payload.results.length) {
    throw new Error(`TechPowerUp ${name}: invalid or empty catalog response`);
  }
  return payload.results.filter(item => Number.isFinite(+item.id) && item.name);
}

const yearOf = value => String(value || '').match(/\b(?:19|20)\d{2}\b/)?.[0] * 1 || null;
const vendorOf = value => /nvidia|geforce/i.test(value) ? 'NVIDIA'
  : /amd|ati|radeon/i.test(value) ? 'AMD'
    : /intel|arc/i.test(value) ? 'Intel' : value || 'Unknown';

function gpuRecord(item, updatedAt) {
  const id = gpuKeys(`${item.manufacturer} ${item.name}`)[0];
  const performance = +item.relativePerformance?.score;
  if (!id) return null;
  const vram = +item.memSize > 0 ? Math.round(+item.memSize / 1024) : null;
  return {
    id, name: item.name,
    ...(performance > 0 ? {
      score: Math.round(performance * 250),
      scoreSource: item.relativePerformance?.isEstimated ? 'TechPowerUp estimated relative gaming performance' : 'TechPowerUp relative gaming performance',
    } : {}),
    ...(vram ? { vram } : {}), vendor: vendorOf(item.manufacturer), year: yearOf(item.released),
    tdp: item.tdp ?? null, source: 'TechPowerUp', sourceUrl: item.url,
    sourceUpdatedAt: updatedAt,
  };
}

function upsertGpu(base, imported, updatedAt) {
  const byId = new Map(base.map(item => [item.id, item]));
  const added = [];
  for (const row of imported) {
    const next = gpuRecord(row, updatedAt);
    if (!next) continue;
    const old = byId.get(next.id);
    if (!old && !(next.score > 0)) continue;
    // The API can list 8 GB and 16 GB variants under the same checker alias.
    // Keep the larger memory variant for the single shared compatibility entry.
    if (old && (old.vram || 0) > (next.vram || 0)) continue;
    if (!old) added.push(next.name);
    byId.set(next.id, { ...old, ...next, name: old?.name || next.name });
  }
  return { items: [...byId.values()], added };
}

function cpuRecord(item, base, updatedAt) {
  const id = cpuKeys(item.name)[0];
  const cores = +item.cores;
  if (!id || !(cores > 0)) return null;
  const year = yearOf(item.released);
  const vendor = vendorOf(item.manufacturer);
  const refs = base.filter(cpu => cpu.vendor === vendor && cpu.cores > 0 && cpu.score > 0 && !cpu.scoreSource);
  const reference = refs.sort((a, b) => Math.abs(a.cores - cores) - Math.abs(b.cores - cores))[0];
  // TPU provides CPU specifications but no relative gaming benchmark. Preserve known
  // checker scores; mark estimates for newly listed CPUs as estimates from TPU specs.
  const old = base.find(cpu => cpu.id === id);
  const referenceClock = reference?.baseClockMhz || 3500;
  const score = old?.score || (reference
    ? Math.round(reference.score * Math.pow(cores / reference.cores, 0.65) * Math.pow((+item.baseClockMhz || referenceClock) / referenceClock, 0.75))
    : null);
  if (!(score > 0)) return null;
  return {
    ...(old || {}), id, name: old?.name || item.name, score, cores, vendor, year,
    threads: item.threads ?? null, baseClockMhz: item.baseClockMhz ?? null,
    tdp: item.tdpW ?? null, socket: item.socket || null,
    source: 'TechPowerUp', sourceUrl: item.url, sourceUpdatedAt: updatedAt,
    ...(!old ? { scoreSource: 'estimated from TechPowerUp core and clock specifications' } : {}),
  };
}

function upsertCpu(base, imported, updatedAt) {
  const byId = new Map(base.map(item => [item.id, item]));
  const added = [];
  for (const row of imported) {
    const next = cpuRecord(row, [...byId.values()], updatedAt);
    if (!next) continue;
    if (!byId.has(next.id)) added.push(next.name);
    byId.set(next.id, { ...byId.get(next.id), ...next });
  }
  return { items: [...byId.values()], added };
}

export async function refreshTechPowerUp({ fetchImpl = fetch } = {}) {
  const [gpuRows, cpuRows] = await Promise.all([
    callTool(ENDPOINTS.gpus, 'search_gpu_cards', fetchImpl),
    callTool(ENDPOINTS.cpus, 'search_cpus', fetchImpl),
  ]);
  return { gpuRows, cpuRows };
}

export function mergeTechPowerUp(gpus, cpus, { gpuRows, cpuRows }, now = new Date()) {
  const updatedAt = now.toISOString();
  return {
    gpus: upsertGpu(gpus, gpuRows, updatedAt),
    cpus: upsertCpu(cpus, cpuRows, updatedAt),
  };
}

// Shared by the browser app and the Node updater (pure ES module, no DOM).

/* ---------- name -> canonical component id ---------- */

export function gpuKeys(text = '') {
  const t = String(text).toLowerCase().replace(/geforce|nvidia|radeon|amd|intel|graphics|series/g, ' ');
  const laptop = /laptop|mobile|max-q|notebook/.test(t);
  const out = [];
  let m;
  const nv = /\b(rtx|gtx|gt)\s*-?\s*(\d{3,4})(?:\s*(ti))?(?:\s*(super))?/g;
  while ((m = nv.exec(t))) out.push(`${m[1]}-${m[2]}${m[3] ? '-ti' : ''}${m[4] ? '-super' : ''}${laptop ? '-laptop' : ''}`);
  const amd = /\b(rx|r9|r7)\s*-?\s*(\d{3,4})(?:\s*(xtx|xt|gre))?/g;
  while ((m = amd.exec(t))) out.push(`${m[1]}-${m[2]}${m[3] ? '-' + m[3] : ''}`);
  const vega = /vega\s*-?\s*(56|64)/g;
  while ((m = vega.exec(t))) out.push(`rx-vega-${m[1]}`);
  const arc = /\barc\s*(?:pro\s*)?([ab])\s*-?\s*(\d{3})/g;
  while ((m = arc.exec(t))) out.push(`arc-${m[1]}${m[2]}`);
  if (/radeon\s*890m|890m/.test(t)) out.push('igpu-radeon-890m');
  if (/780m/.test(t)) out.push('igpu-radeon-780m');
  if (/iris\s*xe/.test(t)) out.push('igpu-intel-iris-xe');
  if (/uhd\s*(graphics)?\s*6\d\d/.test(t)) out.push('igpu-intel-uhd-630');
  if (/vega\s*8\b/.test(t)) out.push('igpu-vega-8');
  return out;
}

export function cpuKeys(text = '') {
  const t = String(text).toLowerCase();
  const out = [];
  let m;
  const ultra = /ultra\s*([3579])\s*-?\s*(\d{3})\s*([a-z]{0,2})/g;
  while ((m = ultra.exec(t))) out.push(`ultra-${m[1]}-${m[2]}${m[3].includes('k') ? 'k' : ''}`);
  const intel = /\bi([3579])\s*-?\s*(\d{4,5})\s*([a-z]{0,2})/g;
  while ((m = intel.exec(t))) out.push(`i${m[1]}-${m[2]}${m[3].includes('k') ? 'k' : ''}`);
  const ryzen = /ryzen\s*(?:ai\s*)?([3579])\s*-?\s*(\d{4})\s*(x3d|xt|x|gt|g)?/g;
  while ((m = ryzen.exec(t))) out.push(`ryzen-${m[1]}-${m[2]}${m[3] ? m[3] === 'xt' ? 'x' : m[3] : ''}`);
  const fx = /\bfx[-\s]?(\d{4})/g;
  while ((m = fx.exec(t))) out.push(`fx-${m[1]}`);
  return out;
}

/** Resolve a free-text component description to the *weakest* known match (an "or equivalent" list passes if any one is met). */
export function resolveScore(keys, table) {
  const hits = keys.map(k => table.get(k)).filter(Boolean);
  if (!hits.length) return null;
  return hits.reduce((a, b) => (a.score <= b.score ? a : b));
}

/* ---------- compatibility engine ---------- */

export const RESOLUTIONS = {
  1080: { label: '1080p', mult: 1 },
  1440: { label: '1440p', mult: 1.55 },
  2160: { label: '4K', mult: 2.7 },
};

export const TIERS = ['no', 'min', 'rec', 'ultra'];
export const VERDICT = {
  ultra: { label: 'Runs great', short: 'Max settings', cls: 'ultra' },
  rec: { label: 'Runs well', short: 'High settings', cls: 'rec' },
  min: { label: 'Playable', short: 'Low settings', cls: 'min' },
  no: { label: "Won't run well", short: 'Below minimum', cls: 'no' },
};

const tierOf = (ratioMin, ratioRec, ratioUltra) =>
  ratioUltra != null && ratioUltra >= 1 ? 'ultra' : ratioRec >= 1 ? 'rec' : ratioMin >= 1 ? 'min' : 'no';

/**
 * @param game  {req:{min,rec,ultra?}, ...}
 * @param pc    {gpu:{score,vram}, cpu:{score}, ram:number, res:1080|1440|2160}
 * @param db    {gpu: Map, cpu: Map}
 */
export function evaluate(game, pc, db) {
  const mult = (RESOLUTIONS[pc.res] || RESOLUTIONS[1080]).mult;
  const sc = (kind, id) => (id && db[kind].get(id)?.score) || null;

  const gMin = sc('gpu', game.req.min.gpu), gRec = sc('gpu', game.req.rec.gpu);
  const gUlt = sc('gpu', game.req.ultra?.gpu) || (gRec ? gRec * 1.7 : null);
  const cMin = sc('cpu', game.req.min.cpu), cRec = sc('cpu', game.req.rec.cpu);
  const eff = pc.gpu.score / mult; // higher resolution makes the GPU "count" for less

  const parts = {};
  parts.gpu = gMin && gRec ? { tier: tierOf(eff / gMin, eff / gRec, gUlt ? eff / gUlt : null), ratio: eff / gRec, need: gRec, min: gMin } : null;
  parts.cpu = cMin && cRec ? { tier: tierOf(pc.cpu.score / cMin, pc.cpu.score / cRec, pc.cpu.score / (cRec * 1.15)), ratio: pc.cpu.score / cRec, need: cRec, min: cMin } : null;

  const rMin = game.req.min.ram, rRec = game.req.rec.ram;
  parts.ram = rMin && rRec ? { tier: tierOf(pc.ram / rMin, pc.ram / rRec, pc.ram / (rRec * 1.0)), ratio: pc.ram / rRec, need: rRec, min: rMin } : null;
  // RAM can only hold you back, never "max out" a game: treat meeting the recommendation as ultra-capable.
  const vReq = game.req.rec.vram || game.req.min.vram;
  parts.vram = vReq && pc.gpu.vram ? { tier: pc.gpu.vram >= vReq ? 'ultra' : pc.gpu.vram >= (game.req.min.vram || vReq * 0.6) ? 'min' : 'no', ratio: pc.gpu.vram / vReq, need: vReq, min: game.req.min.vram || null } : null;

  let overall = 'ultra', limiter = null;
  for (const k of ['gpu', 'cpu', 'ram', 'vram']) {
    const p = parts[k];
    if (!p) continue;
    if (TIERS.indexOf(p.tier) < TIERS.indexOf(overall)) { overall = p.tier; limiter = k; }
  }
  // headroom score used for sorting: weakest ratio vs. recommended spec
  const ratios = ['gpu', 'cpu', 'ram'].map(k => parts[k]?.ratio).filter(r => r != null);
  const headroom = ratios.length ? Math.min(...ratios) : 1;
  return { overall, limiter, parts, headroom };
}

/** Which tier of upgrade would fix the limiter? (simple helper for the UI) */
export function suggestUpgrade(kind, needScore, list) {
  const pool = list.filter(c => c.score >= needScore).sort((a, b) => a.score - b.score);
  return pool[0] || null;
}

/** Best-effort fuzzy lookup used by "Detect my PC" (WebGL renderer string -> GPU). */
export function guessGpu(renderer, gpus) {
  const byId = new Map(gpus.map(g => [g.id, g]));
  for (const k of gpuKeys(renderer)) if (byId.has(k)) return byId.get(k);
  return null;
}

/** Where to buy: Steam store page when we know the app id, otherwise a Steam search for the title. */
export function storeLinks(game) {
  const q = encodeURIComponent(game.name || '');
  return { steam: game.appid ? `https://store.steampowered.com/app/${game.appid}/` : `https://store.steampowered.com/search/?term=${q}` };
}

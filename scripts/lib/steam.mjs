// Pure helpers: turn a Steam appdetails payload into a game record using our component database.
import { gpuKeys, cpuKeys, resolveScore } from '../../site/lib/match.js';

const stripHtml = h => String(h || '')
  .replace(/<br\s*\/?>|<\/li>|<\/p>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#?\w+;/g, ' ');

const field = (text, labels) => {
  const re = new RegExp(`^\\s*(?:${labels})\\s*:?\\s*(.+)$`, 'im');
  return (text.match(re) || [])[1]?.trim() || '';
};

const toGB = s => {
  const m = String(s).match(/(\d+(?:\.\d+)?)\s*(tb|gb|mb)/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return { tb: n * 1024, gb: n, mb: n / 1024 }[m[2].toLowerCase()];
};

/** Parse one Steam requirements HTML blob. */
export function parseRequirements(html) {
  const t = stripHtml(html);
  const gfx = field(t, 'Graphics(?: Card)?|Video Card|GPU|Video');
  const cpu = field(t, 'Processor|CPU');
  const mem = field(t, 'Memory|RAM|System Memory');
  const disk = field(t, 'Storage|Hard Drive|Hard Disk Space|Disk Space|Free Disk Space');
  const vramMatch = (gfx + ' ' + t).match(/(\d+)\s*GB\s*(?:of\s*)?(?:dedicated\s*)?(?:VRAM|video memory)/i);
  const ram = toGB(mem);
  return {
    gfx, cpu, ram: ram != null ? Math.round(ram) : null,
    vram: vramMatch ? +vramMatch[1] : null,
    storage: toGB(disk) != null ? Math.round(toGB(disk)) : null,
  };
}

const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
/** Steam dates look like "1 Oct, 2026" or "Oct 1, 2026". Parsed as UTC so the day never shifts with the host timezone. */
export function parseSteamDate(s) {
  const t = String(s || '').toLowerCase();
  const y = t.match(/\b(19|20)\d{2}\b/)?.[0];
  const mo = MONTHS.findIndex(m => t.includes(m));
  const d = t.replace(y || '', '').match(/\b(\d{1,2})\b/)?.[1];
  if (!y || mo < 0) return null;
  return new Date(Date.UTC(+y, mo, d ? +d : 1));
}

const nearest = (list, target) => list.reduce((best, c) => (Math.abs(c.score - target) < Math.abs(best.score - target) ? c : best), list[0]);

/**
 * @returns {{game?:object, unmatched?:string[]}}
 */
export function buildGame(data, { gpuTable, cpuTable, gpus, cpus }, now = new Date(), source = 'steam') {
  if (!data || data.type !== 'game' || data.release_date?.coming_soon) return { unmatched: [] };
  const pr = data.pc_requirements;
  if (!pr || Array.isArray(pr) || !pr.minimum) return { unmatched: [] };

  const min = parseRequirements(pr.minimum);
  const rec = pr.recommended ? parseRequirements(pr.recommended) : null;
  const unmatched = [];

  const g = (p, kind) => {
    if (!p) return null;
    const keys = kind === 'gpu' ? gpuKeys(p.gfx) : cpuKeys(p.cpu);
    const hit = resolveScore(keys, kind === 'gpu' ? gpuTable : cpuTable);
    const txt = kind === 'gpu' ? p.gfx : p.cpu;
    if (!hit && txt) unmatched.push(`${kind}: ${txt}`);
    return hit;
  };

  let gMin = g(min, 'gpu'), gRec = g(rec, 'gpu');
  let cMin = g(min, 'cpu'), cRec = g(rec, 'cpu');
  if (!gMin && !gRec) return { unmatched };

  // fill gaps conservatively
  if (!gRec) gRec = nearest(gpus, gMin.score * 1.6);
  if (!gMin) gMin = nearest(gpus, gRec.score * 0.6);
  if (gMin.score > gRec.score) [gMin, gRec] = [gRec, gMin];
  if (cMin || cRec) {
    if (!cRec) cRec = nearest(cpus, cMin.score * 1.4);
    if (!cMin) cMin = nearest(cpus, cRec.score * 0.7);
    if (cMin.score > cRec.score) [cMin, cRec] = [cRec, cMin];
  }
  const ramMin = min.ram || rec?.ram || null;
  const ramRec = rec?.ram || (ramMin ? ramMin * 2 : null);

  const rd = parseSteamDate(data.release_date?.date);
  const game = {
    id: 's' + data.steam_appid,
    appid: data.steam_appid,
    name: data.name,
    year: rd ? rd.getUTCFullYear() : null,
    releaseDate: rd ? rd.toISOString().slice(0, 10) : null,
    genres: (data.genres || []).map(x => x.description).slice(0, 3),
    req: {
      min: { gpu: gMin.id, cpu: cMin?.id || null, ram: ramMin, vram: min.vram },
      rec: { gpu: gRec.id, cpu: cRec?.id || null, ram: ramRec, vram: rec?.vram ?? null },
    },
    storage: min.storage || rec?.storage || null,
    derived: !rec,
    source,
    addedAt: now.toISOString().slice(0, 10),
  };
  return { game, unmatched };
}

export const idsFromSearchHtml = html =>
  [...new Set([...String(html).matchAll(/data-ds-appid="(\d+)"/g)].map(m => m[1]))];

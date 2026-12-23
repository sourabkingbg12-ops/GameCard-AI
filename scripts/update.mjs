#!/usr/bin/env node
// Daily data refresh. Run by .github/workflows/update.yml, or manually: `node scripts/update.mjs`
//
// 1. Components: merges the optional COMPONENT_FEED_URL feed ({gpus:[],cpus:[]}) into site/data/components.extra.json.
// 2. Games: discovers new + top-selling Steam releases, parses their published requirements, and
//    maps them onto our component database. Anything it can't map is logged to site/data/unmatched.json.
//
// Env: MAX_NEW_GAMES (default 40), MAX_REFRESH (default 15), STEAM_DELAY_MS (default 1600), COMPONENT_FEED_URL
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildGame, idsFromSearchHtml } from './lib/steam.mjs';
import { getPCGamingWikiRequirements } from './lib/pcgamingwiki.mjs';

const DATA = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '../site/data');
const read = async (f, d) => { try { return JSON.parse(await readFile(path.join(DATA, f), 'utf8')); } catch { return d; } };
const write = (f, v) => writeFile(path.join(DATA, f), JSON.stringify(v, null, 1) + '\n');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
const MAX_NEW = num(process.env.MAX_NEW_GAMES, 100), MAX_REFRESH = num(process.env.MAX_REFRESH, 15), DELAY = num(process.env.STEAM_DELAY_MS, 1600);

async function getJSON(url, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'can-my-pc-run-it/1.0 (data refresh)' } });
      if (r.status === 429) { await sleep(DELAY * 5 * i); continue; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { if (i === tries) throw e; await sleep(DELAY * i); }
  }
}

export async function run({ fetchJSON = getJSON, now = new Date() } = {}) {
  let [gpus, cpus, games, extra, meta] = await Promise.all([
    read('gpus.json', []), read('cpus.json', []), read('games.json', []), read('components.extra.json', { gpus: [], cpus: [] }), read('meta.json', {}),
  ]);
  if (!Array.isArray(games) || !games.length || !Array.isArray(gpus) || !gpus.length || !Array.isArray(cpus) || !cpus.length) {
    throw new Error(`Catalog baseline is missing or empty in ${DATA}; refusing to overwrite catalog files`);
  }
  const newComponents = [], newGameNames = [], unmatched = {};

  /* ---- 1. components ---- */
  if (process.env.COMPONENT_FEED_URL) {
    try {
      const feed = await fetchJSON(process.env.COMPONENT_FEED_URL);
      const known = new Set([...gpus, ...cpus, ...extra.gpus, ...extra.cpus].map(c => c.id));
      for (const kind of ['gpus', 'cpus']) {
        for (const c of feed[kind] || []) {
          if (!c.id || !c.name || !(c.score > 0)) continue;
          if (!known.has(c.id)) { extra[kind].push({ vendor: c.vendor, year: now.getUTCFullYear(), ...c }); newComponents.push(c.name); known.add(c.id); }
          else { // keep scores fresh for components already known
            const t = [...extra[kind], ...(kind === 'gpus' ? gpus : cpus)].find(x => x.id === c.id);
            if (t && c.score !== t.score) t.score = c.score;
          }
        }
      }
    } catch (e) { console.warn('component feed failed:', e.message); }
  }
  const allG = [...gpus, ...extra.gpus], allC = [...cpus, ...extra.cpus];
  const ctx = { gpus: allG, cpus: allC, gpuTable: new Map(allG.map(x => [x.id, x])), cpuTable: new Map(allC.map(x => [x.id, x])) };

  /* ---- 2. games ---- */
  const ids = new Set();
  const add = a => a.forEach(i => ids.add(String(i)));
  const searches = ['sort_by=Released_DESC', 'filter=topsellers', 'filter=popularnew'];
  for (const s of searches) {
    const starts = s === 'sort_by=Released_DESC' ? [0, 50, 100] : [0];
    for (const start of starts) {
      try {
        const j = await fetchJSON(`https://store.steampowered.com/search/results/?query&start=${start}&count=50&${s}&category1=998&os=win&infinite=1`);
        add(idsFromSearchHtml(j.results_html));
      } catch (e) { console.warn(`discovery (${s}, ${start}) failed:`, e.message); }
      await sleep(DELAY);
    }
  }
  try {
    const f = await fetchJSON('https://store.steampowered.com/api/featuredcategories?cc=us');
    for (const k of ['new_releases', 'top_sellers']) add((f[k]?.items || []).map(i => i.id));
  } catch (e) { console.warn('featuredcategories failed:', e.message); }

  const byApp = new Map(games.map(g => [String(g.appid), g]));
  const fresh = [...ids].filter(i => !byApp.has(i)).slice(0, MAX_NEW);
  const upgrade = games.filter(g => g.source === 'seed').slice(0, MAX_REFRESH).map(g => String(g.appid));

  for (const id of [...fresh, ...upgrade]) {
    try {
      const j = await fetchJSON(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=us&l=english`);
      const entry = j?.[id];
      if (entry?.success) {
        let data = entry.data;
        let source = 'steam';
        if (!data.pc_requirements || !data.pc_requirements.minimum) {
          try {
            const wikiRequirements = await getPCGamingWikiRequirements(data.name, sleep);
            if (wikiRequirements) {
              data = { ...data, pc_requirements: wikiRequirements };
              source = 'pcgamingwiki';
            }
          } catch (e) { console.warn(`PCGamingWiki requirements ${id} failed:`, e.message); }
        }
        const { game, unmatched: um } = buildGame(data, ctx, now, source);
        if (um?.length) unmatched[`${id} ${data.name}`] = um;
        if (game) {
          const prev = byApp.get(id);
          if (prev?.req?.ultra) game.req.ultra = prev.req.ultra;
          byApp.set(id, { ...prev, ...game });
          if (!prev) newGameNames.push(game.name);
        }
      }
    } catch (e) { console.warn(`appdetails ${id} failed:`, e.message); }
    await sleep(DELAY);
  }

  games = [...byApp.values()];
  const prevNew = (meta.newGames || []).filter(Boolean);
  meta = {
    updatedAt: now.toISOString(), games: games.length, gpus: allG.length, cpus: allC.length,
    newGames: [...newGameNames, ...prevNew].filter((v, i, a) => a.indexOf(v) === i).slice(0, 20),
    newComponents: [...newComponents, ...(meta.newComponents || [])].filter((v, i, a) => a.indexOf(v) === i).slice(0, 20),
  };
  await Promise.all([write('games.json', games), write('components.extra.json', extra), write('unmatched.json', unmatched), write('meta.json', meta)]);
  console.log(`games: ${games.length} (+${newGameNames.length}), components added: ${newComponents.length}, unmatched specs: ${Object.keys(unmatched).length}`);
  return { games, meta, unmatched };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) run().catch(e => { console.error(e); process.exit(1); });

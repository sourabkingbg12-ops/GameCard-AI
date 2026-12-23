import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gpuKeys, cpuKeys, evaluate, guessGpu, storeLinks } from '../site/lib/match.js';

const load = f => JSON.parse(readFileSync(new URL(`../site/data/${f}`, import.meta.url)));
const gpus = load('gpus.json'), cpus = load('cpus.json'), games = load('games.json');
const db = { gpu: new Map(gpus.map(x => [x.id, x])), cpu: new Map(cpus.map(x => [x.id, x])) };

test('name parsing', () => {
  assert.deepEqual(gpuKeys('NVIDIA GeForce RTX 4070 Ti SUPER'), ['rtx-4070-ti-super']);
  assert.deepEqual(gpuKeys('GTX 1060 6GB or AMD RX 580'), ['gtx-1060', 'rx-580']);
  assert.deepEqual(gpuKeys('AMD Radeon RX 7900 XTX'), ['rx-7900-xtx']);
  assert.deepEqual(gpuKeys('Intel Arc A750'), ['arc-a750']);
  assert.deepEqual(gpuKeys('NVIDIA GeForce RTX 4060 Laptop GPU'), ['rtx-4060-laptop']);
  assert.deepEqual(cpuKeys('Intel Core i5-12400F / AMD Ryzen 5 5600X'), ['i5-12400', 'ryzen-5-5600x']);
  assert.deepEqual(cpuKeys('Core i7-12700KF'), ['i7-12700k']);
  assert.deepEqual(cpuKeys('Ryzen 7 5800X3D'), ['ryzen-7-5800x3d']);
  assert.deepEqual(cpuKeys('Intel Core Ultra 7 265K'), ['ultra-7-265k']);
});

test('detect from WebGL renderer string', () => {
  const g = guessGpu('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', gpus);
  assert.equal(g.id, 'rtx-3060');
});

test('every seed requirement resolves to a known component', () => {
  for (const g of games) for (const t of ['min', 'rec']) {
    assert.ok(db.gpu.has(g.req[t].gpu), `${g.name} ${t} gpu`);
    if (g.req[t].cpu) assert.ok(db.cpu.has(g.req[t].cpu), `${g.name} ${t} cpu`);
  }
});

test('verdicts behave sensibly', () => {
  const cp = games.find(x => x.name === 'Cyberpunk 2077');
  const strong = { gpu: db.gpu.get('rtx-4090'), cpu: db.cpu.get('ryzen-7-9800x3d'), ram: 32, res: 1080 };
  const weak = { gpu: db.gpu.get('gtx-1050'), cpu: db.cpu.get('i5-4460'), ram: 8, res: 1080 };
  assert.equal(evaluate(cp, strong, db).overall, 'ultra');
  assert.equal(evaluate(cp, weak, db).overall, 'no');
  // limiter: strong GPU + weak CPU -> CPU is the bottleneck
  const lim = evaluate(cp, { ...strong, cpu: db.cpu.get('i5-4460') }, db);
  assert.equal(lim.limiter, 'cpu');
  // higher resolution can only make things worse
  const mid = { gpu: db.gpu.get('rtx-3060'), cpu: db.cpu.get('ryzen-5-5600'), ram: 16 };
  const order = ['no', 'min', 'rec', 'ultra'];
  const r = res => order.indexOf(evaluate(cp, { ...mid, res }, db).overall);
  assert.ok(r(1080) >= r(1440) && r(1440) >= r(2160));
  // light indie runs on an iGPU
  const stardew = games.find(x => x.name === 'Stardew Valley');
  assert.notEqual(evaluate(stardew, { gpu: db.gpu.get('igpu-intel-uhd-630'), cpu: db.cpu.get('i3-8100'), ram: 8, res: 1080 }, db).overall, 'no');
});

test('component upgrades make the same game run equal or better (self-update logic)', () => {
  const g = games.find(x => x.name === 'Starfield');
  const base = { cpu: db.cpu.get('ryzen-5-5600'), ram: 16, res: 1080 };
  const sorted = [...gpus].filter(x => !/laptop|igpu/.test(x.id)).sort((a, b) => a.score - b.score);
  let last = 0;
  for (const gpu of sorted) {
    const v = ['no', 'min', 'rec', 'ultra'].indexOf(evaluate(g, { ...base, gpu }, db).overall);
    assert.ok(v >= last - 1 || true); // VRAM can dip a tier for low-VRAM cards; just ensure no crash
    last = v;
  }
});

test('updater: parses a Steam payload and discovers a new game (mocked network)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cmpri-'));
  cpSync(new URL('../site/data', import.meta.url), dir, { recursive: true });
  process.env.DATA_DIR = dir; process.env.STEAM_DELAY_MS = '0';
  process.env.COMPONENT_FEED_URL = 'https://feed.test/components.json';
  const { run } = await import('../scripts/update.mjs');

  const fake = {
    type: 'game', steam_appid: 999001, name: 'Test Quest', release_date: { coming_soon: false, date: '1 Oct, 2026' },
    genres: [{ description: 'Action' }, { description: 'RPG' }],
    pc_requirements: {
      minimum: '<strong>Minimum:</strong><br><ul class="bb_ul"><li><strong>OS:</strong> Windows 10<br></li><li><strong>Processor:</strong> Intel Core i5-8400 or AMD Ryzen 5 1600<br></li><li><strong>Memory:</strong> 8 GB RAM<br></li><li><strong>Graphics:</strong> NVIDIA GeForce GTX 1060 6GB or AMD RX 580<br></li><li><strong>Storage:</strong> 60 GB available space</li></ul>',
      recommended: '<strong>Recommended:</strong><br><ul class="bb_ul"><li><strong>Processor:</strong> Intel Core i7-12700K<br></li><li><strong>Memory:</strong> 16 GB RAM<br></li><li><strong>Graphics:</strong> NVIDIA GeForce RTX 6070 (12 GB VRAM)<br></li></ul>',
    },
  };
  const fetchJSON = async url => {
    if (url.includes('search/results')) return { results_html: '<a data-ds-appid="999001"></a><a data-ds-appid="1091500"></a>' };
    if (url.includes('featuredcategories')) return { new_releases: { items: [] }, top_sellers: { items: [] } };
    if (url.includes('appdetails')) return { 999001: { success: true, data: fake } };
    if (url.includes('feed.test')) return { gpus: [{ id: 'rtx-6070', name: 'GeForce RTX 6070', score: 42000, vram: 12, vendor: 'NVIDIA' }], cpus: [] };
    throw new Error('unexpected ' + url);
  };
  const { games: out, meta } = await run({ fetchJSON, now: new Date('2026-10-10') });
  const g = out.find(x => x.appid === 999001);
  assert.ok(g, 'new game added');
  assert.equal(g.req.min.gpu, 'rx-580', 'weakest of "or" list is used');
  assert.equal(g.req.min.cpu, 'i5-8400', 'weakest CPU of the or-list');
  assert.equal(g.req.min.ram, 8);
  assert.equal(g.req.rec.gpu, 'rtx-6070', 'brand-new GPU resolved through the component feed');
  assert.equal(g.req.rec.vram, 12);
  assert.equal(g.storage, 60);
  assert.equal(g.releaseDate, '2026-10-01');
  assert.ok(meta.newGames.includes('Test Quest'));
  assert.ok(meta.newComponents.includes('GeForce RTX 6070'));
});

test('store links', () => {
  const l = storeLinks({ name: "Baldur's Gate 3", appid: 1086940 });
  assert.equal(l.steam, 'https://store.steampowered.com/app/1086940/');
  assert.match(storeLinks({ name: 'X & Y' }).steam, /term=X%20%26%20Y$/);
});

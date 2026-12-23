import { evaluate, VERDICT, RESOLUTIONS, gpuKeys, cpuKeys, guessGpu, suggestUpgrade, storeLinks } from './lib/match.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) n.append(k);
  return n;
};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode etc. */ } },
};

const state = { gpu: null, cpu: null, ram: 16, res: 1080, q: '', genre: '', sort: 'fit', verdict: '', chip: 'all' };
let GPUS = [], CPUS = [], GAMES = [], META = {};
const db = { gpu: new Map(), cpu: new Map() };

async function loadJSON(p, fallback) {
  try { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw 0; return await r.json(); } catch { return fallback; }
}

async function init() {
  const [gpus, cpus, games, meta, extra] = await Promise.all([
    loadJSON('data/gpus.json', []), loadJSON('data/cpus.json', []), loadJSON('data/games.json', []),
    loadJSON('data/meta.json', {}), loadJSON('data/components.extra.json', {}),
  ]);
  const merge = (base, add) => { const m = new Map(base.map(x => [x.id, x])); for (const x of add || []) m.set(x.id, x); return [...m.values()]; };
  GPUS = merge(gpus, extra.gpus).sort((a, b) => b.score - a.score);
  CPUS = merge(cpus, extra.cpus).sort((a, b) => b.score - a.score);
  GAMES = games; META = meta;
  GPUS.forEach(g => db.gpu.set(g.id, g)); CPUS.forEach(c => db.cpu.set(c.id, c));

  $('gpu-list').replaceChildren(...GPUS.map(g => el('option', { value: g.name })));
  $('cpu-list').replaceChildren(...CPUS.map(c => el('option', { value: c.name })));
  const genres = [...new Set(GAMES.flatMap(g => g.genres || []))].sort();
  $('genre').append(...genres.map(g => el('option', { value: g, text: g })));

  renderFresh();
  buildChips();
  restore();
  bind();
  update();
}

function renderFresh() {
  const f = $('fresh');
  const d = META.updatedAt ? new Date(META.updatedAt) : null;
  f.replaceChildren(
    document.createTextNode(`${GAMES.length} games · ${GPUS.length} GPUs · ${CPUS.length} CPUs · updated `),
    el('b', { text: d ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'unknown' }),
  );
  const nl = $('newlist');
  const ng = (META.newGames || []).slice(0, 8), nc = (META.newComponents || []).slice(0, 8);
  const parts = [];
  if (ng.length) parts.push('Recently added games: ' + ng.join(', '));
  if (nc.length) parts.push('Recently added hardware: ' + nc.join(', '));
  nl.textContent = parts.join(' · ');
}

/* ---------- component lookup ---------- */
function findComponent(text, list, keysFn, table) {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  const exact = list.find(c => c.name.toLowerCase() === t);
  if (exact) return exact;
  for (const k of keysFn(text)) if (table.has(k)) return table.get(k);
  const partial = list.filter(c => c.name.toLowerCase().includes(t));
  return partial.length === 1 ? partial[0] : null;
}
function setNote(id, comp, text) {
  const n = $(id);
  n.className = 'note' + (text && !comp ? ' bad' : comp ? ' ok' : '');
  n.textContent = comp ? `✓ ${comp.name}` : text ? 'Not found — choose from the suggestions' : '';
}

function readInputs() {
  state.gpu = findComponent($('gpu').value, GPUS, gpuKeys, db.gpu);
  state.cpu = findComponent($('cpu').value, CPUS, cpuKeys, db.cpu);
  state.ram = +$('ram').value; state.res = +$('res').value;
  setNote('gpu-note', state.gpu, $('gpu').value);
  setNote('cpu-note', state.cpu, $('cpu').value);
}

function save() {
  store.set('pcspec', JSON.stringify({ gpu: $('gpu').value, cpu: $('cpu').value, ram: $('ram').value, res: $('res').value }));
}
function restore() {
  try {
    const s = JSON.parse(store.get('pcspec') || 'null');
    if (!s) return;
    $('gpu').value = s.gpu || ''; $('cpu').value = s.cpu || ''; $('ram').value = s.ram || 16; $('res').value = s.res || 1080;
  } catch { /* ignore corrupt state */ }
}

/* ---------- detect ---------- */
function detect() {
  const msg = $('detect-msg'); msg.hidden = false;
  const notes = [];
  let renderer = '';
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
  } catch { /* blocked */ }
  const g = renderer && guessGpu(renderer, GPUS);
  if (g) { $('gpu').value = g.name; notes.push(`Graphics: ${g.name}.`); }
  else notes.push(renderer ? `Your browser reports "${renderer}", which I couldn't match — pick your GPU from the list.` : "Your browser hides the graphics card name — pick it from the list.");
  const mem = navigator.deviceMemory;
  if (mem && mem < 8) { $('ram').value = String(mem <= 4 ? 4 : 8); notes.push(`RAM looks like about ${mem} GB.`); }
  else notes.push('Browsers cap RAM reporting at 8 GB, so please set your RAM yourself.');
  if (navigator.hardwareConcurrency) notes.push(`Your CPU has ${navigator.hardwareConcurrency} threads; browsers can't read its model, so choose it from the list.`);
  msg.textContent = notes.join(' ');
  onInput();
}

/* ---------- filtering & rendering ---------- */
const CHIPS = [['all', 'All'], ['new', 'New releases'], ['can', 'I can run it'], ['max', 'I can max it']];
function buildChips() {
  $('chips').replaceChildren(...CHIPS.map(([k, label]) => {
    const b = el('button', { class: 'chip', type: 'button', 'aria-pressed': String(k === 'all'), 'data-k': k, text: label });
    b.addEventListener('click', () => { state.chip = k; syncChips(); render(); });
    return b;
  }));
}
function syncChips() { document.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === state.chip))); }

const DAY = 864e5;
function isNew(g) {
  const t = Date.parse(g.releaseDate || g.addedAt || '');
  return !isNaN(t) && Date.now() - t < 60 * DAY;
}

let results = [];
function compute() {
  if (!state.gpu || !state.cpu) { results = []; return; }
  const pc = { gpu: state.gpu, cpu: state.cpu, ram: state.ram, res: state.res };
  results = GAMES.map(g => ({ g, e: evaluate(g, pc, db) }));
}

function renderSummary() {
  const box = $('summary');
  if (!results.length) {
    box.replaceChildren(el('p', { class: 'detect-msg', text: 'Choose your graphics card and processor to see which games suit your PC.' }));
    return;
  }
  const counts = { ultra: 0, rec: 0, min: 0, no: 0 };
  results.forEach(r => counts[r.e.overall]++);
  box.replaceChildren(...['ultra', 'rec', 'min', 'no'].map(k => {
    const b = el('button', { class: `stat ${k}`, type: 'button', 'aria-pressed': String(state.verdict === k) },
      el('b', { text: String(counts[k]) }), el('span', { text: `${VERDICT[k].label} · ${VERDICT[k].short}` }));
    b.addEventListener('click', () => { state.verdict = state.verdict === k ? '' : k; render(); });
    return b;
  }));
}

const pct = r => (r > 3 ? '300%+' : `${Math.round(r * 100)}%`);
function bar(label, part, valueText, isLimiter) {
  const pct = Math.max(3, Math.min(100, (part.ratio / 1.6) * 100));
  return el('div', { class: 'bar' },
    el('span', { text: label }),
    el('div', { class: 'track' }, el('div', { class: `fill ${part.tier}`, style: `width:${pct}%` })),
    el('span', { class: isLimiter ? 'lim' : '', text: valueText }));
}

function buyRow(g) {
  const l = storeLinks(g);
  const a = (href, cls, label) => el('a', { class: `buy ${cls}`, href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${label} — ${g.name} (opens in a new tab)`, text: label });
  return el('div', { class: 'buy-row' }, a(l.steam, 'steam', 'Buy on Steam'));
}

function card({ g, e }) {
  const v = VERDICT[e.overall];
  const img = el('img', { src: g.appid ? `https://cdn.akamai.steamstatic.com/steam/apps/${g.appid}/header.jpg` : '', alt: '', loading: 'lazy' });
  const art = el('div', { class: 'art' }, el('div', { class: 'ph', text: g.name }));
  if (g.appid) { img.addEventListener('error', () => img.remove()); art.prepend(img); }
  art.append(el('span', { class: `badge ${v.cls}`, text: v.label }));
  if (isNew(g)) art.append(el('span', { class: 'new', text: 'NEW' }));

  const link = g.appid ? el('a', { href: `https://store.steampowered.com/app/${g.appid}/`, target: '_blank', rel: 'noopener', text: g.name }) : el('span', { text: g.name });
  const p = e.parts, rows = [];
  if (p.gpu) rows.push(bar('GPU', p.gpu, pct(p.gpu.ratio), e.limiter === 'gpu'));
  if (p.cpu) rows.push(bar('CPU', p.cpu, pct(p.cpu.ratio), e.limiter === 'cpu'));
  if (p.ram) rows.push(bar('RAM', p.ram, `${state.ram}/${p.ram.need} GB`, e.limiter === 'ram'));
  if (p.vram) rows.push(bar('VRAM', p.vram, `${state.gpu.vram}/${p.vram.need} GB`, e.limiter === 'vram'));

  let tip = '';
  if (e.overall === 'ultra') tip = `Plenty of headroom at ${RESOLUTIONS[state.res].label}.`;
  else if (e.limiter === 'gpu') {
    const up = suggestUpgrade('gpu', p.gpu.need * RESOLUTIONS[state.res].mult, GPUS);
    tip = up ? `For high settings at ${RESOLUTIONS[state.res].label}, aim for a ${up.name} or better.` : 'Needs a top-tier GPU at this resolution.';
  } else if (e.limiter === 'cpu') {
    const up = suggestUpgrade('cpu', p.cpu.need, CPUS);
    tip = up ? `Your CPU is the bottleneck — roughly a ${up.name} or better is recommended.` : '';
  } else if (e.limiter === 'ram') tip = `Add memory — ${p.ram.need} GB is recommended.`;
  else if (e.limiter === 'vram') tip = `Needs ${p.vram.need} GB of video memory; lower texture quality.`;
  else tip = `Limited by ${state.res > 1080 ? 'resolution — try 1080p' : 'recommended specs'} for max settings.`;

  return el('article', { class: 'card' }, art,
    el('div', { class: 'body' },
      el('div', { class: 'title' }, link, el('small', { text: g.year || '' })),
      el('div', { class: 'tags', text: (g.genres || []).join(' · ') + (g.storage ? ` · ${g.storage} GB` : '') }),
      el('div', { class: 'verdict' }, el('b', { text: v.short }), document.createTextNode(e.limiter ? ` — limited by ${e.limiter.toUpperCase()}` : '')),
      el('div', { class: 'bars' }, ...rows),
      tip ? el('div', { class: 'tip', text: tip }) : null,
      buyRow(g)));
}

function render() {
  renderSummary();
  syncChips();
  const grid = $('grid'), empty = $('empty');
  if (!results.length) { grid.replaceChildren(); empty.hidden = true; return; }
  const q = state.q.trim().toLowerCase();
  let list = results.filter(({ g, e }) =>
    (!q || g.name.toLowerCase().includes(q)) &&
    (!state.genre || (g.genres || []).includes(state.genre)) &&
    (!state.verdict || e.overall === state.verdict) &&
    (state.chip === 'all' || (state.chip === 'new' && isNew(g)) || (state.chip === 'can' && e.overall !== 'no') || (state.chip === 'max' && e.overall === 'ultra')));
  const rel = g => Date.parse(g.releaseDate || '') || (g.year ? Date.UTC(g.year, 6) : 0);
  const order = {
    fit: (a, b) => b.e.headroom - a.e.headroom,
    demanding: (a, b) => ((b.e.overall !== 'no') - (a.e.overall !== 'no')) || ((db.gpu.get(b.g.req.rec.gpu)?.score || 0) - (db.gpu.get(a.g.req.rec.gpu)?.score || 0)),
    new: (a, b) => rel(b.g) - rel(a.g),
    name: (a, b) => a.g.name.localeCompare(b.g.name),
  }[state.sort];
  list = list.sort(order);
  grid.replaceChildren(...list.map(card));
  empty.hidden = list.length > 0;
}

function onInput() { readInputs(); save(); compute(); render(); }
function update() { onInput(); }

function bind() {
  for (const id of ['gpu', 'cpu', 'ram', 'res']) $(id).addEventListener('input', onInput);
  $('detect').addEventListener('click', detect);
  $('q').addEventListener('input', e => { state.q = e.target.value; render(); });
  $('genre').addEventListener('change', e => { state.genre = e.target.value; render(); });
  $('sort').addEventListener('change', e => { state.sort = e.target.value; render(); });
}

init();

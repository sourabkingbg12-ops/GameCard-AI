const API = 'https://www.pcgamingwiki.com/w/api.php';
const UA = 'GameCardAI/1.0 (weekly non-commercial game-requirements catalog updater)';

async function request(params) {
  const url = new URL(API);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, { headers: { 'user-agent': UA } });
  if (!response.ok) throw new Error(`PCGamingWiki HTTP ${response.status}`);
  return response.json();
}

function systemTemplate(wikitext) {
  const start = /\{\{\s*System requirements\b/i.exec(wikitext);
  if (!start) return '';
  let depth = 0;
  for (let i = start.index; i < wikitext.length - 1; i++) {
    const pair = wikitext.slice(i, i + 2);
    if (pair === '{{') { depth++; i++; }
    else if (pair === '}}') {
      depth--;
      i++;
      if (!depth) return wikitext.slice(start.index, i + 1);
    }
  }
  return '';
}

function clean(value) {
  return String(value || '')
    .replace(/<!--([\s\S]*?)-->/g, ' ')
    .replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, '$2')
    .replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readFields(template) {
  const fields = {};
  for (const match of template.matchAll(/^\s*\|\s*([A-Za-z0-9]+)\s*=\s*([^\n]*)/gm)) {
    fields[match[1]] = clean(match[2]);
  }
  return fields;
}

function requirements(fields, prefix) {
  const lines = [];
  for (const [key, label] of [['CPU', 'Processor'], ['GPU', 'Graphics'], ['RAM', 'Memory'], ['VRAM', 'VRAM'], ['HD', 'Storage']]) {
    if (fields[`${prefix}${key}`]) lines.push(`${label}: ${fields[`${prefix}${key}`]}`);
  }
  return lines.join('\n');
}

/** Fetch PCGamingWiki's published Windows requirements for a game title. */
export async function getPCGamingWikiRequirements(name, pause = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  const search = await request({ action: 'opensearch', search: name, redirects: 'resolve', format: 'json' });
  const page = search?.[1]?.[0];
  if (!page) return null;
  await pause(1600);
  const parsed = await request({ action: 'parse', page, prop: 'wikitext', format: 'json' });
  const raw = parsed?.parse?.wikitext?.['*'] ?? parsed?.parse?.wikitext ?? '';
  const template = systemTemplate(String(raw));
  if (!template) return null;
  const fields = readFields(template);
  if (fields.OSfamily && !/windows/i.test(fields.OSfamily)) return null;
  const minimum = requirements(fields, 'min');
  if (!minimum) return null;
  return {
    minimum,
    recommended: requirements(fields, 'rec'),
    sourceUrl: `https://www.pcgamingwiki.com/wiki/${encodeURIComponent(String(page).replace(/ /g, '_'))}`,
  };
}

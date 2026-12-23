// Food table: INDB from ./data if present, else the bundled sample.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'data');
const SAMPLE = path.join(process.cwd(), 'lib', 'sample-foods.json');

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// INDB columns: food_name, energy_kcal (per 100 g).
export function fromRows(rows) {
  const head = (rows[0] || []).map((h) => String(h ?? '').trim().toLowerCase().replace(/^\uFEFF/, ''));
  const name = head.findIndex((h) => h === 'food_name' || h === 'name');
  const kcal = head.findIndex((h) => h === 'energy_kcal' || h === 'kcal_per_100g');
  if (name < 0 || kcal < 0) return [];
  return rows.slice(1)
    .map((r) => ({ name: String(r[name] ?? '').trim(), aliases: [], kcal_per_100g: Number(r[kcal]) }))
    .filter((f) => f.name && f.kcal_per_100g > 0);
}

async function loadIndb() {
  const files = await readdir(DATA_DIR).catch(() => []);
  for (const file of files.sort()) {
    const full = path.join(DATA_DIR, file);
    let foods = [];
    if (/\.csv$/i.test(file)) foods = fromRows(parseCsv(await readFile(full, 'utf8')));
    else if (/\.xlsx$/i.test(file)) {
      const { readSheet } = await import('read-excel-file/node');
      foods = fromRows(await readSheet(full));
    }
    if (foods.length) return { foods, source: 'INDB', file };
  }
  return null;
}

let cached;
export async function loadTable() {
  cached ||= (await loadIndb()) || { foods: JSON.parse(await readFile(SAMPLE, 'utf8')), source: 'SAMPLE', file: 'lib/sample-foods.json' };
  return cached;
}

const STOP = new Set(['with', 'and', 'the', 'of', 'a', 'in', 'style', 'indian', 'homemade']);
const words = (s) => [...new Set(String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w && !STOP.has(w)))];

// Dice word overlap. INDB names look like "Chapati/Roti" or "Hot tea (Garam Chai)",
// so each slash part and bracket part is also tried on its own.
function score(query, food) {
  const q = words(query);
  if (!q.length) return 0;
  const variants = [food.name, ...food.aliases, ...food.name.split(/[()/]/)];
  let best = 0;
  for (const v of variants) {
    const w = words(v);
    if (!w.length) continue;
    const hit = q.filter((x) => w.includes(x)).length;
    best = Math.max(best, (2 * hit) / (q.length + w.length));
  }
  return best;
}

export function findFood(foods, queries) {
  let best = null;
  queries.forEach((query, rank) => {
    for (const food of foods) {
      const s = score(query, food);
      // Earlier queries (the dish name) win ties over later, broader aliases.
      const weighted = s - rank * 0.02;
      if (s >= 0.6 && (!best || weighted > best.weighted)) best = { food, weighted, exact: s === 1 };
    }
  });
  return best;
}

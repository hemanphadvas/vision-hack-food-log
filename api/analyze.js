import { apiKey, look, lookupWeb } from '../lib/vision.js';
import { loadTable } from '../lib/foods.js';
import { buildMeal } from '../lib/calc.js';

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const reply = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(body));
};

export default async function handler(req, res) {
  if (req.method === 'GET') return reply(res, 200, { table: (await loadTable()).source });
  if (req.method !== 'POST') return reply(res, 405, { error: 'Use POST' });
  const start = Date.now();
  const m = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(req.body?.image || '');
  if (!m || !TYPES.has(m[1])) return reply(res, 400, { error: 'Send {"image": "data:image/jpeg;base64,..."}' });
  if (m[2].length > 4_000_000) return reply(res, 413, { error: 'Photo too large' });
  if (!apiKey()) return reply(res, 500, { error: 'GROQ_API_KEY is not set on the server' });
  try {
    const table = await loadTable();
    const { seen, ...usage } = await look(m[2], m[1]);
    const names = seen.is_food ? [...(seen.dishes || []), ...(seen.question?.options || [])].map((d) => d.name) : [];
    const { web, sources, status, note } = await lookupWeb(names);
    reply(res, 200, { ...buildMeal(seen, table.foods, web), webStatus: status, webNote: note, sources, table: table.source, ...usage, ms: Date.now() - start });
  } catch (err) {
    console.error(err);
    const why = [400, 401, 403].includes(err?.status) ? 'Groq rejected the request, check the API key' : err?.status === 429 ? 'Free quota used up or rate limited, try again later' : 'Analysis failed, try again';
    // The upstream message names the cause and never contains the key.
    const detail = err?.name === 'TimeoutError' ? 'the model took too long' : String(err?.message || err).slice(0, 220);
    reply(res, 502, { error: `${why} (${detail})` });
  }
}

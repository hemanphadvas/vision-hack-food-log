import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.GEMINI_API_KEY = 'dummy';
const { apiKey, look, lookupWeb, resetModels, MODELS } = await import('../lib/vision.js');
const ok = { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"is_food":false,"dishes":[],"question":null}' }] } }] };

test('falls back to the next model when quota runs out', async () => {
  let calls = 0;
  globalThis.fetch = async () => (++calls === 1 ? new Response('{}', { status: 429 }) : Response.json(ok));
  const out = await look('AAAA', 'image/jpeg');
  assert.equal(out.model, MODELS[1]);
  assert.equal(out.seen.is_food, false);
  assert.equal(out.costUsd, 0);
});

test('a bad key is not retried', async () => {
  resetModels();
  let calls = 0;
  globalThis.fetch = async () => (calls++, Response.json({ error: { message: 'API key not valid.' } }, { status: 400 }));
  await assert.rejects(look('AAAA', 'image/jpeg'), { status: 400 });
  assert.equal(calls, 1);
});

test('accepts a differently cased key name', async () => {
  delete process.env.GEMINI_API_KEY;
  process.env.Gemini_api_key = ' abc ';
  assert.equal(apiKey(), 'abc');
});

const answer = (candidate) => async () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Here: {"roti": 280, "x": 99}' }] }, ...candidate }] });

test('web values count only when a search really ran', async () => {
  resetModels();
  globalThis.fetch = answer({});
  assert.deepEqual((await lookupWeb(['Roti'])).web, {});
  globalThis.fetch = answer({ groundingMetadata: { webSearchQueries: ['roti kcal'] } });
  assert.deepEqual(await lookupWeb(['Roti']), { web: { roti: 280 }, sources: [], status: 'ok' });
});

test('a refused schema is retried without it', async () => {
  resetModels();
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push(JSON.parse(init.body).generationConfig.responseJsonSchema !== undefined);
    return sent.length === 1 ? Response.json({ error: { message: 'Invalid schema.' } }, { status: 400 }) : Response.json(ok);
  };
  await look('AAAA', 'image/jpeg');
  assert.deepEqual(sent, [true, false]);
});

test('a slow model is skipped', async () => {
  resetModels();
  let calls = 0;
  globalThis.fetch = async () => {
    if (++calls === 1) throw new DOMException('slow', 'TimeoutError');
    return Response.json(ok);
  };
  assert.equal((await look('AAAA', 'image/jpeg')).model, MODELS[1]);
});

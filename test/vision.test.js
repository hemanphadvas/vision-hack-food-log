import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.GEMINI_API_KEY = 'dummy';
const { apiKey, look, MODELS } = await import('../lib/vision.js');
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
  let calls = 0;
  globalThis.fetch = async () => (calls++, new Response('{}', { status: 400 }));
  await assert.rejects(look('AAAA', 'image/jpeg'), { status: 400 });
  assert.equal(calls, 1);
});

test('accepts a differently cased key name', async () => {
  delete process.env.GEMINI_API_KEY;
  process.env.Gemini_api_key = ' abc ';
  assert.equal(apiKey(), 'abc');
});

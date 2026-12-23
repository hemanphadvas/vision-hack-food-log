import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.GROQ_API_KEY = 'dummy';
const { apiKey, look, lookupWeb, MODELS } = await import('../lib/vision.js');
const reply = (content, extra = {}) => Response.json({ choices: [{ message: { content, ...extra } }] });
const fail = (status) => Response.json({ error: { message: 'no' } }, { status });
const notFood = '<think>{x}</think>{"is_food":false,"dishes":[],"question":null}';

test('falls back to the next model', async () => {
  let calls = 0;
  globalThis.fetch = async () => (++calls === 1 ? fail(404) : reply(notFood));
  const out = await look('AAAA', 'image/jpeg');
  assert.equal(out.model, MODELS[1]);
  assert.equal(out.seen.is_food, false);
});

test('a bad key is not retried', async () => {
  let calls = 0;
  globalThis.fetch = async () => (calls++, fail(401));
  await assert.rejects(look('AAAA', 'image/jpeg'), { status: 401 });
  assert.equal(calls, 1);
});

test('refused options are dropped', async () => {
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push('response_format' in JSON.parse(init.body));
    return sent.length === 1 ? fail(400) : reply(notFood);
  };
  await look('AAAA', 'image/jpeg');
  assert.deepEqual(sent, [true, false]);
});

test('web values count only when a search really ran', async () => {
  globalThis.fetch = async () => reply('{"roti": 280}');
  assert.deepEqual((await lookupWeb(['Roti'])).web, {});
  globalThis.fetch = async () => reply('{"roti": 280}', { executed_tools: [{}] });
  assert.deepEqual(await lookupWeb(['Roti']), { web: { roti: 280 }, sources: [], status: 'ok' });
});

test('accepts a differently cased key name', () => {
  delete process.env.GROQ_API_KEY;
  process.env.Groq_api_key = ' abc ';
  assert.equal(apiKey(), 'abc');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function withApp(pool, fn) {
  const server = createApp({ pool, version: 't' }).listen(0);
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}

test('health trả 503 khi database chết', async () => {
  const pool = { query: async () => { throw new Error('down'); } };
  await withApp(pool, async (base) => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 503);
  });
});

test('POST URL sai trả 400 và không đụng database', async () => {
  const pool = { query: async () => assert.fail('không được gọi DB') };
  await withApp(pool, async (base) => {
    const res = await fetch(`${base}/api/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'abc' }),
    });
    assert.equal(res.status, 400);
  });
});

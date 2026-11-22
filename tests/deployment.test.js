import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { validateProduction } from '../config/production.js';
import { forwardAsyncErrors } from '../middleware/asyncRouter.js';

const valid = { NODE_ENV: 'production', SESSION_SECRET: '0123456789abcdef'.repeat(4), CORS_ORIGIN: 'https://inventory.example.com', DB_HOST: 'db.internal', DB_NAME: 'Rekta', DB_USER: 'rekta_app', DB_PASS: 'test-secret-value' };
test('production rejects missing secrets, wildcard CORS, and public bind', () => {
  assert.doesNotThrow(() => validateProduction(valid));
  for (const field of ['SESSION_SECRET', 'DB_PASS', 'DB_HOST']) assert.throws(() => validateProduction({ ...valid, [field]: '' }));
  for (const origin of ['*', 'http://example.com', 'https://example.com/path']) assert.throws(() => validateProduction({ ...valid, CORS_ORIGIN: origin }));
  assert.throws(() => validateProduction({ ...valid, HOST: '0.0.0.0' }));
});
test('Express 4 async rejection reaches JSON error handler', async () => {
  const app = express();
  const router = express.Router();
  router.get('/failure', async () => { throw new Error('private database details'); });
  app.use(forwardAsyncErrors(router));
  app.use((err, req, res, next) => res.status(500).json({ error: 'Internal server error.' }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/failure`);
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'Internal server error.' });
  } finally { await new Promise(resolve => server.close(resolve)); }
});

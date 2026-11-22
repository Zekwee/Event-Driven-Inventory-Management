import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchSupplySuppliers } from '../services/supplyClient.js';
const env = { SUPPLY_API_BASE_URL: 'https://supply.example.com', SUPPLY_API_KEY: 'test-only' };
test('fetches supplier export using server-side auth', async () => {
  const result = await fetchSupplySuppliers({ env, request: async (url, options) => {
    assert.equal(url.pathname, '/api/integration/suppliers');
    assert.equal(options.headers.Authorization, 'Bearer test-only');
    assert.equal(options.redirect, 'error');
    return Response.json({ data: [{ id: 1, name: '<supplier>' }], count: 1 });
  } });
  assert.equal(result.data[0].id, 1);
});
test('empty export is valid but failure is not presented as empty', async () => {
  assert.deepEqual((await fetchSupplySuppliers({ env, request: async () => Response.json({ data: [] }) })).data, []);
  for (const status of [401, 403, 500]) await assert.rejects(fetchSupplySuppliers({ env, request: async () => new Response('', { status }) }));
  await assert.rejects(fetchSupplySuppliers({ env, request: async () => { throw new Error('secret network details'); } }), /could not be reached/);
  await assert.rejects(fetchSupplySuppliers({ env, request: async () => Response.json({ data: 'invalid' }) }), /invalid supplier list/);
  await assert.rejects(fetchSupplySuppliers({ env: {} }), /Configure/);
});

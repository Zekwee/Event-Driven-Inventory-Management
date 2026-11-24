import test from 'node:test';
import assert from 'node:assert/strict';
import { Op } from 'sequelize';
import { localSupplyId, syncSupplySuppliers } from '../services/supplySupplierMirror.js';

test('Supply IDs use a separate stable namespace from local suppliers', () => {
  assert.equal(localSupplyId(1), -1);
  assert.equal(localSupplyId(56789), -56789);
  for (const id of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => localSupplyId(id));
});

test('supplier sync maps fields, activity, and removed records without changing local IDs', async () => {
  const upserts = [];
  const updates = [];
  const supplierModel = {
    upsert: async row => { upserts.push(row); },
    update: async (...args) => { updates.push(args); }
  };
  await syncSupplySuppliers({
    fetchSuppliers: async () => ({ data: [
      { id: 1, name: 'SteelBuild', active: true, contactEmail: 'a@example.com',
        locations: [{ address1: '12 Industrial Rd', city: 'Makati', country: 'Philippines' }] },
      { id: 56789, name: 'Minsu', active: false, locations: [] }
    ] }),
    supplierModel
  });
  assert.equal(upserts[0].id, -1);
  assert.equal(upserts[0].city, 'Makati');
  assert.equal(upserts[0].email, 'a@example.com');
  assert.equal(upserts[1].id, -56789);
  assert.equal(upserts[1].isActive, false);
  assert.equal(updates[0][1].where.id[Op.lt], 0);
  assert.deepEqual(updates[0][1].where.id[Op.notIn], [-1, -56789]);
  await assert.rejects(syncSupplySuppliers({
    fetchSuppliers: async () => ({ data: [{ id: 1, name: 'A' }, { id: 1, name: 'B' }] }),
    supplierModel
  }), /duplicate/);
  assert.equal(upserts.length, 2);
});

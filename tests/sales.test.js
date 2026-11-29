import test from 'node:test';
import assert from 'node:assert/strict';
import { saleTotals } from '../services/salesService.js';
import { transactionReference } from '../models/transactionReference.js';

test('sale totals use price and cost snapshots with one order discount', () => {
  assert.deepEqual(saleTotals([{ unitPrice: 12550, unitCost: 9000, quantity: 2 },
    { unitPrice: 1000, unitCost: 700, quantity: 1 }], 500),
    { gross: 26100, cost: 18700, total: 25600 });
  assert.throws(() => saleTotals([{ unitPrice: 100, unitCost: 80, quantity: 1 }], 101), /Discount/);
  assert.equal(transactionReference('SAL', 1), 'INV-SAL-0000000001');
});

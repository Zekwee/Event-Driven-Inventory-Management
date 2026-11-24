import test from 'node:test';
import assert from 'node:assert/strict';
import { transactionReference } from '../models/transactionReference.js';
import { StockMovement, PurchaseOrder, InventoryMovement } from '../models/index.js';

test('references are stable and namespaced across transaction types', () => {
  assert.equal(transactionReference('STK', 1), 'INV-STK-0000000001');
  assert.notEqual(transactionReference('PO', 1), transactionReference('STK', 1));
  assert.equal(transactionReference('STK', null), null);
  for (const id of [0, -1, '1x', 1.5]) assert.throws(() => transactionReference('STK', id));
});
test('model serialization exposes transaction IDs and PO linkage without changing numeric IDs', () => {
  const order = PurchaseOrder.build({ id: 42 });
  const movement = StockMovement.build({ id: 5, referenceType: 'purchase_order', referenceId: 42 });
  const warehouse = InventoryMovement.build({ id: 5 });
  assert.equal(order.toJSON().transactionId, 'INV-PO-0000000042');
  assert.equal(movement.toJSON().transactionId, 'INV-STK-0000000005');
  assert.equal(movement.toJSON().parentTransactionId, order.transactionId);
  assert.equal(warehouse.toJSON().transactionId, 'INV-WHM-0000000005');
  movement.reason = 'Updated description';
  assert.equal(movement.toJSON().transactionId, 'INV-STK-0000000005');
  assert.equal(movement.id, 5);
  assert.throws(() => { movement.transactionId = 'caller-value'; });
});

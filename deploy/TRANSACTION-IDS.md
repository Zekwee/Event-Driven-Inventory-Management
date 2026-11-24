# Inventory transaction references

Inventory now returns a server-generated, read-only transactionId for saved
purchase orders, legacy stock movements and warehouse movements:

| Record | Example |
|---|---|
| StockMovement | INV-STK-0000000001 |
| PurchaseOrder | INV-PO-0000000001 |
| InventoryMovement (warehouse ledger) | INV-WHM-0000000001 |

These are deterministic references derived from the persisted numeric primary key
and record type. No new columns, backfill, schema changes or migration are needed.
They are stable across refresh, restart and normal updates, including old records.
Unsaved records have a null reference. Never reset/reuse primary keys in production.
References identify records within this Inventory installation, not all environments.

Existing numeric IDs, product IDs, order numbers and foreign keys are unchanged.
Do not send transactionId in create/update bodies. Consumers store the reference
alongside sourceModule=inventory and their own local transaction/receipt ID.
This is not an API credential, caller-supplied correlation ID or idempotency key.
It does not implement receipt ingestion or prevent repeated stock postings.

Existing endpoints return the additional transactionId through model serialization:
- GET /api/v1/purchase-orders and /api/v1/purchase-orders/:id
- POST/PUT/PATCH/status purchase-order responses
- GET /api/v1/stock-movements and /api/v1/stock-movements/product/:productId
- GET /api/v1/products/:id under stock_movements
- POST /api/v1/products/:id/adjust-stock returns data.transactionId referring to
  the new movement; data.id still refers to the product, not that movement.
- GET/POST /api/inventory/movements

Legacy purchase-order receiving movements also expose parentTransactionId with
the order's INV-PO reference. Each movement line has its own INV-STK reference.
All existing auth/role requirements remain in effect. To retrieve a specific
order use its existing numeric-ID endpoint; movement history includes numeric id
and productId as before. No new transaction lookup route is introduced.

UI: Stock Movements table, Purchase Orders list and order detail show the reference.

EC2 update (no migration, no new dependencies):
```bash
cd ~/Event-Driven-Inventory-Management
git pull --ff-only origin main
node --test tests/transactionReference.test.js
pm2 restart ecosystem.config.cjs --env production --update-env
pm2 save
```

Verify an existing order or movement twice over its authenticated GET endpoint:
the transactionId must match. For a new manual movement, keep data.transactionId
from its successful response and compare with movement history. Do not create
stock-changing transactions merely to run a deployment health check.

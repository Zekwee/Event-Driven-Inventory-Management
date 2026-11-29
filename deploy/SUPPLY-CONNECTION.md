# Enable live Supply supplier records

No database migration is needed. On EC2 after pulling:

```bash
cd ~/Event-Driven-Inventory-Management
git pull --ff-only origin main
nano .env
```

Set SUPPLY_API_BASE_URL=https://rekta-supplier.petcareplus.tech and set
SUPPLY_API_KEY to the reader key shared privately by Supply. Use dotenv quotes
around the key if needed. Never paste keys in Git, commands, chat or logs.

```bash
node --test tests/supplyClient.test.js tests/supplySupplierMirror.test.js
pm2 restart ecosystem.config.cjs --env production --update-env
pm2 save
```

Open HTTPS /suppliers while signed in. With base URL configured, this page fetches
GET /api/integration/suppliers from Supply on every request. Search/pagination are
local to the returned export. Details use the remote ID only with source=supply.
Dashboard, Product forms, Product list, and Purchase Order forms now refresh a
small local mirror of the Supply supplier export. Inventory stores each Supply
supplier under the negative of its positive Supply ID (Supply #1 -> local #-1).
This avoids colliding with Inventory's positive auto-increment IDs and lets the
existing product and purchase-order foreign keys use the supplier. Existing
positive local supplier IDs remain unchanged. Supply-managed mirror rows are
read-only in Inventory and are marked inactive if removed from the Supply export;
historical references remain. Supply remains the owner of these records.

The Suppliers page itself still reads Supply live. /suppliers?source=local shows
both local rows and the mirror, labelling Supply-managed rows. The Inventory
GET /api/v1/suppliers response also includes mapped rows with negative IDs.
When Supply is unavailable, dashboard/forms show last-synced data and a warning;
the supplier API returns 503 rather than pretending its list is current.

Check: create/update a supplier in Supply, refresh Inventory, confirm the changed
record. Check the dashboard supplier count and Product/New Product supplier
dropdown, then save a product with a Supply supplier and confirm its detail page
shows that name. A fresh Inventory database still needs a category before a
product can be created. The key is never sent to the browser; no new CORS origin
is required for this server-to-server call.

Open `/purchase-orders?source=supply` for live,
read-only Supplier purchase orders and their line items. Inventory purchase
orders stay at `/purchase-orders`. Product pages link to their complete,
paginated stock movement history through `/stock-movements?product_id=<id>`.
Supplier receipts are not posted to Inventory stock by these views.

# Enable live Supply supplier records

No database migration or supplier import is needed. On EC2 after pulling:

```bash
cd ~/Event-Driven-Inventory-Management
git pull --ff-only origin main
nano .env
```

Set SUPPLY_API_BASE_URL=https://rekta-supplier.petcareplus.tech and set
SUPPLY_API_KEY to the reader key shared privately by Supply. Use dotenv quotes
around the key if needed. Never paste keys in Git, commands, chat or logs.

```bash
node --test tests/supplyClient.test.js
pm2 restart ecosystem.config.cjs --env production --update-env
pm2 save
```

Open HTTPS /suppliers while signed in. With base URL configured, this page fetches
GET /api/integration/suppliers from Supply on every request. Search/pagination are
local to the returned export. Details use the remote ID only with source=supply.
Local supplier CRUD remains at /suppliers?source=local; local IDs and records are
not mapped to remote IDs. Local Inventory API responses are unchanged.

Check: create/update a supplier in Supply, refresh Inventory, confirm the changed
record. Empty data and API failure have distinct displays. API failure returns
503 with a retry message, never a fake empty list. The key is never sent to the
browser; no new CORS origin is required for this server-to-server call.

Orders/receipts are documented in the handoff but not displayed or posted by
this supplier-list integration. No stock changes are made.

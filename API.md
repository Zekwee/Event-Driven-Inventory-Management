# Rekta Build — Inventory API (`/api/v1`)

JSON API for other ERP modules (sales, purchasing, HR, etc.) to read and update
inventory data. The web UI keeps working separately with session login — the API
uses per-module tokens instead.

## Authentication

Every request needs an API key, issued per module by an admin on the
**API Keys** page (`/api-keys`). Send it as either header:

```
Authorization: Bearer rbk_<48 hex chars>
X-API-Key: rbk_<48 hex chars>
```

Only the SHA-256 hash is stored — a lost key cannot be recovered, revoke and
issue a new one. `GET /api/v1/health` echoes which module/role the key maps to.

## Roles

Keys carry a role (`admin` / `manager` / `staff`), same rules as the web UI:

- **staff** — read everything + create purchase orders
- **manager** — staff + create/update products, categories, suppliers, POs, adjust stock
- **admin** — manager + delete POs (and all deletes elsewhere are manager+)

Writes on `products`, `categories`, `suppliers` require manager+. Status changes
and PO edits require manager+; PO delete requires admin.

## Conventions

Stock movements and purchase orders now include a stable, read-only
`transactionId`. PO receiving movements also include `parentTransactionId`.
See [transaction references](deploy/TRANSACTION-IDS.md) for formats and semantics.

When Supply integration is configured, `GET /api/v1/suppliers` includes
Supply-managed suppliers mirrored with negative Inventory IDs (Supply ID 1 is
Inventory supplier ID -1). Use the Inventory ID in `supplier_id` for Inventory
products and purchase orders. Supply remains the source of supplier details;
see [Supply connection](deploy/SUPPLY-CONNECTION.md).

For the exact verified full paths, fields, pagination exceptions, and consumer
smoke checks, see [deployment integration contract](deploy/INTEGRATION.md).

- Success: `{ "data": ... }` — lists include `X-Total-Count`, `X-Page`, `X-Per-Page` headers.
- Errors: `{ "error": "message" }` with proper HTTP status (400/401/403/404/422/500).
- Pagination: `?page=1&per_page=20` (per_page max 100, default 20).
- PO line items use 10% tax computed server-side — never send totals.

## Endpoints

### Health
`GET /api/v1/health` → `{ data: { status, module, role } }`

### Products
| Method | Path | Notes |
|---|---|---|
| GET | `/v1/products` | filters: `search`, `category_id`, `supplier_id`, `stock_status=in\|low\|out`, `low_stock=true` |
| GET | `/v1/products/low-stock` | qty <= min_stock_level, ordered by qty |
| GET | `/v1/products/:id` | includes last 20 stock movements |
| POST | `/v1/products` | manager+ — body: name, sku, category_id, unit_price, cost_price, optional fields |
| PUT/PATCH | `/v1/products/:id` | manager+ |
| DELETE | `/v1/products/:id` | manager+ (soft delete) |
| GET | `/v1/products/archived` | manager+; archived rows, paginated; excluded from normal product/POS lists |
| POST | `/v1/products/:id/restore` | manager+; restore archived product and its original ID/SKU |
| POST | `/v1/products/:id/adjust-stock` | manager+ — `{ type: in\|out\|adjustment\|return, quantity, reason?, notes?, user_id? }` |

### Categories
`GET/POST /v1/categories`, `GET/PUT/PATCH/DELETE /v1/categories/:id`
Body: `name`, optional `slug` (auto from name), `description`, `parent_id`, `is_active`.

### Suppliers
`GET/POST /v1/suppliers`, `GET/PUT/PATCH/DELETE /v1/suppliers/:id` — same pattern + `?search=`.

### Purchase Orders
| Method | Path | Notes |
|---|---|---|
| GET | `/v1/purchase-orders` | filters: `status`, `supplier_id` |
| GET | `/v1/purchase-orders/:id` | full order + items + products |
| POST | `/v1/purchase-orders` | **any key** — `{ supplier_id, user_id, items: [{product_id, quantity, unit_price}], notes?, expected_date? }` |
| PUT/PATCH | `/v1/purchase-orders/:id` | manager+ — draft/pending only, replaces items |
| POST | `/v1/purchase-orders/:id/status` | manager+ — `{ status, user_id }`; `received` auto-adds stock + movements |
| DELETE | `/v1/purchase-orders/:id` | admin — draft only |

`user_id` is required on create/status — API calls have no session, so the
calling module must say which user the action belongs to.

### Stock
| Method | Path | Notes |
|---|---|---|
| GET | `/v1/stock-movements` | filters: `product_id`, `type`, `from`, `to` (dates) |
| GET | `/v1/stock-movements/product/:productId` | last 50 for one product |
| GET | `/v1/stock-summary` | totals: products, stock value, low/out-of-stock counts |

### Inventory integration contract
These endpoints are intended for the other RektaBuild modules. They use the same
API-key headers and return `{ source, exportedAt, count, data }`.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/inventory/products` | active shared products |
| GET | `/api/inventory/warehouses` | active inventory warehouses |
| POST | `/api/inventory/warehouses` | `{ code, name, type, address? }` |
| GET | `/api/inventory/stock-levels` | filters: `productId`, `warehouseId`; includes on-hand, reserved, available, unit |
| GET | `/api/inventory/low-stock` | products at or below the configured reorder point |
| GET | `/api/inventory/movements?productId=&from=&to=` | append-only movement history |
| POST | `/api/inventory/movements` | posts `{ productId, warehouseId, type, quantity, referenceType, referenceId?, referenceNumber?, remarks?, userId? }`; repeated reference is idempotent |

Movement types are `IN`, `OUT`, `TRANSFER`, `ADJUSTMENT`, and `RETURN`. The
inventory integration tables are created non-destructively with:

```bash
npm run migrate:inventory
```

## Example

```bash
curl -H "Authorization: Bearer rbk_xxx" http://localhost:3000/api/v1/products?stock_status=low

curl -X POST -H "Authorization: Bearer rbk_xxx" -H "Content-Type: application/json" \
  -d '{"type":"out","quantity":5,"reason":"Sale","user_id":1}' \
  http://localhost:3000/api/v1/products/3/adjust-stock
```

## Setup notes

- `npm run migrate` recreates tables including `api_keys` (force sync — wipes data).
- `npm run seed` seeds demo data only when tables are empty.
- Config lives in `.env` (see `.env.example`): DB creds, `SESSION_SECRET`, `PORT`, `CORS_ORIGIN`.

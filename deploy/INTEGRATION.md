# Verified integration contract

Base `https://inventory.example.com/api/v1`. Health `GET /api/v1/health`.
All routes require Bearer or X-API-Key, including health. Paths relative to base:

| Method | Path | Role | Query/body |
|---|---|---|---|
| GET | /health | all | data:{status:ok,module,role} |
| GET | /products | all | search,category_id,supplier_id,stock_status=in/low/out,low_stock=true/1,page,per_page |
| GET | /products/low-stock | all | no pagination |
| GET | /products/:id | all | Category,Supplier,last 20 stock_movements |
| POST | /products | manager/admin | product body below |
| PUT,PATCH | /products/:id | manager/admin | full product body (PATCH also replaces defaults) |
| DELETE | /products/:id | manager/admin | soft delete |
| POST | /products/:id/adjust-stock | manager/admin | type=in/out/adjustment/return,integer quantity>=1,reason?,notes?,user_id? |
| GET | /categories | all | parent/children; unpaginated |
| GET | /categories/:id | all | products_count |
| POST | /categories | manager/admin | name; slug?,description?,parent_id?,is_active? |
| PUT,PATCH | /categories/:id | manager/admin | full category body |
| DELETE | /categories/:id | manager/admin | blocked by products/children |
| GET | /suppliers | all | search; unpaginated |
| GET | /suppliers/:id | all | products,10 recent_purchase_orders |
| POST | /suppliers | manager/admin | name; email?,phone?,address?,city?,country?,contact_person?,is_active? |
| PUT,PATCH | /suppliers/:id | manager/admin | full supplier body |
| DELETE | /suppliers/:id | manager/admin | blocked by products |
| GET | /purchase-orders | all | status,supplier_id,page,per_page |
| GET | /purchase-orders/:id | all | items/products |
| POST | /purchase-orders | all | order body below |
| PUT,PATCH | /purchase-orders/:id | manager/admin | full order body; draft/pending only; replaces items |
| POST | /purchase-orders/:id/status | manager/admin | status,user_id |
| DELETE | /purchase-orders/:id | admin | draft only |
| GET | /stock-movements | all | product_id,type,from/to=YYYY-MM-DD,page,per_page |
| GET | /stock-movements/product/:productId | all | latest 50 |
| GET | /stock-summary | all | total_products,total_value,low_stock,out_of_stock |

Product required: name,sku,category_id,unit_price>=0,cost_price>=0. Optional:
description,supplier_id,quantity,min_stock_level,max_stock_level,unit(default pcs),
location,barcode,is_active (JSON boolean). Order required: supplier_id,user_id,
nonempty items:[{product_id,quantity(integer>=1),unit_price>=0}]; notes?,expected_date?.
10% tax computed by server. Status: draft,pending,approved,received,cancelled.
Receiving changes stock transactionally. user_id must exist in Inventory.

Success `{data:objectOrArray}` (201 create, otherwise 200); delete data:{message}.
Errors `{error:message}`: 401 absent/invalid/revoked key, 403 role, 404 resource,
422 validation/business rule, 500 unexpected. Exception: last-50 movements missing
product returns 404 `{data:{error:"Product not found."}}`.
Response fields generally camelCase (id,sku,quantity,minStockLevel,unit,costPrice),
requests often snake_case; decimals may be strings. No productCode identifier.
Only products/orders/movements lists paginate: page default/min 1, per_page
default 20 clamped 1..100. All return X-Total-Count; only products also X-Page and
X-Per-Page. Other lists unpaginated. This corrects API.md's older generic claim.

Consumer: GET products for catalog/quantity, products/:id detail, stock-summary
totals, stock-movements audit. Keep exact Inventory product id as product_id.
External HR employee IDs are not automatically Inventory user IDs.

Admin creates one key per consumer at /api-keys, copies plaintext once, shares
privately. Generation: rbk_ plus 48 hex chars (24 random bytes); only SHA-256 hash
stored. Consumer stores key server-side and sends Authorization: Bearer <rbk_key>
or X-API-Key. Never put keys in browser JS/Git/logs. Revoke sets isActive=false:
next request gets 401, in-flight requests may finish. No automatic expiry; lost
keys require replacement. Staff can create POs, so it is not strictly read-only.

Earlier /api/inventory extension remains: GET products,warehouses,stock-levels
(productId/warehouseId),low-stock,movements(productId/from/to). Envelope
{source,exportedAt,count,data}; movements max 200, others unpaginated. POST
warehouses/movements requires manager/admin. Warehouse balances are separate from
Product.quantity; do not combine stock sources. Receipt ingestion, requisitions
and counts remain unfinished in that extension.

## Authenticated read-only smoke tests (EC2 bash)
```bash
read -rsp 'API key: ' REKTA_KEY; echo
printf 'header = "Authorization: Bearer %s"\n' "$REKTA_KEY" | curl --config - --fail-with-body -sS https://inventory.example.com/api/v1/health
printf 'header = "Authorization: Bearer %s"\n' "$REKTA_KEY" | curl --config - --fail-with-body -sS -D - 'https://inventory.example.com/api/v1/products?page=1&per_page=5'
unset REKTA_KEY
```
Health should return data:{status:"ok",module:"assigned module",role:"staff"}.
Products returns 200, headers and data:[...] (empty on fresh DB).
No keys in URL/history; do not use verbose curl. Health verifies key/DB lookup,
not every table or a complete readiness check. CORS does not authenticate callers.

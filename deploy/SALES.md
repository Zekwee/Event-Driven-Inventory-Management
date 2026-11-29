# Inventory sales and dashboard report

Use the cashier-style Point of Sale at `/sales/new` (manager/admin). Add products
to the cart, adjust quantities and discount, choose payment and complete checkout.
Cash payments save amount tendered and change; the receipt at `/sales/:id` is
printable. Each sale saves price and cost
snapshots, payment method, customer name if given, discount, and line items.
The same database transaction deducts Product.quantity and writes a linked
StockMovement with `referenceType=sale` and the numeric sale ID. Sales are
append-only through this UI; correct mistakes using a documented reversal
procedure, not manual SQL edits. The dashboard shows recorded sales only:
transactions, gross, discounts, net, cost, gross profit, top products, daily
sales, and payment methods. Gross profit is net sales minus recorded product
cost; it is not accounting net profit. Refunds, tax and fees are not recorded.

Existing EC2 database: make a restricted backup before the schema command:

```bash
umask 077
mkdir -p /home/ubuntu/rekta-backups
sudo mysqldump --single-transaction --no-tablespaces Rekta > /home/ubuntu/rekta-backups/rekta-before-sales.sql
sudo mysql
```

In the MySQL prompt, temporarily grant privileges for new tables:

```sql
GRANT CREATE, REFERENCES ON Rekta.* TO 'rekta_app'@'127.0.0.1';
EXIT;
```

Then run:

```bash
cd ~/Event-Driven-Inventory-Management
git pull --ff-only origin main
npm run schema:sales -- --apply
node --test tests/sales.test.js
pm2 restart ecosystem.config.cjs --env production --update-env
pm2 save
```

Revoke CREATE and REFERENCES again using `sudo mysql`:

```sql
REVOKE CREATE, REFERENCES ON Rekta.* FROM 'rekta_app'@'127.0.0.1';
EXIT;
```

Keep the dump outside the Git working tree and restrict access to it. The schema command only
creates `sales` and `sale_items` if both are absent. If one exists already, it
stops for inspection. Never run `npm run migrate` on production. Verify `/sales`
and `/dashboard` over HTTPS, then record one intentional demo sale on a stocked
product and check quantity, stock movement and dashboard totals. Rolling back
code after a sale needs care: keep the new tables and a backup; do not drop them
or erase transactions.

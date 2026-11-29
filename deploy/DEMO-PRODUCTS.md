# Demo construction products

`npm run seed:demo-products` previews the 12 construction products to add.
`npm run seed:demo-products -- --apply` inserts them. Take a MySQL backup before
applying on EC2. This script uses the existing schema and needs no migration or
PM2 restart. Do **not** run the legacy `npm run seed` in production.

The script creates missing demo categories, adds products with stock, and records
an opening stock movement for each product in one database transaction. It does
not create users, suppliers, purchase orders, or sales. Products have no assigned
supplier until one is selected in the UI. SKUs beginning with `DEMO-` are skipped
on later runs, including archived products; existing data is not overwritten.
Prices use the application's currently displayed currency ($).

On EC2, after pulling the commit:

```bash
cd ~/Event-Driven-Inventory-Management
npm run seed:demo-products
umask 077
mkdir -p /home/ubuntu/rekta-backups
backup="/home/ubuntu/rekta-backups/rekta-before-demo-products-$(date +%Y%m%d-%H%M%S).sql"
sudo mysqldump --single-transaction --no-tablespaces Rekta > "$backup"
test -s "$backup" && ls -lh "$backup" && npm run seed:demo-products -- --apply
```

Check `/products`, `/sales/new`, and `/stock-movements` after applying. If the
seed fails, its transaction rolls back the new categories, products, and
movements. Do not re-import the full database backup without reviewing later
changes to the database.

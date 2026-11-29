# Point of Sale update for an existing EC2 installation

The POS cashier uses the same `sales` and `sale_items` transactions as the
dashboard sales report. Cash checkout now stores the amount tendered and change
on the sale; bank and other payments leave those fields empty. The server
rechecks current prices and stock before committing a sale, writes one stock-out
movement per line, and rejects insufficient cash or stock. The receipt can be
printed from `/sales/:id`. Sale history remains at `/sales`.

The previously deployed `sales` table needs two nullable columns. Use a new
backup and the additive migration. Do not run `npm run migrate` or
`npm run schema:sales` on the existing EC2 database.

```bash
cd ~/Event-Driven-Inventory-Management
git pull --ff-only origin main
umask 077
mkdir -p /home/ubuntu/rekta-backups
sudo mysqldump --single-transaction --no-tablespaces Rekta > /home/ubuntu/rekta-backups/rekta-before-pos.sql
test -s /home/ubuntu/rekta-backups/rekta-before-pos.sql && ls -lh /home/ubuntu/rekta-backups/rekta-before-pos.sql
sudo mysql -e "GRANT ALTER ON Rekta.* TO 'rekta_app'@'127.0.0.1';"
npm run schema:pos -- --apply
sudo mysql -e "REVOKE ALTER ON Rekta.* FROM 'rekta_app'@'127.0.0.1';"
node --test tests/sales.test.js
pm2 restart ecosystem.config.cjs --env production --update-env
pm2 save
```

If the backup or schema command fails, stop before PM2 restart. Revoke temporary
ALTER privilege even on schema failure. The migration checks that sales tables
exist and adds only missing columns; it does not erase existing sales. Verify
`/sales/new`, `/sales`, `/dashboard`, and a receipt over HTTPS. An intentional
demo checkout changes real stock and report totals. Refunds and tax remain
outside this POS version.

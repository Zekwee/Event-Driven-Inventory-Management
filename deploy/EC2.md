# Manual EC2 guide

Assumes Ubuntu 24.04 LTS, dedicated EC2, own domain, Node 24 LTS, MySQL 8/RDS.
Replace inventory.example.com, <EC2_PUBLIC_IP>, <DB_ENDPOINT>, credentials.
No deployment has been executed or verified on EC2.

## DNS and network
Assign Elastic IP; DNS A inventory.example.com -> <EC2_PUBLIC_IP>. Remove stale
AAAA unless IPv6 works. EC2 SG inbound: 22 from admin IP/32; 80/443 public; never
3000/3306 public. RDS private endpoint in reachable VPC, inbound 3306 from EC2 SG
only. Allow outbound DB/DNS/HTTPS. Local MySQL instead of RDS must bind loopback.
Use Inventory's own DB, not Supply's.

## Install (SSH as ubuntu)
```bash
sudo apt-get update
sudo apt-get install -y git curl nginx mysql-client build-essential python3 snapd
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh -o /tmp/rekta-nvm-install.sh
less /tmp/rekta-nvm-install.sh
bash /tmp/rekta-nvm-install.sh
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm install 24
nvm alias default 24
node --version
npm install -g pm2
sudo install -d -o ubuntu -g ubuntu /srv/rekta-inventory
git clone https://github.com/Zekwee/Event-Driven-Inventory-Management.git /srv/rekta-inventory
cd /srv/rekta-inventory
npm ci --omit=dev
```
For private Git use deploy key/credential helper, never token in clone URL.

## DB and environment
DB administrator creates EMPTY Rekta (utf8mb4), dedicated schema user with
SELECT,INSERT,UPDATE,DELETE,CREATE,ALTER,INDEX,REFERENCES on Rekta.*; runtime
rekta_app with SELECT,INSERT,UPDATE,DELETE only. Restrict host to EC2 private IP
where supported, constrain RDS SG always. Set unique passwords privately using
admin SQL client. No global grants. If local DB install mysql-server separately.
```bash
mysql -h <DB_ENDPOINT> -u rekta_app -p Rekta -e 'SELECT 1'
umask 077
cp .env.production.example .env
chmod 600 .env
openssl rand -hex 48
nano .env
```
Set generated SESSION_SECRET, real DB endpoint/name/user/password, explicit HTTPS
CORS origins without wildcard/path/trailing slash. NODE_ENV=production,
HOST=127.0.0.1, PORT=3000. Never print .env. For RDS enforcing TLS configure
verified mysql2 CA before deploying; this kit does not configure DB TLS.

## First install only
Temporarily use schema user in .env:
```bash
npm run schema:setup -- --empty-database
```
Refuses nonempty DB. Plain sync creates app/sessions tables without force/alter
or seed. MySQL DDL is not transactional; partial failure requires inspection and
reviewed SQL to finish. Never erase data to retry. Switch .env to runtime user.
```bash
read -rp 'Admin email: ' ADMIN_EMAIL
read -rp 'Admin name: ' ADMIN_NAME
read -rsp 'Unique password (16+ chars): ' ADMIN_PASSWORD; echo
export ADMIN_EMAIL ADMIN_NAME ADMIN_PASSWORD
npm run admin:create
unset ADMIN_EMAIL ADMIN_NAME ADMIN_PASSWORD
npm run test:deployment
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup
```
Execute exact sudo startup command printed by PM2, then pm2 save. Use ubuntu PM2,
not root. Regenerate startup after Node upgrades. Never run migrate/seed in prod;
guards reject these. Imported demo accounts require password rotation/deactivation
before public traffic; no imported users are silently modified.

## Nginx and HTTPS
```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/rekta-inventory
sudo nano /etc/nginx/sites-available/rekta-inventory
sudo ln -s /etc/nginx/sites-available/rekta-inventory /etc/nginx/sites-enabled/rekta-inventory
sudo nginx -t
sudo systemctl reload nginx
sudo snap install --classic certbot
sudo /snap/bin/certbot --nginx --redirect -d inventory.example.com
sudo nginx -t
sudo systemctl reload nginx
sudo /snap/bin/certbot renew --dry-run
systemctl list-timers --all | grep certbot
```
Replace server_name first. DNS/80 must work. HTTP bootstrap avoids nonexistent
certificates; Certbot adds 443 and HTTP-to-HTTPS redirect. Keep 80 for renewal.
Back up generated config; do not overwrite TLS config with bootstrap on updates.
Check curl -I http://inventory.example.com/login redirects. Browser login cookie
must show Secure, HttpOnly, SameSite=Lax. Loopback trust proxy accepts Nginx HTTPS
header; Nginx overwrites forwarding headers; Node binds only loopback.

## Verify and monitor
Create key at HTTPS /api-keys; run both [authenticated tests](INTEGRATION.md).
No key: /api/v1/health must return 401 JSON. Revoke temporary key and confirm 401.
```bash
pm2 status
pm2 logs rekta-inventory --lines 100
sudo tail -n 100 /var/log/nginx/rekta-error.log
ss -ltnp | grep 3000
df -h
```
Logs under ~/.pm2/logs and /var/log/nginx/rekta-*.log. Configure OS logrotate for
PM2 (daily, rotate 14, compress, copytruncate); verify Nginx rotation. Never log
auth headers/bodies. PM2 dump.pm2 may contain inherited env: keep ~/.pm2 private.

## Update, backup, rollback
```bash
cd /srv/rekta-inventory
git rev-parse HEAD
pm2 stop rekta-inventory
umask 077
mkdir -p /home/ubuntu/rekta-backups
mysqldump -h <DB_ENDPOINT> -u <BACKUP_USER> -p --single-transaction --no-tablespaces Rekta > /home/ubuntu/rekta-backups/rekta-TIMESTAMP.sql
git pull --ff-only
npm ci --omit=dev
npm run test:deployment
# Apply reviewed numbered additive SQL migrations only if required.
pm2 restart ecosystem.config.cjs --env production --update-env
pm2 save
```
Take RDS snapshot/dump and record commit before upgrades; encrypt/restrict backups,
test restore. Never run initial setup on existing DB; sync cannot upgrade columns.
Future changes need numbered SQL files reviewed/tested on restored DB, applied
with schema user during maintenance, record checksum/time in operations ledger.
This deployment changes no existing columns. Missing earlier optional inventory
tables require reviewed additive SQL before using their pages.

Code rollback: stop PM2, git switch --detach <PREVIOUS_COMMIT>, npm ci --omit=dev,
restart ecosystem with --env production, rerun checks. Do not blindly reverse
DDL. Restore backup to NEW DB, validate counts/checks, switch .env DB_NAME and
restart. Retain original DB. Restore loses post-snapshot writes: get operational
approval before switching. Never import over live DB.

EC2-only checks: DNS, SG, DB permissions, Linux bcrypt install, nginx -t, certificate
issuance/renewal, cookie behavior and reboot persistence. Repo has no build/lint
script. Existing CSRF/rate-limit and stock concurrency gaps remain outside this kit.

Sources: [Node](https://nodejs.org/en/download),
[PM2](https://pm2.keymetrics.io/docs/usage/startup/),
[Certbot](https://certbot.eff.org/instructions?ws=nginx&os=ubuntunoble).

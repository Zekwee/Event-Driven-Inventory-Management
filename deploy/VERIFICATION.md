# Local verification

- `npm.cmd run test:deployment`: 2 passed, 0 failed (production env validation;
  Express 4 rejected promise reaches JSON error handler).
- `node --check index.js`, schema-setup.js, create-admin.js, ecosystem.config.cjs:
  passed. Deployment and integration scripts use installed dependencies only.
- `git diff --check`: passed; Windows line-ending notices only.
- `git ls-files .env '*.pem' '*.key' '*.sql'`: no matches.
- Nginx command unavailable locally; config validation pending on Ubuntu EC2.
- No production schema commands run against any database in this task.
- No EC2 access, deployment, DNS, TLS, renewal, or production API checks performed.
- No lint/build scripts are defined by this server-rendered project.

Run EC2.md and share nginx -t, PM2 status, authenticated health/product response,
cookie and certificate renewal results before declaring deployment successful.

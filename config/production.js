export function validateProduction(env = process.env) {
  if (env.NODE_ENV !== 'production') return;
  for (const name of ['SESSION_SECRET', 'CORS_ORIGIN', 'DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASS']) {
    if (!env[name] || /REPLACE|change-me|<|>/i.test(env[name])) throw new Error(`Set a real ${name} in the EC2 environment.`);
  }
  if (env.SESSION_SECRET.length < 48 || new Set(env.SESSION_SECRET).size < 12) throw new Error('SESSION_SECRET must be a strong random secret of at least 48 characters.');
  for (const origin of env.CORS_ORIGIN.split(',').map(s => s.trim())) {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.origin !== origin) throw new Error('CORS_ORIGIN must contain explicit HTTPS origins only.');
  }
  if (env.HOST && env.HOST !== '127.0.0.1') throw new Error('Production HOST must be 127.0.0.1 behind local Nginx.');
}
validateProduction();

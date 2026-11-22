module.exports = {
  apps: [{
    name: 'rekta-inventory',
    cwd: __dirname,
    script: 'server.js',
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    max_memory_restart: '500M',
    time: true,
    env_production: { NODE_ENV: 'production', HOST: '127.0.0.1', PORT: 3000 }
  }]
};

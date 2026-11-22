import { startServer } from './index.js';

try {
  await startServer();
} catch (error) {
  console.error('HTTP server startup failed:', error.code || error.name);
  process.exitCode = 1;
}

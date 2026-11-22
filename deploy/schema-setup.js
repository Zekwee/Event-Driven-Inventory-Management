import 'dotenv/config';
import { sequelize } from '../models/index.js';
import session from 'express-session';
import connectSequelize from 'connect-session-sequelize';

// Explicit first-install command only; plain sync never alters existing columns.
try {
  if (!process.argv.includes('--empty-database')) throw new Error('First install requires --empty-database; existing databases need reviewed SQL migrations.');
  const tables = await sequelize.getQueryInterface().showAllTables();
  if (tables.length) throw new Error('Database is not empty. Refusing schema setup; use reviewed additive migrations.');
  await sequelize.sync();
  const Store = connectSequelize(session.Store);
  const store = new Store({ db: sequelize, tableName: 'sessions' });
  store.stopExpiringSessions();
  await store.sync();
  console.log('Initial schema created; no demo data seeded.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { await sequelize.close(); }

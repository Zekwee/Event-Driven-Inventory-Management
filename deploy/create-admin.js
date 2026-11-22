import 'dotenv/config';
import bcrypt from 'bcrypt';
import { sequelize, User } from '../models/index.js';
try {
  const { ADMIN_EMAIL: email, ADMIN_NAME: name, ADMIN_PASSWORD: password } = process.env;
  if (!email || !name || !password || password.length < 16 || password.toLowerCase().includes('password')) throw new Error('Provide ADMIN_EMAIL, ADMIN_NAME and a unique ADMIN_PASSWORD (16+ characters) through the environment.');
  if (await User.findOne({ where: { email } })) throw new Error('User already exists; no account changed.');
  await User.create({ email, name, password: await bcrypt.hash(password, 12), role: 'admin', isActive: true });
  console.log('Admin created.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { await sequelize.close(); }

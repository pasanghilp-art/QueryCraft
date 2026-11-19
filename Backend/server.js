import 'dotenv/config';
import bcrypt from 'bcryptjs';
import app from './src/app.js';
import { connectDatabase } from './src/config/database.js';
import Admin from './src/models/Admin.js';

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

async function ensureBootstrapAdmin(email, password) {
  const existing = await Admin.findOne({ email });
  if (existing) return;

  const passwordHash = await bcrypt.hash(password, 12);
  await Admin.create({ email, passwordHash, role: 'admin' });
  console.info(`Created bootstrap admin: ${email}`);
}

async function start() {
  const jwtSecret = requiredEnv('JWT_SECRET');
  if (jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long.');
  }
  const adminEmail = requiredEnv('ADMIN_EMAIL').toLowerCase();
  const adminPassword = requiredEnv('ADMIN_PASSWORD');
  if (adminPassword.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters long.');
  }
  const port = Number(process.env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port.');
  }

  await connectDatabase(requiredEnv('MONGODB_URI'));
  await ensureBootstrapAdmin(adminEmail, adminPassword);

  app.listen(port, () => {
    console.info(`QueryCraft API listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start QueryCraft API:', error);
  process.exitCode = 1;
});
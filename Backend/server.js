import 'dotenv/config';
import bcrypt from 'bcryptjs';
import app from './src/app.js';
import { connectDatabase } from './src/config/database.js';
import Admin from './src/models/Admin.js';
import Survey from './src/models/Survey.js';

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

async function ensureBootstrapAdmin(email, password) {
  const existing = await Admin.findOne({ email });
  if (existing) return existing;

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await Admin.create({ email, passwordHash, role: 'admin' });
  console.info(`Created bootstrap admin: ${email}`);
  return admin;
}

async function assignLegacySurveys(adminId) {
  const result = await Survey.updateMany(
    { $or: [{ ownerId: { $exists: false } }, { ownerId: null }] },
    { $set: { ownerId: adminId } }
  );
  if (result.modifiedCount > 0) {
    console.info(`Assigned ${result.modifiedCount} existing surveys to the bootstrap admin.`);
  }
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
  const bootstrapAdmin = await ensureBootstrapAdmin(adminEmail, adminPassword);
  await assignLegacySurveys(bootstrapAdmin._id);

  app.listen(port, () => {
    console.info(`QueryCraft API listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start QueryCraft API:', error);
  process.exitCode = 1;
});
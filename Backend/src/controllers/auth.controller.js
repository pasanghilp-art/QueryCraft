import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import { HttpError } from '../utils/surveyValidation.js';
import { validateRegistration } from '../utils/authValidation.js';

export async function signup(req, res) {
  const { email, password } = validateRegistration(req.body);
  if (await Admin.exists({ email })) {
    throw new HttpError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await Admin.create({ email, passwordHash, role: 'admin' });
  return res.status(201).json({
    user: { id: admin.id, email: admin.email, role: admin.role },
  });
}

export async function login(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const admin = email ? await Admin.findOne({ email }).select('+passwordHash') : null;
  const matches = admin && password && (await bcrypt.compare(password, admin.passwordHash));

  if (!matches) throw new HttpError(401, 'Email or password is incorrect.');

  const user = { id: admin.id, email: admin.email, role: admin.role };
  const token = jwt.sign(
    { email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { subject: user.id, expiresIn: '8h' }
  );
  return res.json({ token, user });
}

export function me(req, res) {
  return res.json(req.user);
}
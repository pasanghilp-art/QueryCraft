import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import { HttpError } from '../utils/surveyValidation.js';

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
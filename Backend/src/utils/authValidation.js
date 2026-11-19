import { HttpError } from './surveyValidation.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistration(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new HttpError(422, 'Enter a valid email address.');
  }
  if (!password || Buffer.byteLength(password, 'utf8') > 72) {
    throw new HttpError(422, 'Password is required and must be no more than 72 bytes.');
  }
  return { email, password };
}

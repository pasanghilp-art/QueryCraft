import jwt from 'jsonwebtoken';

export default function requireAuth(req, _res, next) {
  const authorization = req.get('authorization') || '';
  const [scheme, token] = authorization.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return unauthorized(next);
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (typeof payload !== 'object' || payload.role !== 'admin' || !payload.sub) {
      return unauthorized(next);
    }
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    return next();
  } catch {
    return unauthorized(next);
  }
}

function unauthorized(next) {
  const error = new Error('Your session has expired. Sign in again.');
  error.status = 401;
  return next(error);
}
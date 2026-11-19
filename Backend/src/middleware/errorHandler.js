export default function errorHandler(error, _req, res, _next) {
  if (res.headersSent) return;

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must be valid JSON.' });
  }
  if (error.name === 'CastError') {
    return res.status(404).json({ message: 'Resource not found.' });
  }
  if (error.name === 'ValidationError') {
    return res.status(422).json({ message: 'The request has invalid fields.' });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: 'A record with that value already exists.' });
  }

  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error(error);
  return res.status(status).json({
    message: status >= 500 ? 'An unexpected server error occurred.' : error.message,
    ...(error.details ? { details: error.details } : {}),
  });
}
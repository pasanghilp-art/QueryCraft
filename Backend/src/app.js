import cors from 'cors';
import express from 'express';
import authRoutes from './Routes/auth.routes.js';
import publicRoutes from './Routes/public.routes.js';
import surveyRoutes from './Routes/surveys.routes.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();
const allowedOrigins = new Set([
  'http://localhost:5173',
  'https://querycraft-front.onrender.com',
  ...(process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean),
]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      const error = new Error('Origin is not allowed by CORS.');
      error.status = 403;
      return callback(error);
    },
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/surveys', surveyRoutes);
app.use((_req, res) => res.status(404).json({ message: 'Route not found.' }));
app.use(errorHandler);

export default app;
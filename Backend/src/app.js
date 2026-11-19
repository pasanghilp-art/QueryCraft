import cors from 'cors';
import express from 'express';
import authRoutes from './Routes/auth.routes.js';
import publicRoutes from './Routes/public.routes.js';
import surveyRoutes from './Routes/surveys.routes.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin is not allowed by CORS.'));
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
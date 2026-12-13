import express from 'express';
import cors from 'cors';
import healthRoutes from './routes/health.routes.js';
import diagnosisRoutes from './routes/diagnosis.routes.js';
import vehicleValidationRoutes from './routes/vehicle-validation.routes.js';
import { errorHandlerMiddleware } from './middleware/error.middleware.js';
import { globalBurstLimiter } from './middleware/rate-limit.middleware.js';

import logger from './utils/logger.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.use(globalBurstLimiter);
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    // Allow internal server-to-server requests (no Origin header) or explicitly allowed origins
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.use((req, res, next) => {
  const start = Date.now();
  const requestId = req.headers['x-request-id'] || null;

  logger.info('HTTP_REQUEST_STARTED', requestId, {
    method: req.method,
    path: req.path,
  });

  res.on('finish', () => {
    logger.info('HTTP_REQUEST_FINISHED', requestId, {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
    });
  });

  next();
});

app.use('/api', healthRoutes);
app.use('/api', diagnosisRoutes);
app.use('/api', vehicleValidationRoutes);

app.use(errorHandlerMiddleware);

export default app;

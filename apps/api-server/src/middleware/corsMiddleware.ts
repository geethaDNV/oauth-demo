import cors from 'cors';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

/**
 * CORS middleware with credentials support
 */
export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, Postman, curl)
    if (!origin) {
      return callback(null, true);
    }

    if (config.allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn({ origin }, 'Blocked by CORS');
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-XSRF-Token'],
  exposedHeaders: ['X-XSRF-Token'],
  maxAge: 86400, // 24 hours
});

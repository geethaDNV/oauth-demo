import pinoHttp from 'pino-http';
import { logger } from '../utils/logger.js';
import type { Request } from 'express';

export const requestLogger = pinoHttp({
  logger,
  customLogLevel: (req, res, err) => {
    if (res.statusCode >= 400 && res.statusCode < 500) {
      return 'warn';
    } else if (res.statusCode >= 500 || err) {
      return 'error';
    }
    return 'info';
  },
  serializers: {
    req: (req) => ({
      id: req.id,
      method: req.method,
      url: req.url,
      // Never log passwords, tokens, or sensitive headers
      headers: Object.fromEntries(
        Object.entries(req.headers).filter(([key]) => 
          !['authorization', 'cookie', 'password'].includes(key.toLowerCase())
        )
      ),
    }),
    res: (res) => ({
      statusCode: res.statusCode,
    }),
  },
  customAttributeKeys: {
    req: 'request',
    res: 'response',
    err: 'error',
    responseTime: 'duration',
  },
  // Don't log request/response bodies
  autoLogging: {
    ignore: (req: Request) => req.url === '/health',
  },
});

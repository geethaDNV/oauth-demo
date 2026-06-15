import pinoHttp, { HttpLogger } from 'pino-http';
import type { IncomingMessage, ServerResponse } from 'http';
import { logger } from '../utils/logger.js';
import { config } from '../config/index.js';

/**
 * HTTP request/response logger middleware
 */
export const requestLogger: HttpLogger = pinoHttp({
  logger,
  autoLogging: {
    ignore: (req: IncomingMessage) => {
      // Don't log health check requests to reduce noise
      return req.url === '/health' || req.url === '/api/health';
    },
  },
  customLogLevel: (_req: IncomingMessage, res: ServerResponse, err?: Error) => {
    if (res.statusCode >= 500 || err) {
      return 'error';
    }
    if (res.statusCode >= 400) {
      return 'warn';
    }
    return 'info';
  },
  serializers: {
    req: (req: IncomingMessage & { socket?: { remoteAddress?: string; remotePort?: number } }) => ({
      method: (req as unknown as { method: string }).method,
      url: req.url,
      headers: config.nodeEnv === 'development' ? req.headers : undefined,
      remoteAddress: req.socket?.remoteAddress,
      remotePort: req.socket?.remotePort,
    }),
    res: (res: ServerResponse) => ({
      statusCode: res.statusCode,
      headers: config.nodeEnv === 'development' && typeof res.getHeaders === 'function' 
        ? res.getHeaders() 
        : undefined,
    }),
  },
});

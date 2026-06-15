import express from 'express';
import 'express-async-errors';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { publicKeyCache } from './utils/publicKeyCache.js';
import { corsMiddleware } from './middleware/corsMiddleware.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { router } from './routes/index.js';

async function startServer(): Promise<void> {
  const app = express();

  // Initialize public key cache
  try {
    await publicKeyCache.getPublicKey();
    logger.info('Auth server public key cached successfully');
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error(
      { 
        error: errorMessage,
        authServerUrl: config.authServerPublicKeyUrl,
      }, 
      'Failed to fetch public key from auth server'
    );
    logger.warn('Server will start but token validation may fail until auth server is available');
  }

  // Middleware (order matters!)
  app.use(requestLogger);
  app.use(corsMiddleware);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Routes
  app.use(router);

  // Error handler (must be last)
  app.use(errorHandler);

  // Start server
  const server = app.listen(config.port, () => {
    logger.info(
      {
        port: config.port,
        nodeEnv: config.nodeEnv,
        allowedOrigins: config.allowedOrigins,
      },
      '🚀 API Server started'
    );
  });

  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down gracefully...');
    
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });

    // Force shutdown after 10 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

// Start the server
startServer().catch((error) => {
  logger.error({ error }, 'Failed to start server');
  process.exit(1);
});

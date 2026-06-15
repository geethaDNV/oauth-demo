import express from 'express';
import 'express-async-errors';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { prisma, disconnectDb } from './utils/db.js';
import { initializeKeys } from './utils/jwt.js';
import { corsMiddleware } from './middleware/corsMiddleware.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { sessionMiddleware } from './middleware/sessionMiddleware.js';
import { generalRateLimiter } from './middleware/rateLimiter.js';
import { router } from './routes/index.js';

async function startServer(): Promise<void> {
  const app = express();

  // Initialize JWT keys
  try {
    await initializeKeys();
    logger.info('JWT keys loaded successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to load JWT keys. Run `npm run generate-keys` first.');
    process.exit(1);
  }

  // Test database connection
  try {
    await prisma.$connect();
    logger.info('Database connected successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to connect to database');
    process.exit(1);
  }

  // Middleware
  app.use(requestLogger);
  app.use(corsMiddleware);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(sessionMiddleware);
  app.use(generalRateLimiter);

  // Routes
  app.use(router);

  // Error handler (must be last)
  app.use(errorHandler);

  // Start server
  const server = app.listen(config.port, () => {
    logger.info(`🚀 OAuth Server running on port ${config.port}`);
    logger.info(`   Environment: ${config.nodeEnv}`);
    logger.info(`   Health check: http://localhost:${config.port}/health`);
  });

  // Graceful shutdown
  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received, shutting down gracefully...`);
    
    server.close(async () => {
      logger.info('HTTP server closed');
      await disconnectDb();
      process.exit(0);
    });

    // Force shutdown after 10 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// Start the server
startServer().catch((error) => {
  logger.error({ error }, 'Failed to start server');
  process.exit(1);
});

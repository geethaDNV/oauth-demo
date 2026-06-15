import { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { config } from '../config/index.js';
import { logger } from './logger.js';

// PostgreSQL connection pool for session store
// Configured for Neon serverless with pooler
export const pgPool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 10, // Maximum number of clients in the pool
  idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: 10000, // Wait 10 seconds for connection
  ssl: {
    rejectUnauthorized: false, // Neon uses SSL
  },
});

// Handle pool errors (Neon serverless may close idle connections)
pgPool.on('error', (err, client) => {
  logger.error({ error: err.message }, 'Unexpected database pool error');
  // Pool will automatically create new connections as needed
});

// Handle client connection errors
pgPool.on('connect', () => {
  logger.debug('New database pool client connected');
});

export const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'error' },
    { emit: 'event', level: 'warn' },
  ],
  datasources: {
    db: {
      url: config.databaseUrl,
    },
  },
});

prisma.$on('query', (e) => {
  logger.debug({ duration: e.duration, query: e.query }, 'Database query');
});

prisma.$on('error', (e) => {
  logger.error({ target: e.target, message: e.message }, 'Database error');
});

prisma.$on('warn', (e) => {
  logger.warn({ target: e.target, message: e.message }, 'Database warning');
});

// Test connection on startup
prisma.$connect()
  .then(() => logger.info('Database connected successfully'))
  .catch((err) => logger.error({ error: err.message }, 'Failed to connect to database'));

export async function disconnectDb(): Promise<void> {
  await prisma.$disconnect();
  await pgPool.end();
  logger.info('Database disconnected');
}

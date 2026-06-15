import { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { config } from '../config/index.js';
import { logger } from './logger.js';

// PostgreSQL connection pool for session store
export const pgPool = new pg.Pool({
  connectionString: config.databaseUrl,
});

export const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'error' },
    { emit: 'event', level: 'warn' },
  ],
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

export async function disconnectDb(): Promise<void> {
  await prisma.$disconnect();
  await pgPool.end();
  logger.info('Database disconnected');
}

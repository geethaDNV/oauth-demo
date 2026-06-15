import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

/**
 * Configuration schema validator
 */
const configSchema = z.object({
  port: z.coerce.number().int().min(1).max(65535).default(3000),
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  authServerIntrospectUrl: z.string().url(),
  authServerRevokeUrl: z.string().url(),
  authServerPublicKeyUrl: z.string().url(),
  apiServerSecret: z.string().min(32),
  allowedOrigins: z.string().transform((str) => str.split(',').map((s) => s.trim())),
  logLevel: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
});

/**
 * Parse and validate environment variables
 */
function loadConfig() {
  const result = configSchema.safeParse({
    port: process.env.PORT,
    nodeEnv: process.env.NODE_ENV,
    authServerIntrospectUrl: process.env.AUTH_SERVER_INTROSPECT_URL,
    authServerRevokeUrl: process.env.AUTH_SERVER_REVOKE_URL,
    authServerPublicKeyUrl: process.env.AUTH_SERVER_PUBLIC_KEY_URL,
    apiServerSecret: process.env.API_SERVER_SECRET,
    allowedOrigins: process.env.ALLOWED_ORIGINS,
    logLevel: process.env.LOG_LEVEL,
  });

  if (!result.success) {
    console.error('❌ Invalid environment variables:');
    console.error(JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }

  return result.data;
}

export const config = loadConfig();

export type Config = typeof config;

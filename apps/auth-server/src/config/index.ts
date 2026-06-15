import { config as dotenvConfig } from 'dotenv';
import { z } from 'zod';

dotenvConfig();

const configSchema = z.object({
  port: z.string().transform(Number).pipe(z.number().int().positive()).default('3001'),
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  databaseUrl: z.string().url(),
  jwtPrivateKeyPath: z.string(),
  jwtPublicKeyPath: z.string(),
  accessTokenTtlSeconds: z.string().transform(Number).pipe(z.number().int().positive()).default('900'),
  refreshTokenTtlDays: z.string().transform(Number).pipe(z.number().int().positive()).default('7'),
  authCodeTtlSeconds: z.string().transform(Number).pipe(z.number().int().positive()).default('300'),
  allowedOrigins: z.string().transform(val => val.split(',')),
  apiServerSecret: z.string().min(20),
  sessionSecret: z.string().min(20),
  identityProvider: z.enum(['custom', 'azure-ad', 'veracity']).default('custom'),
});

export const config = configSchema.parse({
  port: process.env.PORT,
  nodeEnv: process.env.NODE_ENV,
  databaseUrl: process.env.DATABASE_URL,
  jwtPrivateKeyPath: process.env.JWT_PRIVATE_KEY_PATH,
  jwtPublicKeyPath: process.env.JWT_PUBLIC_KEY_PATH,
  accessTokenTtlSeconds: process.env.ACCESS_TOKEN_TTL_SECONDS,
  refreshTokenTtlDays: process.env.REFRESH_TOKEN_TTL_DAYS,
  authCodeTtlSeconds: process.env.AUTH_CODE_TTL_SECONDS,
  allowedOrigins: process.env.ALLOWED_ORIGINS,
  apiServerSecret: process.env.API_SERVER_SECRET,
  sessionSecret: process.env.SESSION_SECRET,
  identityProvider: process.env.IDENTITY_PROVIDER,
});

export type Config = z.infer<typeof configSchema>;

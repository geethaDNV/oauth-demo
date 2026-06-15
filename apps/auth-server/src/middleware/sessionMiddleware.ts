import type { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { config } from '../config/index.js';
import { pgPool } from '../utils/db.js';

const PgSession = connectPgSimple(session);

// Extend express-session types
declare module 'express-session' {
  interface SessionData {
    oauthParams?: {
      clientId: string;
      redirectUri: string;
      codeChallenge: string;
      state: string;
    };
  }
}

export const sessionMiddleware = session({
  store: new PgSession({
    pool: pgPool,
    tableName: 'session',
    createTableIfMissing: true,
  }),
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: config.nodeEnv === 'production',
    httpOnly: true,
    maxAge: 10 * 60 * 1000, // 10 minutes
    sameSite: 'lax',
  },
  name: 'oauth_session',
});

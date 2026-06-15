import { Request, Response, NextFunction } from 'express';
import { jwtVerify, errors as joseErrors } from 'jose';
import type { JwtPayload } from '@oauth-demo/shared-types';
import { publicKeyCache } from '../utils/publicKeyCache.js';
import { revocationCache } from '../utils/revocationCache.js';
import { logger } from '../utils/logger.js';
import { createError } from './errorHandler.js';
import { config } from '../config/index.js';

/**
 * Extended Express Request with user data
 */
export interface AuthenticatedRequest extends Request {
  user?: {
    sub: string;
    username: string;
    email: string;
    jti: string;
  };
}

/**
 * Call the auth server's introspect endpoint
 */
async function introspectToken(token: string): Promise<{
  active: boolean;
  sub?: string;
  username?: string;
  email?: string;
  jti?: string;
  exp?: number;
}> {
  try {
    const response = await fetch(config.authServerIntrospectUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiServerSecret}`,
      },
      body: JSON.stringify({ token }),
    });

    if (!response.ok) {
      logger.error({ status: response.status }, 'Introspect endpoint returned error');
      return { active: false };
    }

    const data = await response.json() as unknown;
    return data as { active: boolean; sub?: string; username?: string; email?: string; jti?: string; exp?: number };
  } catch (error) {
    logger.error({ error }, 'Failed to call introspect endpoint');
    return { active: false };
  }
}

/**
 * Verify JWT token locally using cached public key
 */
async function verifyTokenLocally(token: string): Promise<JwtPayload | null> {
  try {
    const publicKey = await publicKeyCache.getPublicKey();
    const { payload } = await jwtVerify(token, publicKey, {
      algorithms: ['RS256'],
    });

    // Validate that payload has required fields
    if (
      typeof payload.sub === 'string' &&
      typeof payload.jti === 'string' &&
      'username' in payload &&
      'email' in payload
    ) {
      return payload as unknown as JwtPayload;
    }
    
    return null;
  } catch (error) {
    if (error instanceof joseErrors.JWTExpired) {
      logger.debug('Token expired (local verification)');
      throw error; // Re-throw to distinguish from other errors
    }
    
    if (error instanceof joseErrors.JWTClaimValidationFailed) {
      logger.warn({ error }, 'JWT claim validation failed');
    } else if (error instanceof joseErrors.JWSSignatureVerificationFailed) {
      logger.warn('JWT signature verification failed');
    } else {
      logger.debug({ error }, 'Local token verification failed');
    }
    
    return null;
  }
}

/**
 * Token validation middleware with hybrid verification strategy
 * 
 * Strategy:
 * 1. Read access_token from cookie
 * 2. Try local JWT verification using cached public key
 * 3. If local verification succeeds AND jti not in revocation cache → allow
 * 4. If local verification fails with TokenExpiredError → call introspect endpoint
 * 5. If introspect returns { active: true } → allow
 * 6. Otherwise → 401
 */
export async function validateToken(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const accessToken = req.cookies.access_token;

  if (!accessToken) {
    logger.debug({ url: req.url, cookies: Object.keys(req.cookies) }, 'No access token in request');
    throw createError.unauthorized('No access token provided');
  }

  // Step 1: Try local verification
  try {
    const payload = await verifyTokenLocally(accessToken);

    if (payload) {
      // Check if token is revoked
      if (revocationCache.isRevoked(payload.jti)) {
        logger.debug({ jti: payload.jti }, 'Token found in revocation cache');
        throw createError.unauthorized('Token has been revoked');
      }

      // Attach user to request
      req.user = {
        sub: payload.sub,
        username: payload.username,
        email: payload.email,
        jti: payload.jti,
      };

      logger.debug({ userId: payload.sub, jti: payload.jti }, 'Token validated locally');
      next();
      return;
    }
  } catch (error) {
    // If token is expired, fall through to introspect
    if (error instanceof joseErrors.JWTExpired) {
      logger.debug('Token expired, falling back to introspect');
    } else {
      // For other errors (including revoked tokens), return immediately
      throw error;
    }
  }

  // Step 2: Local verification failed, try introspect endpoint
  logger.debug('Local verification failed, calling introspect endpoint');
  
  const introspectResult = await introspectToken(accessToken);

  if (introspectResult.active && introspectResult.sub && introspectResult.jti) {
    // Attach user to request
    req.user = {
      sub: introspectResult.sub,
      username: introspectResult.username!,
      email: introspectResult.email!,
      jti: introspectResult.jti,
    };

    logger.debug({ userId: introspectResult.sub }, 'Token validated via introspect');
    next();
    return;
  }

  // Token is invalid
  logger.debug('Token validation failed (introspect returned inactive)');
  throw createError.unauthorized('Invalid or expired token');
}

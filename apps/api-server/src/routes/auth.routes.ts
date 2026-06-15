import { Router, Response, Request } from 'express';
import { validateToken, AuthenticatedRequest } from '../middleware/validateToken.js';
import { revocationCache } from '../utils/revocationCache.js';
import { logger } from '../utils/logger.js';
import { createError } from '../middleware/errorHandler.js';
import { config } from '../config/index.js';
import { decodeJwt } from 'jose';

const router = Router();

/**
 * Helper function to extract Set-Cookie headers from fetch response
 * Handles different Node.js fetch implementations
 */
function extractSetCookieHeaders(response: globalThis.Response): string[] {
  // Try modern getSetCookie() method first
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers.getSetCookie();
  }
  
  // Fallback: iterate through all headers
  const setCookieHeaders: string[] = [];
  response.headers.forEach((value: string, key: string) => {
    if (key.toLowerCase() === 'set-cookie') {
      setCookieHeaders.push(value);
    }
  });
  
  return setCookieHeaders;
}

/**
 * POST /auth/token
 * 
 * Proxy endpoint for token exchange with auth server
 * This ensures cookies are set on the api-server domain
 */
router.post('/token', async (req: Request, res: Response) => {
  try {
    // Forward request to auth server's token endpoint
    const response = await fetch(`${config.authServerIntrospectUrl.replace('/introspect', '/token')}`, {
      method: 'POST',
      headers: {
        'Content-Type': req.headers['content-type'] || 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(req.body as Record<string, string>).toString(),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      logger.warn({ status: response.status, error: errorData }, 'Token exchange failed at auth server');
      
      res.status(response.status).json(errorData);
      return;
    }

    const data = await response.json() as { success?: boolean; expiresIn?: number };

    // Extract cookies from auth server response and set them on this domain
    const setCookieHeaders = extractSetCookieHeaders(response);
    
    logger.debug({ setCookieHeaders, count: setCookieHeaders.length }, 'Received Set-Cookie headers from auth server');
    
    if (setCookieHeaders.length === 0) {
      logger.warn('No Set-Cookie headers received from auth server - cookies may not be set!');
    }
    
    for (const cookieHeader of setCookieHeaders) {
      // Fix the path for refresh_token cookie to work with api-server routes
      const modifiedCookie = cookieHeader.replace(/Path=\/token/gi, 'Path=/auth');
      logger.debug({ original: cookieHeader, modified: modifiedCookie }, 'Setting cookie');
      res.append('Set-Cookie', modifiedCookie);
    }

    logger.info({ cookieCount: setCookieHeaders.length }, 'Token exchange successful, cookies set');
    
    res.json(data);
  } catch (error) {
    logger.error({ error }, 'Error during token exchange proxy');
    throw createError.internal('Token exchange failed');
  }
});

/**
 * POST /auth/refresh
 * 
 * Refresh access token by forwarding the refresh_token cookie to auth server
 * The auth server will rotate the refresh token and issue a new access token
 */
router.post('/refresh', async (req, res: Response) => {
  const refreshToken = req.cookies.refresh_token;

  logger.debug({ 
    cookies: Object.keys(req.cookies), 
    hasRefreshToken: !!refreshToken,
    refreshTokenLength: refreshToken?.length 
  }, 'Refresh token request received');

  if (!refreshToken) {
    logger.warn('No refresh token cookie found in request');
    throw createError.unauthorized('No refresh token provided');
  }

  try {
    // Forward request to auth server's token endpoint
    const response = await fetch(`${config.authServerIntrospectUrl.replace('/introspect', '/token')}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': `refresh_token=${refreshToken}`,
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: 'angular-ui', // This should match the client registered in auth server
      }),
    });

    if (!response.ok) {
      logger.warn({ status: response.status }, 'Token refresh failed at auth server');
      
      // Clear cookies on this domain too
      res.clearCookie('access_token', { 
        httpOnly: true, 
        sameSite: 'lax',
        path: '/',
      });
      res.clearCookie('refresh_token', { 
        httpOnly: true, 
        sameSite: 'lax',
        path: '/auth',
      });
      
      throw createError.unauthorized('Failed to refresh token');
    }

    const data = await response.json() as { success?: boolean; expiresIn?: number };

    // Extract cookies from auth server response and set them on this domain
    const setCookieHeaders = extractSetCookieHeaders(response);
    
    logger.debug({ setCookieHeaders, count: setCookieHeaders.length }, 'Received Set-Cookie headers from auth server (refresh)');
    
    if (setCookieHeaders.length === 0) {
      logger.warn('No Set-Cookie headers received from auth server during refresh - cookies may not be set!');
    }
    
    for (const cookieHeader of setCookieHeaders) {
      // Fix the path for refresh_token cookie to work with api-server routes
      const modifiedCookie = cookieHeader.replace(/Path=\/token/gi, 'Path=/auth');
      logger.debug({ original: cookieHeader, modified: modifiedCookie }, 'Setting cookie (refresh)');
      res.append('Set-Cookie', modifiedCookie);
    }

    logger.info({ cookieCount: setCookieHeaders.length }, 'Token refreshed successfully');
    
    res.json({ 
      success: true, 
      expiresIn: data.expiresIn || 900 
    });
  } catch (error) {
    if (error instanceof Error && 'statusCode' in error) {
      throw error; // Re-throw AppErrors
    }
    
    logger.error({ error }, 'Error during token refresh');
    throw createError.internal('Token refresh failed');
  }
});

/**
 * POST /auth/logout
 * 
 * Logout user by:
 * 1. Adding access token's jti to local revocation cache
 * 2. Forwarding request to auth server's revoke endpoint
 * 3. Clearing cookies on this domain
 */
router.post('/logout', async (req, res: Response) => {
  const accessToken = req.cookies.access_token;
  const refreshToken = req.cookies.refresh_token;

  // Extract jti from access token and add to revocation cache
  if (accessToken) {
    try {
      // Decode without verifying (token may be expired)
      const payload = decodeJwt(accessToken);
      
      if (payload && typeof payload === 'object' && 'jti' in payload && 'exp' in payload) {
        const jti = payload.jti as string;
        const exp = payload.exp as number;
        
        // Add to local revocation cache (exp is in seconds, convert to ms)
        revocationCache.add(jti, exp * 1000);
        logger.debug({ jti }, 'Added JTI to local revocation cache');
      }
    } catch (error) {
      logger.warn({ error }, 'Failed to decode access token during logout');
    }
  }

  // Forward revoke request to auth server
  try {
    const cookieHeader = [];
    if (accessToken) cookieHeader.push(`access_token=${accessToken}`);
    if (refreshToken) cookieHeader.push(`refresh_token=${refreshToken}`);

    if (cookieHeader.length > 0) {
      await fetch(config.authServerRevokeUrl, {
        method: 'POST',
        headers: {
          'Cookie': cookieHeader.join('; '),
        },
      });
      
      logger.info('Token revoked at auth server');
    }
  } catch (error) {
    logger.error({ error }, 'Failed to call auth server revoke endpoint');
    // Continue with local logout even if auth server call fails
  }

  // Clear cookies on this domain
  res.clearCookie('access_token', { 
    httpOnly: true, 
    sameSite: 'lax',
    path: '/',
  });
  res.clearCookie('refresh_token', { 
    httpOnly: true, 
    sameSite: 'lax',
    path: '/auth',
  });

  logger.info('User logged out successfully');
  
  res.json({ success: true });
});

/**
 * GET /auth/me
 * 
 * Get current user information
 * Protected route - requires valid access token
 */
router.get('/me', validateToken, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    throw createError.unauthorized('User not authenticated');
  }

  res.json({ 
    user: {
      id: req.user.sub,
      username: req.user.username,
      email: req.user.email,
    }
  });
});

export { router as authRouter };

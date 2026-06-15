import type { Request, Response } from 'express';
import { prisma } from '../utils/db.js';
import { verifyJwt, isTokenExpiredError } from '../utils/jwt.js';
import { introspectSchema } from '../validators/oauth.validator.js';
import { HttpError } from '../middleware/errorHandler.js';
import { config } from '../config/index.js';
import type { IntrospectResponse } from '@oauth-demo/shared-types';

export async function introspectHandler(req: Request, res: Response): Promise<void> {
  // Verify API server secret
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new HttpError(401, 'Missing or invalid authorization header', 'unauthorized');
  }

  const providedSecret = authHeader.substring(7);
  if (providedSecret !== config.apiServerSecret) {
    throw new HttpError(401, 'Invalid API server secret', 'unauthorized');
  }

  // Validate request body
  const body = introspectSchema.parse(req.body);

  try {
    // Verify JWT signature and expiration
    const payload = await verifyJwt(body.token);

    // Check if JTI is revoked
    const revokedJti = await prisma.revokedJti.findUnique({
      where: { jti: payload.jti },
    });

    if (revokedJti) {
      // Token is revoked
      const response: IntrospectResponse = { active: false };
      res.status(200).json(response);
      return;
    }

    // Token is valid
    const response: IntrospectResponse = {
      active: true,
      sub: payload.sub,
      username: payload.username,
      email: payload.email,
      exp: payload.exp,
      jti: payload.jti,
    };

    res.status(200).json(response);
  } catch (error) {
    // Token is invalid (signature failed, expired, malformed, etc.)
    const response: IntrospectResponse = { active: false };
    res.status(200).json(response);
  }
}

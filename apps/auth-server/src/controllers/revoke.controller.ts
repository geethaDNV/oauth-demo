import type { Request, Response } from 'express';
import { prisma } from '../utils/db.js';
import argon2 from 'argon2';
import { config } from '../config/index.js';

export async function revokeHandler(req: Request, res: Response): Promise<void> {
  const accessToken = req.cookies.access_token;
  const refreshToken = req.cookies.refresh_token;

  // Revoke access token (add JTI to revoked list)
  if (accessToken) {
    try {
      // Decode without verification (token may be expired)
      const parts = accessToken.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
        
        if (payload.jti && payload.exp) {
          // Add JTI to revoked list with expiration
          await prisma.revokedJti.create({
            data: {
              jti: payload.jti,
              expiresAt: new Date(payload.exp * 1000),
            },
          });
        }
      }
    } catch (error) {
      // Ignore errors in decoding - token may be malformed
    }
  }

  // Revoke refresh token
  if (refreshToken) {
    // Find and revoke all matching refresh tokens
    const storedTokens = await prisma.refreshToken.findMany({
      where: {
        revoked: false,
        expiresAt: { gte: new Date() },
      },
    });

    for (const token of storedTokens) {
      try {
        const isMatch = await argon2.verify(token.tokenHash, refreshToken);
        if (isMatch) {
          await prisma.refreshToken.update({
            where: { id: token.id },
            data: { revoked: true },
          });
          break;
        }
      } catch (error) {
        // Continue checking other tokens
      }
    }
  }

  // Clear cookies
  const isProduction = config.nodeEnv === 'production';
  const domain = isProduction ? '.dnv.com' : undefined;

  res.clearCookie('access_token', { domain, path: '/' });
  res.clearCookie('refresh_token', { domain, path: '/token' });

  res.status(200).json({ success: true });
}

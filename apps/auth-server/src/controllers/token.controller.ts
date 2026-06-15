import type { Request, Response } from 'express';
import argon2 from 'argon2';
import { prisma } from '../utils/db.js';
import { tokenAuthCodeSchema, tokenRefreshSchema } from '../validators/oauth.validator.js';
import { HttpError } from '../middleware/errorHandler.js';
import { verifyPkceChallenge, generateRandomString } from '../utils/crypto.js';
import { signJwt } from '../utils/jwt.js';
import { config } from '../config/index.js';
import { randomUUID } from 'crypto';

export async function tokenHandler(req: Request, res: Response): Promise<void> {
  const grantType = req.body.grant_type;

  if (grantType === 'authorization_code') {
    await handleAuthorizationCode(req, res);
  } else if (grantType === 'refresh_token') {
    await handleRefreshToken(req, res);
  } else {
    throw new HttpError(400, 'Unsupported grant_type', 'unsupported_grant_type');
  }
}

async function handleAuthorizationCode(req: Request, res: Response): Promise<void> {
  // Validate request body
  const body = tokenAuthCodeSchema.parse(req.body);

  // Look up authorization code
  const authCode = await prisma.authCode.findUnique({
    where: { code: body.code },
    include: { user: true },
  });

  if (!authCode) {
    throw new HttpError(400, 'Invalid or expired authorization code', 'invalid_grant');
  }

  // Check if already used
  if (authCode.used) {
    throw new HttpError(400, 'Authorization code already used', 'invalid_grant');
  }

  // Check expiration
  if (authCode.expiresAt < new Date()) {
    throw new HttpError(400, 'Authorization code expired', 'invalid_grant');
  }

  // Verify client_id and redirect_uri match
  if (authCode.clientId !== body.client_id) {
    throw new HttpError(400, 'client_id mismatch', 'invalid_grant');
  }

  if (authCode.redirectUri !== body.redirect_uri) {
    throw new HttpError(400, 'redirect_uri mismatch', 'invalid_grant');
  }

  // PKCE verification
  if (!verifyPkceChallenge(body.code_verifier, authCode.codeChallenge)) {
    throw new HttpError(400, 'Invalid code_verifier', 'invalid_grant');
  }

  // Mark authorization code as used IMMEDIATELY
  await prisma.authCode.update({
    where: { id: authCode.id },
    data: { used: true },
  });

  // Generate tokens
  const { accessToken, refreshToken } = await generateTokenPair(
    authCode.userId,
    authCode.clientId,
    authCode.user
  );

  // Set cookies
  setCookies(res, accessToken, refreshToken);

  // Return success
  res.status(200).json({
    success: true,
    expiresIn: config.accessTokenTtlSeconds,
  });
}

async function handleRefreshToken(req: Request, res: Response): Promise<void> {
  // Validate request body
  const body = tokenRefreshSchema.parse(req.body);

  // Read refresh token from cookie
  const refreshTokenCookie = req.cookies.refresh_token;
  if (!refreshTokenCookie) {
    clearCookies(res);
    throw new HttpError(401, 'No refresh token provided', 'invalid_grant');
  }

  // Look up all non-revoked refresh tokens for this client
  const storedTokens = await prisma.refreshToken.findMany({
    where: {
      clientId: body.client_id,
      revoked: false,
      expiresAt: { gte: new Date() },
    },
    include: { user: true },
  });

  // Find matching token by verifying hash
  let matchedToken = null;
  for (const token of storedTokens) {
    try {
      const isMatch = await argon2.verify(token.tokenHash, refreshTokenCookie);
      if (isMatch) {
        matchedToken = token;
        break;
      }
    } catch (error) {
      // Continue checking other tokens
    }
  }

  if (!matchedToken) {
    clearCookies(res);
    throw new HttpError(401, 'Invalid or expired refresh token', 'invalid_grant');
  }

  // Check if token was already revoked (replay attack detection)
  const currentTokenState = await prisma.refreshToken.findUnique({
    where: { id: matchedToken.id },
  });

  if (!currentTokenState || currentTokenState.revoked) {
    // Revoke ALL refresh tokens for this user (token family)
    await prisma.refreshToken.updateMany({
      where: { userId: matchedToken.userId },
      data: { revoked: true },
    });
    
    clearCookies(res);
    throw new HttpError(401, 'Refresh token replay detected - all tokens revoked', 'invalid_grant');
  }

  // Token rotation: Generate new token pair FIRST
  // (Must create the new refresh token before we can reference it with replacedById FK)
  const newRefreshTokenId = randomUUID();
  const { accessToken, refreshToken } = await generateTokenPair(
    matchedToken.userId,
    matchedToken.clientId,
    matchedToken.user,
    newRefreshTokenId
  );

  // Now mark old token as revoked and link to new token
  await prisma.refreshToken.update({
    where: { id: matchedToken.id },
    data: { 
      revoked: true,
      replacedById: newRefreshTokenId,
    },
  });

  // Set new cookies
  setCookies(res, accessToken, refreshToken);

  // Return success
  res.status(200).json({
    success: true,
    expiresIn: config.accessTokenTtlSeconds,
  });
}

async function generateTokenPair(
  userId: string,
  clientId: string,
  user: { username: string; email: string },
  refreshTokenId?: string
): Promise<{ accessToken: string; refreshToken: string }> {
  // Generate JWT access token
  const jti = randomUUID();
  const accessToken = await signJwt({
    sub: userId,
    username: user.username,
    email: user.email,
    jti,
  });

  // Generate refresh token
  const refreshToken = generateRandomString(64);
  const refreshTokenHash = await argon2.hash(refreshToken);
  const refreshTokenExpiry = new Date(
    Date.now() + config.refreshTokenTtlDays * 24 * 60 * 60 * 1000
  );

  // Store refresh token in database
  await prisma.refreshToken.create({
    data: {
      id: refreshTokenId || randomUUID(),
      tokenHash: refreshTokenHash,
      userId,
      clientId,
      expiresAt: refreshTokenExpiry,
      revoked: false,
    },
  });

  return { accessToken, refreshToken };
}

function setCookies(res: Response, accessToken: string, refreshToken: string): void {
  const isProduction = config.nodeEnv === 'production';
  const domain = isProduction ? '.dnv.com' : undefined;

  // Access token cookie
  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    domain,
    maxAge: config.accessTokenTtlSeconds * 1000,
    path: '/',
  });

  // Refresh token cookie (restricted to /token path)
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    domain,
    maxAge: config.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
    path: '/token',
  });
}

function clearCookies(res: Response): void {
  const isProduction = config.nodeEnv === 'production';
  const domain = isProduction ? '.dnv.com' : undefined;

  res.clearCookie('access_token', { domain, path: '/' });
  res.clearCookie('refresh_token', { domain, path: '/token' });
}

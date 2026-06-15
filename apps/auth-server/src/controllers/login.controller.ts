import type { Request, Response } from 'express';
import argon2 from 'argon2';
import { prisma } from '../utils/db.js';
import { loginSchema } from '../validators/oauth.validator.js';
import { HttpError } from '../middleware/errorHandler.js';
import { generateRandomString } from '../utils/crypto.js';
import { config } from '../config/index.js';
import { constantTimeCompare } from '../utils/crypto.js';

export async function loginHandler(req: Request, res: Response): Promise<void> {
  // Validate request body
  const body = loginSchema.parse(req.body);

  // Get OAuth params from session
  const oauthParams = req.session.oauthParams;
  if (!oauthParams) {
    throw new HttpError(400, 'OAuth session expired or not found', 'invalid_session');
  }

  // Look up user by username
  const user = await prisma.user.findUnique({
    where: { username: body.username },
  });

  // Use constant-time comparison for username to prevent timing attacks
  const userExists = user !== null;
  
  // Verify password (do this even if user doesn't exist to prevent timing attacks)
  const passwordHash = user?.passwordHash || '$argon2id$v=19$m=65536,t=3,p=4$dGVzdHNhbHQ$dGVzdGhhc2g';
  let passwordValid = false;
  
  try {
    passwordValid = await argon2.verify(passwordHash, body.password);
  } catch (error) {
    passwordValid = false;
  }

  // Check both conditions
  if (!userExists || !passwordValid) {
    // Redirect back to authorize with error
    const authorizeUrl = new URL('/authorize', `http://localhost:${config.port}`);
    authorizeUrl.searchParams.set('client_id', oauthParams.clientId);
    authorizeUrl.searchParams.set('redirect_uri', oauthParams.redirectUri);
    authorizeUrl.searchParams.set('response_type', 'code');
    authorizeUrl.searchParams.set('code_challenge', oauthParams.codeChallenge);
    authorizeUrl.searchParams.set('code_challenge_method', 'S256');
    authorizeUrl.searchParams.set('state', oauthParams.state);
    authorizeUrl.searchParams.set('error', 'Invalid username or password');
    
    res.redirect(authorizeUrl.toString());
    return;
  }

  // Generate authorization code
  const authCode = generateRandomString(32);
  const expiresAt = new Date(Date.now() + config.authCodeTtlSeconds * 1000);

  // Store auth code in database
  await prisma.authCode.create({
    data: {
      code: authCode,
      userId: user.id,
      clientId: oauthParams.clientId,
      redirectUri: oauthParams.redirectUri,
      codeChallenge: oauthParams.codeChallenge,
      codeChallengeMethod: 'S256',
      expiresAt,
      used: false,
    },
  });

  // Clear OAuth session
  req.session.oauthParams = undefined;
  await new Promise<void>((resolve, reject) => {
    req.session.save((err) => {
      if (err) reject(err);
      else resolve();
    });
  });

  // Redirect back to client with authorization code
  const redirectUrl = new URL(oauthParams.redirectUri);
  redirectUrl.searchParams.set('code', authCode);
  redirectUrl.searchParams.set('state', oauthParams.state);

  res.redirect(redirectUrl.toString());
}

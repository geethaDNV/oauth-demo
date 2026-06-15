import { readFile } from 'fs/promises';
import { SignJWT, jwtVerify, importSPKI, importPKCS8 } from 'jose';
import { config } from '../config/index.js';
import type { JwtPayload } from '@oauth-demo/shared-types';

let privateKey: CryptoKey;
let publicKey: CryptoKey;
let publicKeyPem: string;

export async function initializeKeys(): Promise<void> {
  const privatePem = await readFile(config.jwtPrivateKeyPath, 'utf-8');
  const publicPem = await readFile(config.jwtPublicKeyPath, 'utf-8');
  
  privateKey = await importPKCS8(privatePem, 'RS256');
  publicKey = await importSPKI(publicPem, 'RS256');
  publicKeyPem = publicPem;
}

export function getPublicKeyPem(): string {
  return publicKeyPem;
}

export async function signJwt(payload: Omit<JwtPayload, 'iat' | 'exp'>): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuedAt(now)
    .setExpirationTime(now + config.accessTokenTtlSeconds)
    .sign(privateKey);
}

export async function verifyJwt(token: string): Promise<JwtPayload> {
  const { payload } = await jwtVerify(token, publicKey, {
    algorithms: ['RS256'],
  });
  
  return payload as JwtPayload;
}

export interface TokenExpiredError extends Error {
  code: 'ERR_JWT_EXPIRED';
}

export function isTokenExpiredError(error: unknown): error is TokenExpiredError {
  return error instanceof Error && 'code' in error && error.code === 'ERR_JWT_EXPIRED';
}

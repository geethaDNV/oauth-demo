import { createHash, randomBytes } from 'crypto';

/**
 * Generate a cryptographically secure random string
 */
export function generateRandomString(length: number = 32): string {
  return randomBytes(length).toString('hex');
}

/**
 * Generate base64url-encoded random bytes
 */
export function generateBase64UrlRandom(byteLength: number = 32): string {
  return base64UrlEncode(randomBytes(byteLength));
}

/**
 * Base64URL encode (without padding)
 */
export function base64UrlEncode(buffer: Buffer): string {
  return buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Base64URL decode
 */
export function base64UrlDecode(str: string): Buffer {
  // Add padding if needed
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (base64.length % 4)) % 4;
  base64 += '='.repeat(padding);
  
  return Buffer.from(base64, 'base64');
}

/**
 * Generate SHA-256 hash and base64url encode
 */
export function sha256Base64Url(input: string): string {
  const hash = createHash('sha256').update(input).digest();
  return base64UrlEncode(hash);
}

/**
 * Verify PKCE code challenge
 */
export function verifyPkceChallenge(codeVerifier: string, codeChallenge: string): boolean {
  const computed = sha256Base64Url(codeVerifier);
  return computed === codeChallenge;
}

/**
 * Constant-time string comparison to prevent timing attacks
 */
export function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  
  return result === 0;
}

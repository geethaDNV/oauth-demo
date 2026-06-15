/**
 * Shared TypeScript types for OAuth 2.0 PKCE Full Stack System
 * 
 * These types are used across auth-server, api-server, and frontend
 */

// ============================================================================
// User Types
// ============================================================================

/**
 * User entity
 */
export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: Date;
}

/**
 * User without sensitive data (safe for frontend)
 */
export type UserPublic = Omit<User, 'createdAt'> & {
  createdAt?: string; // ISO string for JSON serialization
};

// ============================================================================
// JWT Types
// ============================================================================

/**
 * JWT Access Token Payload
 * Encodes user identity and token metadata
 */
export interface JwtPayload {
  sub: string;           // user id
  username: string;
  email: string;
  iat: number;          // issued at (Unix timestamp)
  exp: number;          // expires at (Unix timestamp)
  jti: string;          // unique token id for revocation
}

// ============================================================================
// OAuth Client Types
// ============================================================================

/**
 * OAuth Client (registered application)
 */
export interface OAuthClient {
  clientId: string;
  clientName: string;
  allowedRedirectUris: string[];
}

// ============================================================================
// Authorization Code Types
// ============================================================================

/**
 * Authorization code record (PKCE)
 */
export interface AuthCode {
  code: string;
  userId: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;           // SHA-256 hash of code_verifier
  codeChallengeMethod: 'S256';
  expiresAt: Date;
  used: boolean;
}

// ============================================================================
// Refresh Token Types
// ============================================================================

/**
 * Refresh token record
 */
export interface RefreshToken {
  id: string;
  token: string;                   // hashed in DB, raw value only in cookie
  userId: string;
  clientId: string;
  expiresAt: Date;
  revoked: boolean;
  replacedByToken?: string;        // for token rotation chain
}

// ============================================================================
// Token Response Types
// ============================================================================

/**
 * Token introspection response (OAuth 2.0 RFC 7662)
 */
export interface IntrospectResponse {
  active: boolean;
  sub?: string;
  username?: string;
  email?: string;
  exp?: number;
  jti?: string;
}

/**
 * Token endpoint response
 */
export interface TokenResponse {
  success: true;
  expiresIn: number;               // seconds until access token expires
}

/**
 * Token error response
 */
export interface TokenErrorResponse {
  error: string;
  error_description?: string;
}

// ============================================================================
// Session Types
// ============================================================================

/**
 * OAuth authorization session (stored server-side during login flow)
 */
export interface OAuthSession {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
  state: string;
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Standard error response
 */
export interface ErrorResponse {
  error: string;
  message: string;
  statusCode?: number;
}

/**
 * Success response wrapper
 */
export interface SuccessResponse<T = unknown> {
  success: true;
  data?: T;
  message?: string;
}

/**
 * User info response (from /auth/me endpoint)
 */
export interface UserInfoResponse {
  user: UserPublic;
}

// ============================================================================
// Auth Request/Response Types
// ============================================================================

/**
 * Login request body
 */
export interface LoginRequest {
  username: string;
  password: string;
}

/**
 * Token request body (authorization_code grant)
 */
export interface TokenRequestAuthCode {
  grant_type: 'authorization_code';
  code: string;
  code_verifier: string;
  client_id: string;
  redirect_uri: string;
}

/**
 * Token request body (refresh_token grant)
 */
export interface TokenRequestRefresh {
  grant_type: 'refresh_token';
  client_id: string;
}

/**
 * Combined token request
 */
export type TokenRequest = TokenRequestAuthCode | TokenRequestRefresh;

/**
 * Introspect request body
 */
export interface IntrospectRequest {
  token: string;
}

// ============================================================================
// Frontend-Specific Types
// ============================================================================

/**
 * PKCE parameters stored in sessionStorage
 */
export interface PKCEParams {
  codeVerifier: string;
  state: string;
  returnUrl?: string;
}

/**
 * Auth state (for frontend store)
 */
export interface AuthState {
  user: UserPublic | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  tokenExpiresAt: number | null;   // Unix timestamp in milliseconds
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Type guard for TokenRequestAuthCode
 */
export function isAuthCodeGrant(req: TokenRequest): req is TokenRequestAuthCode {
  return req.grant_type === 'authorization_code';
}

/**
 * Type guard for TokenRequestRefresh
 */
export function isRefreshTokenGrant(req: TokenRequest): req is TokenRequestRefresh {
  return req.grant_type === 'refresh_token';
}

/**
 * Type guard for error response
 */
export function isErrorResponse(res: unknown): res is ErrorResponse {
  return (
    typeof res === 'object' &&
    res !== null &&
    'error' in res &&
    typeof (res as ErrorResponse).error === 'string'
  );
}

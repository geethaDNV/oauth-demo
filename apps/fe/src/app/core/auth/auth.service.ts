import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/**
 * PKCE Parameters Interface
 */
interface PkceParams {
  codeVerifier: string;
  codeChallenge: string;
  state: string;
}

/**
 * Session Response Interface
 */
interface SessionResponse {
  user: {
    id: string;
    username: string;
    email: string;
  };
}

/**
 * Token Response Interface
 */
interface TokenResponse {
  success: boolean;
  expiresIn: number;
}

/**
 * Auth Service
 * 
 * Handles HTTP calls for authentication operations:
 * - PKCE parameter generation
 * - OAuth redirect
 * - Session checking
 * - Token refresh
 * - Logout
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly PKCE_STORAGE_KEY = 'oauth_pkce_params';
  private readonly RETURN_URL_KEY = 'returnUrl';

  /**
   * Generate PKCE code verifier and challenge
   */
  private async generatePkceParams(): Promise<PkceParams> {
    // Generate code verifier: 32 random bytes -> base64url
    const verifierArray = new Uint8Array(32);
    crypto.getRandomValues(verifierArray);
    const codeVerifier = this.base64UrlEncode(verifierArray);

    // Generate code challenge: SHA-256(verifier) -> base64url
    const encoder = new TextEncoder();
    const data = encoder.encode(codeVerifier);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const codeChallenge = this.base64UrlEncode(new Uint8Array(hashBuffer));

    // Generate state: 16 random bytes -> hex
    const stateArray = new Uint8Array(16);
    crypto.getRandomValues(stateArray);
    const state = Array.from(stateArray)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    return { codeVerifier, codeChallenge, state };
  }

  /**
   * Base64 URL encode (RFC 4648)
   */
  private base64UrlEncode(array: Uint8Array): string {
    const base64 = btoa(String.fromCharCode(...array));
    return base64
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  /**
   * Store PKCE parameters in sessionStorage
   */
  private storePkceParams(params: PkceParams): void {
    sessionStorage.setItem(this.PKCE_STORAGE_KEY, JSON.stringify(params));
  }

  /**
   * Retrieve and clear PKCE parameters from sessionStorage
   */
  getPkceParams(): PkceParams | null {
    const stored = sessionStorage.getItem(this.PKCE_STORAGE_KEY);
    if (!stored) {
      return null;
    }
    sessionStorage.removeItem(this.PKCE_STORAGE_KEY);
    return JSON.parse(stored) as PkceParams;
  }

  /**
   * Store the URL to return to after authentication
   */
  storeReturnUrl(url: string): void {
    sessionStorage.setItem(this.RETURN_URL_KEY, url);
  }

  /**
   * Get and clear the return URL
   */
  getReturnUrl(): string {
    const url = sessionStorage.getItem(this.RETURN_URL_KEY) || '/dashboard';
    sessionStorage.removeItem(this.RETURN_URL_KEY);
    return url;
  }

  /**
   * Initiate OAuth login flow
   * Generates PKCE params and redirects to auth server
   */
  async initiateLogin(): Promise<void> {
    const pkceParams = await this.generatePkceParams();
    this.storePkceParams(pkceParams);

    const redirectUri = `${window.location.origin}/auth/callback`;
    const authUrl = new URL(`${environment.authServerUrl}/authorize`);
    authUrl.searchParams.set('client_id', 'angular-ui');
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('code_challenge', pkceParams.codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('state', pkceParams.state);

    window.location.href = authUrl.toString();
  }

  /**
   * Handle OAuth callback
   * Validates state and exchanges code for token
   */
  handleCallback(code: string, state: string): Observable<TokenResponse> {
    const pkceParams = this.getPkceParams();
    
    if (!pkceParams) {
      throw new Error('PKCE parameters not found in session');
    }

    if (pkceParams.state !== state) {
      throw new Error('State parameter mismatch - possible CSRF attack');
    }

    const redirectUri = `${window.location.origin}/auth/callback`;
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      code_verifier: pkceParams.codeVerifier,
      client_id: 'angular-ui',
      redirect_uri: redirectUri,
    });

    // Call api-server's proxy endpoint instead of auth-server directly
    // This ensures cookies are set on the api-server domain
    return this.http.post<TokenResponse>(
      `${environment.apiUrl}/auth/token`,
      body.toString(),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        withCredentials: true,
      }
    );
  }

  /**
   * Check current session
   */
  checkSession(): Observable<SessionResponse> {
    return this.http.get<SessionResponse>(`${environment.apiUrl}/auth/me`, {
      withCredentials: true,
    });
  }

  /**
   * Refresh access token
   */
  refreshToken(): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(
      `${environment.apiUrl}/auth/refresh`,
      {},
      { withCredentials: true }
    );
  }

  /**
   * Logout
   */
  logout(): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(
      `${environment.apiUrl}/auth/logout`,
      {},
      { withCredentials: true }
    );
  }
}

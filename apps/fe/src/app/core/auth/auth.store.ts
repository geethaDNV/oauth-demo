import {
  signalStore,
  withState,
  withMethods,
  patchState,
} from '@ngrx/signals';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap, tap, catchError, of } from 'rxjs';

/**
 * Auth State Interface
 */
export interface AuthState {
  user: { id: string; username: string; email: string } | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  tokenExpiresAt: number | null; // Unix timestamp in milliseconds
}

/**
 * Initial auth state
 */
const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  tokenExpiresAt: null,
};

/**
 * Auth Signal Store
 * 
 * Manages authentication state using NgRx Signals.
 * Handles login flow initiation, session checking, token refresh, and logout.
 */
export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store, authService = inject(AuthService)) => ({
    /**
     * Check current session by calling /auth/me
     * Sets user and isAuthenticated if valid session exists
     */
    checkSession: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        switchMap(() =>
          authService.checkSession().pipe(
            tap((response) => {
              const expiresAt = Date.now() + 900_000; // 15 minutes from now
              patchState(store, {
                user: response.user,
                isAuthenticated: true,
                isLoading: false,
                tokenExpiresAt: expiresAt,
              });
            }),
            catchError((error: unknown) => {
              patchState(store, {
                user: null,
                isAuthenticated: false,
                isLoading: false,
                error: error instanceof Error ? error.message : 'Session check failed',
                tokenExpiresAt: null,
              });
              return of(null);
            })
          )
        )
      )
    ),

    /**
     * Initiate OAuth login flow with PKCE
     * Generates code_verifier, code_challenge, and state
     * Stores verifier and state in sessionStorage
     * Redirects to auth server
     */
    initiateLogin(): void {
      patchState(store, { error: null });
      try {
        authService.initiateLogin();
      } catch (error) {
        patchState(store, {
          error: error instanceof Error ? error.message : 'Failed to initiate login',
        });
      }
    },

    /**
     * Handle OAuth callback after user authenticates
     * Validates state parameter
     * Note: Token exchange happens server-side via httpOnly cookies
     * This method just validates the callback and checks session
     */
    handleCallback: rxMethod<{ code: string; state: string }>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        switchMap(({ code, state }) =>
          authService.handleCallback(code, state).pipe(
            tap(() => {
              // After successful callback, check session to load user
              const expiresAt = Date.now() + 900_000; // 15 minutes
              patchState(store, {
                isLoading: false,
                tokenExpiresAt: expiresAt,
              });
            }),
            catchError((error: unknown) => {
              patchState(store, {
                isLoading: false,
                error: error instanceof Error ? error.message : 'Callback handling failed',
              });
              return of(null);
            })
          )
        )
      )
    ),

    /**
     * Refresh access token using refresh token
     * Called proactively before token expiry or reactively on 401
     */
    refresh: rxMethod<void>(
      pipe(
        switchMap(() =>
          authService.refreshToken().pipe(
            tap((response) => {
              const expiresAt = Date.now() + (response.expiresIn * 1000);
              patchState(store, {
                tokenExpiresAt: expiresAt,
                error: null,
              });
            }),
            catchError((error: unknown) => {
              // Refresh failed - clear auth state
              patchState(store, {
                user: null,
                isAuthenticated: false,
                tokenExpiresAt: null,
                error: error instanceof Error ? error.message : 'Token refresh failed',
              });
              return of(null);
            })
          )
        )
      )
    ),

    /**
     * Logout user
     * Calls logout endpoint, clears state, and redirects
     */
    logout: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true })),
        switchMap(() =>
          authService.logout().pipe(
            tap(() => {
              patchState(store, initialState);
              // Redirect handled by logout component
            }),
            catchError((error: unknown) => {
              // Even if logout fails, clear local state
              patchState(store, {
                ...initialState,
                error: error instanceof Error ? error.message : 'Logout failed',
              });
              return of(null);
            })
          )
        )
      )
    ),

    /**
     * Clear error state
     */
    clearError(): void {
      patchState(store, { error: null });
    },
  }))
);

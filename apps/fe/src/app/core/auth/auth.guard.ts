import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { AuthStore } from './auth.store';
import { AuthService } from './auth.service';

/**
 * Auth Guard
 * 
 * Protects routes requiring authentication.
 * If not authenticated, attempts to check session.
 * If session check fails, stores return URL and initiates login.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const authStore = inject(AuthStore);
  const authService = inject(AuthService);

  // Already authenticated - allow access
  if (authStore.isAuthenticated()) {
    return true;
  }

  // Try to check session (may have valid cookie)
  return new Promise<boolean>((resolve) => {
    authStore.checkSession();

    // Subscribe to auth state changes
    const checkInterval = setInterval(() => {
      if (authStore.isLoading()) {
        // Still loading, wait
        return;
      }

      clearInterval(checkInterval);

      if (authStore.isAuthenticated()) {
        // Session check succeeded
        resolve(true);
      } else {
        // No valid session - store return URL and redirect to login
        authService.storeReturnUrl(state.url);
        authStore.initiateLogin();
        resolve(false);
      }
    }, 100);

    // Timeout after 5 seconds
    setTimeout(() => {
      clearInterval(checkInterval);
      if (!authStore.isAuthenticated()) {
        authService.storeReturnUrl(state.url);
        authStore.initiateLogin();
        resolve(false);
      }
    }, 5000);
  });
};

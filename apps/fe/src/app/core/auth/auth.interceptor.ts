import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError, switchMap, from } from 'rxjs';
import { AuthStore } from './auth.store';
import { AuthService } from './auth.service';
import { Router } from '@angular/router';

/**
 * Pending refresh lock
 * Prevents multiple simultaneous refresh attempts
 */
let isRefreshing = false;
const pendingRequests: Array<() => void> = [];

/**
 * Auth Interceptor
 * 
 * Handles authentication for all HTTP requests:
 * 1. Always adds withCredentials: true to pass cookies
 * 2. On 401 error, attempts token refresh
 * 3. Implements refresh lock to prevent duplicate refresh calls
 * 4. Retries failed requests after successful refresh
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const authService = inject(AuthService);
  const router = inject(Router);

  // Clone request with credentials enabled to send cookies
  const clonedReq = req.clone({
    withCredentials: true,
  });

  return next(clonedReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        console.warn('401 Unauthorized:', {
          url: req.url,
          error: error.error,
          message: error.message
        });

        // Don't retry for auth endpoints themselves
        if (
          req.url.includes('/auth/me') ||
          req.url.includes('/auth/refresh') ||
          req.url.includes('/auth/logout') ||
          req.url.includes('/auth/token') ||
          req.url.includes('/token') ||
          req.url.includes('/login')
        ) {
          return throwError(() => error);
        }

        // If already refreshing, queue this request
        if (isRefreshing) {
          return from(
            new Promise<void>((resolve) => {
              pendingRequests.push(resolve);
            })
          ).pipe(
            switchMap(() => next(req.clone({ withCredentials: true })))
          );
        }

        // Start refresh process
        isRefreshing = true;

        return authService.refreshToken().pipe(
          switchMap(() => {
            // Refresh succeeded
            isRefreshing = false;

            // Reload user data after successful refresh
            authStore.checkSession();

            // Resolve all pending requests
            pendingRequests.forEach((resolve) => resolve());
            pendingRequests.length = 0;

            // Retry the original request
            return next(req.clone({ withCredentials: true }));
          }),
          catchError((refreshError: unknown) => {
            // Refresh failed - logout and redirect
            isRefreshing = false;
            pendingRequests.length = 0;

            authStore.logout();
            router.navigate(['/auth/logout']);

            return throwError(() => refreshError);
          })
        );
      }

      return throwError(() => error);
    })
  );
};

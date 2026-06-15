import { Injectable, signal, effect, inject, DestroyRef, NgZone } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthStore } from '../auth/auth.store';
import { fromEvent, merge, debounceTime } from 'rxjs';

/**
 * Session Service
 * 
 * Manages two independent timers for token and session management:
 * 
 * 1. Proactive Token Refresh Timer
 *    - Monitors token expiration
 *    - Refreshes token 2 minutes before expiry if user is active
 *    - Skips refresh if user is inactive (reactive interceptor handles it)
 * 
 * 2. Inactivity Session Timer
 *    - Tracks user activity (mouse, keyboard, touch events)
 *    - Shows warning at 28 minutes of inactivity
 *    - Auto-logout at 30 minutes of inactivity
 *    - Provides countdown for warning dialog
 * 
 * Performance: Timers and event listeners run outside Angular zone
 * to prevent unnecessary change detection cycles.
 */
@Injectable({
  providedIn: 'root',
})
export class SessionService {
  private readonly authStore = inject(AuthStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);

  // Session timing constants (in milliseconds)
  private readonly INACTIVITY_THRESHOLD = 30 * 60 * 1000; // 30 minutes
  private readonly WARNING_THRESHOLD = 28 * 60 * 1000; // 28 minutes
  private readonly TOKEN_REFRESH_BUFFER = 2 * 60 * 1000; // 2 minutes before expiry
  private readonly ACTIVITY_DEBOUNCE = 5000; // 5 seconds
  private readonly CHECK_INTERVAL = 30 * 1000; // Check every 30 seconds

  // State signals
  public readonly lastActiveAt = signal<number>(Date.now());
  public readonly showWarning = signal<boolean>(false);
  public readonly countdownSeconds = signal<number>(120);

  // Timer handles
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private inactivityCheckInterval: ReturnType<typeof setInterval> | null = null;
  private countdownInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.initializeActivityTracking();
    this.initializeInactivityTimer();
    this.initializeTokenRefreshTimer();
  }

  /**
   * Initialize activity tracking
   * Listens to user interaction events and updates lastActiveAt
   * Runs outside Angular zone for performance
   */
  private initializeActivityTracking(): void {
    // Run event listeners outside Angular zone to prevent unnecessary change detection
    this.zone.runOutsideAngular(() => {
      // Listen to activity events
      const events$ = merge(
        fromEvent(window, 'mousemove'),
        fromEvent(window, 'keydown'),
        fromEvent(window, 'click'),
        fromEvent(window, 'scroll'),
        fromEvent(window, 'touchstart')
      );

      events$
        .pipe(
          debounceTime(this.ACTIVITY_DEBOUNCE),
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe(() => {
          // Signals automatically trigger change detection when read in templates
          this.lastActiveAt.set(Date.now());
          
          // If warning was showing and user became active, hide it
          if (this.showWarning()) {
            this.showWarning.set(false);
            this.stopCountdown();
          }
        });
    });
  }

  /**
   * Initialize inactivity timer
   * Checks every 30 seconds for user inactivity
   * Runs outside Angular zone for performance
   */
  private initializeInactivityTimer(): void {
    // Run interval outside Angular zone
    this.zone.runOutsideAngular(() => {
      this.inactivityCheckInterval = setInterval(() => {
        // Only check if user is authenticated
        if (!this.authStore.isAuthenticated()) {
          return;
        }

        const now = Date.now();
        const idleTime = now - this.lastActiveAt();

        // Auto-logout at 30 minutes
        if (idleTime >= this.INACTIVITY_THRESHOLD) {
          this.handleInactivityLogout();
          return;
        }

        // Show warning at 28 minutes
        if (idleTime >= this.WARNING_THRESHOLD && !this.showWarning()) {
          this.showWarning.set(true);
          this.startCountdown();
        }
      }, this.CHECK_INTERVAL);
    });

    // Clean up on destroy
    this.destroyRef.onDestroy(() => {
      if (this.inactivityCheckInterval) {
        clearInterval(this.inactivityCheckInterval);
      }
    });
  }

  /**
   * Initialize token refresh timer
   * Refreshes token proactively 2 minutes before expiry if user is active
   * Runs outside Angular zone for performance
   */
  private initializeTokenRefreshTimer(): void {
    effect(() => {
      const tokenExpiresAt = this.authStore.tokenExpiresAt();
      const isAuthenticated = this.authStore.isAuthenticated();

      // Clear existing timer
      if (this.refreshTimer) {
        clearTimeout(this.refreshTimer);
        this.refreshTimer = null;
      }

      // Only set timer if authenticated and have expiry time
      if (!isAuthenticated || !tokenExpiresAt) {
        return;
      }

      const now = Date.now();
      const timeUntilRefresh = tokenExpiresAt - now - this.TOKEN_REFRESH_BUFFER;

      // If token already expired or expiring soon, don't set timer
      if (timeUntilRefresh <= 0) {
        return;
      }

      // Set timer to refresh before expiry (outside Angular zone)
      this.zone.runOutsideAngular(() => {
        this.refreshTimer = setTimeout(() => {
          this.handleProactiveRefresh();
        }, timeUntilRefresh);
      });
    });

    // Clean up on destroy
    this.destroyRef.onDestroy(() => {
      if (this.refreshTimer) {
        clearTimeout(this.refreshTimer);
      }
    });
  }

  /**
   * Handle proactive token refresh
   * Only refreshes if user was active in the last refresh window
   */
  private handleProactiveRefresh(): void {
    const now = Date.now();
    const timeSinceActive = now - this.lastActiveAt();
    const refreshWindow = this.TOKEN_REFRESH_BUFFER * 2; // 4 minutes

    // Only refresh if user was active recently
    if (timeSinceActive < refreshWindow) {
      this.authStore.refresh();
    }
    // If inactive, let token expire and reactive interceptor will handle it
  }

  /**
   * Handle automatic logout due to inactivity
   */
  private handleInactivityLogout(): void {
    this.showWarning.set(false);
    this.stopCountdown();
    this.authStore.logout();
  }

  /**
   * Start countdown timer for warning dialog
   * Runs outside Angular zone for performance
   */
  private startCountdown(): void {
    this.countdownSeconds.set(120); // 2 minutes

    // Run countdown outside Angular zone
    this.zone.runOutsideAngular(() => {
      this.countdownInterval = setInterval(() => {
        const current = this.countdownSeconds();
        if (current <= 1) {
          this.stopCountdown();
          this.handleInactivityLogout();
        } else {
          // Signal updates automatically trigger change detection in templates
          this.countdownSeconds.set(current - 1);
        }
      }, 1000);
    });
  }

  /**
   * Stop countdown timer
   */
  private stopCountdown(): void {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }

  /**
   * User action: Stay logged in
   * Refreshes token, resets activity, and hides warning
   */
  stayLoggedIn(): void {
    this.authStore.refresh();
    this.lastActiveAt.set(Date.now());
    this.showWarning.set(false);
    this.stopCountdown();
  }

  /**
   * User action: Logout
   */
  logout(): void {
    this.showWarning.set(false);
    this.stopCountdown();
    this.authStore.logout();
  }
}

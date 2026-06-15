import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthStore } from '../../../core/auth/auth.store';
import { AuthService } from '../../../core/auth/auth.service';

/**
 * Callback Component
 * 
 * Handles OAuth callback after user authenticates:
 * 1. Extracts code and state from query params
 * 2. Validates state parameter against stored value
 * 3. Exchanges authorization code for tokens (server-side via cookies)
 * 4. Checks session to load user data
 * 5. Redirects to originally requested URL or dashboard
 */
@Component({
  selector: 'app-callback',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="callback-container">
      @if (isLoading) {
        <div class="loading-state">
          <div class="spinner"></div>
          <p>Completing sign in...</p>
        </div>
      }
      @if (error) {
        <div class="error-state card">
          <h2>Authentication Error</h2>
          <p class="error-message">{{ error }}</p>
          <button class="primary" (click)="retryLogin()">Try Again</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .callback-container {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 2rem;
    }

    .loading-state {
      text-align: center;
    }

    .loading-state p {
      margin-top: 1.5rem;
      font-size: 1.125rem;
      color: var(--text-secondary);
    }

    .error-state {
      max-width: 400px;
      text-align: center;
    }

    .error-state h2 {
      color: var(--error-color);
      margin-bottom: 1rem;
    }

    .error-state button {
      margin-top: 1.5rem;
    }
  `]
})
export class CallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authStore = inject(AuthStore);
  private readonly authService = inject(AuthService);

  isLoading = true;
  error: string | null = null;

  ngOnInit(): void {
    this.handleCallback();
  }

  private handleCallback(): void {
    this.route.queryParams.subscribe((params) => {
      const code = params['code'];
      const state = params['state'];
      const errorParam = params['error'];

      // Check for error from auth server
      if (errorParam) {
        this.error = `Authentication failed: ${errorParam}`;
        this.isLoading = false;
        return;
      }

      // Validate required parameters
      if (!code || !state) {
        this.error = 'Missing authorization code or state parameter';
        this.isLoading = false;
        return;
      }

      // Handle the callback
      this.authStore.handleCallback({ code, state });

      // Wait for callback to complete
      const checkInterval = setInterval(() => {
        if (this.authStore.isLoading()) {
          return; // Still processing
        }

        clearInterval(checkInterval);

        const storeError = this.authStore.error();
        if (storeError) {
          this.error = storeError;
          this.isLoading = false;
          return;
        }

        // Callback succeeded - now check session to load user
        this.authStore.checkSession();

        // Wait for session check
        const sessionCheckInterval = setInterval(() => {
          if (this.authStore.isLoading()) {
            return;
          }

          clearInterval(sessionCheckInterval);

          if (this.authStore.isAuthenticated()) {
            // Success - navigate to return URL or dashboard
            const returnUrl = this.authService.getReturnUrl();
            this.router.navigate([returnUrl]);
          } else {
            this.error = 'Failed to establish session';
            this.isLoading = false;
          }
        }, 100);

        // Timeout after 5 seconds
        setTimeout(() => {
          clearInterval(sessionCheckInterval);
          if (!this.authStore.isAuthenticated()) {
            this.error = 'Session check timeout';
            this.isLoading = false;
          }
        }, 5000);
      }, 100);

      // Overall timeout
      setTimeout(() => {
        clearInterval(checkInterval);
        if (this.isLoading) {
          this.error = 'Authentication timeout';
          this.isLoading = false;
        }
      }, 10000);
    });
  }

  retryLogin(): void {
    this.authStore.initiateLogin();
  }
}

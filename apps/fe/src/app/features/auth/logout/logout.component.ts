import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthStore } from '../../../core/auth/auth.store';

/**
 * Logout Component
 * 
 * Handles user logout:
 * 1. Calls logout endpoint to revoke tokens
 * 2. Clears auth state
 * 3. Shows confirmation message
 * 4. Provides button to log back in
 */
@Component({
  selector: 'app-logout',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="logout-container">
      <div class="logout-card card">
        @if (isLoggingOut) {
          <div class="loading-state">
            <div class="spinner"></div>
            <p>Signing out...</p>
          </div>
        } @else {
          <div class="logout-complete">
            <svg
              class="success-icon"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <h2>You've been signed out</h2>
            <p>Your session has been securely ended.</p>
            <button class="primary" (click)="login()">Sign In Again</button>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .logout-container {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 2rem;
    }

    .logout-card {
      max-width: 400px;
      text-align: center;
    }

    .loading-state p {
      margin-top: 1.5rem;
      color: var(--text-secondary);
    }

    .logout-complete {
      padding: 1rem 0;
    }

    .success-icon {
      width: 64px;
      height: 64px;
      color: var(--success-color);
      margin: 0 auto 1.5rem;
    }

    .logout-complete h2 {
      margin-bottom: 0.5rem;
      color: var(--text-primary);
    }

    .logout-complete p {
      color: var(--text-secondary);
      margin-bottom: 2rem;
    }
  `]
})
export class LogoutComponent implements OnInit {
  private readonly authStore = inject(AuthStore);

  isLoggingOut = true;

  ngOnInit(): void {
    // Check if already logged out
    if (!this.authStore.isAuthenticated()) {
      this.isLoggingOut = false;
      return;
    }

    // Call logout
    this.authStore.logout();

    // Wait for logout to complete
    setTimeout(() => {
      this.isLoggingOut = false;
    }, 1000);
  }

  login(): void {
    this.authStore.initiateLogin();
  }
}

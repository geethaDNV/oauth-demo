import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { SessionService } from '../../core/session/session.service';

/**
 * Dashboard Component
 * 
 * Example protected route demonstrating:
 * - Access to authenticated user data
 * - Session state display
 * - Logout functionality
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="dashboard-container">
      <header class="dashboard-header">
        <div class="header-content">
          <h1>OAuth Demo Dashboard</h1>
          <button class="secondary" (click)="logout()">Sign Out</button>
        </div>
      </header>

      <main class="dashboard-main">
        <div class="welcome-card card">
          <h2>Welcome, {{ user()?.username }}!</h2>
          <p class="subtitle">You are successfully authenticated</p>

          <div class="user-info">
            <div class="info-item">
              <span class="label">User ID:</span>
              <span class="value">{{ user()?.id }}</span>
            </div>
            <div class="info-item">
              <span class="label">Username:</span>
              <span class="value">{{ user()?.username }}</span>
            </div>
            <div class="info-item">
              <span class="label">Email:</span>
              <span class="value">{{ user()?.email }}</span>
            </div>
          </div>
        </div>

        <div class="session-card card">
          <h3>Session Information</h3>
          <div class="session-info">
            <div class="info-item">
              <span class="label">Authentication Status:</span>
              <span class="value">
                <span class="status-badge authenticated">Authenticated</span>
              </span>
            </div>
            <div class="info-item">
              <span class="label">Token Expires:</span>
              <span class="value">{{ formatTokenExpiry() }}</span>
            </div>
            <div class="info-item">
              <span class="label">Last Active:</span>
              <span class="value">{{ formatLastActive() }}</span>
            </div>
          </div>

          <div class="session-actions">
            <button class="primary" (click)="refreshToken()">
              Refresh Token
            </button>
          </div>
        </div>

        <div class="features-card card">
          <h3>Security Features</h3>
          <ul class="features-list">
            <li>✓ OAuth 2.0 Authorization Code Flow with PKCE</li>
            <li>✓ Secure httpOnly cookies for token storage</li>
            <li>✓ RS256 JWT signature verification</li>
            <li>✓ Proactive token refresh (2 min before expiry)</li>
            <li>✓ Reactive token refresh on 401 errors</li>
            <li>✓ Inactivity timeout (30 minutes)</li>
            <li>✓ Session expiry warning (28 minutes)</li>
            <li>✓ Refresh token rotation</li>
            <li>✓ CSRF protection with state parameter</li>
          </ul>
        </div>
      </main>
    </div>
  `,
  styles: [`
    .dashboard-container {
      min-height: 100vh;
      background-color: var(--bg-secondary);
    }

    .dashboard-header {
      background-color: var(--bg-primary);
      box-shadow: var(--shadow);
      padding: 1rem 2rem;
    }

    .header-content {
      max-width: 1200px;
      margin: 0 auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .dashboard-header h1 {
      font-size: 1.5rem;
      color: var(--primary-color);
      margin: 0;
    }

    .dashboard-main {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem;
      display: grid;
      gap: 2rem;
      grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
    }

    .welcome-card {
      grid-column: 1 / -1;
    }

    .welcome-card h2 {
      margin-bottom: 0.25rem;
      color: var(--text-primary);
    }

    .subtitle {
      color: var(--text-secondary);
      margin-bottom: 1.5rem;
    }

    .user-info,
    .session-info {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .info-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem;
      background-color: var(--bg-secondary);
      border-radius: 4px;
    }

    .label {
      font-weight: 500;
      color: var(--text-secondary);
    }

    .value {
      color: var(--text-primary);
      font-family: monospace;
      font-size: 0.875rem;
    }

    .status-badge {
      padding: 0.25rem 0.75rem;
      border-radius: 12px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;

      &.authenticated {
        background-color: rgba(56, 142, 60, 0.1);
        color: var(--success-color);
      }
    }

    .session-card h3,
    .features-card h3 {
      margin-bottom: 1rem;
      color: var(--text-primary);
    }

    .session-actions {
      margin-top: 1.5rem;
      display: flex;
      gap: 1rem;
    }

    .features-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .features-list li {
      padding: 0.75rem;
      border-bottom: 1px solid var(--border-color);
      color: var(--text-primary);

      &:last-child {
        border-bottom: none;
      }
    }

    @media (max-width: 768px) {
      .dashboard-main {
        grid-template-columns: 1fr;
        padding: 1rem;
      }

      .header-content {
        flex-direction: column;
        gap: 1rem;
        align-items: flex-start;
      }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly authStore = inject(AuthStore);
  private readonly sessionService = inject(SessionService);

  // Expose signals from store
  user = this.authStore.user;
  tokenExpiresAt = this.authStore.tokenExpiresAt;
  lastActiveAt = this.sessionService.lastActiveAt;

  ngOnInit(): void {
    // Initialize session service (starts timers)
    // The service is already a singleton, so this just ensures it's loaded
  }

  logout(): void {
    this.router.navigate(['/auth/logout']);
  }

  refreshToken(): void {
    this.authStore.refresh();
  }

  formatTokenExpiry(): string {
    const expiresAt = this.tokenExpiresAt();
    if (!expiresAt) {
      return 'N/A';
    }

    const now = Date.now();
    const remaining = expiresAt - now;

    if (remaining <= 0) {
      return 'Expired';
    }

    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    return `${minutes}m ${seconds}s`;
  }

  formatLastActive(): string {
    const lastActive = this.lastActiveAt();
    const now = Date.now();
    const elapsed = now - lastActive;

    const seconds = Math.floor(elapsed / 1000);
    if (seconds < 60) {
      return `${seconds}s ago`;
    }

    const minutes = Math.floor(seconds / 60);
    return `${minutes}m ago`;
  }
}

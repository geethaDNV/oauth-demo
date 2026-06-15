import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SessionService } from '../../../core/session/session.service';

/**
 * Session Expiry Dialog Component
 * 
 * Displays a modal warning when user has been inactive for 28 minutes:
 * - Shows countdown from 2 minutes (120 seconds)
 * - "Stay logged in" button refreshes token and resets inactivity
 * - "Log out" button immediately logs out
 * - Auto-logout when countdown reaches 0
 */
@Component({
  selector: 'app-session-expiry-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (showWarning()) {
      <div class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div class="dialog-card card">
          <div class="dialog-header">
            <svg
              class="warning-icon"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <h2 id="dialog-title">Session Expiring Soon</h2>
          </div>

          <div class="dialog-content">
            <p>Your session is about to expire due to inactivity.</p>
            <div class="countdown">
              <div class="countdown-circle">
                <span class="countdown-number">{{ countdownSeconds() }}</span>
              </div>
              <p class="countdown-label">seconds remaining</p>
            </div>
            <p class="instruction">
              Click "Stay Logged In" to continue your session, or you will be automatically logged out.
            </p>
          </div>

          <div class="dialog-actions">
            <button class="primary" (click)="stayLoggedIn()" autofocus>
              Stay Logged In
            </button>
            <button class="secondary" (click)="logout()">
              Log Out
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .modal-overlay {
      animation: fadeIn 0.3s ease;
    }

    .dialog-card {
      max-width: 450px;
      width: 90%;
      animation: slideUp 0.3s ease;
    }

    @keyframes slideUp {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .dialog-header {
      text-align: center;
      margin-bottom: 1.5rem;
    }

    .warning-icon {
      width: 64px;
      height: 64px;
      color: var(--warning-color);
      margin: 0 auto 1rem;
    }

    .dialog-header h2 {
      color: var(--text-primary);
      font-size: 1.5rem;
      margin: 0;
    }

    .dialog-content {
      text-align: center;
      margin-bottom: 2rem;
    }

    .dialog-content > p {
      color: var(--text-secondary);
      margin-bottom: 1.5rem;
      line-height: 1.6;
    }

    .countdown {
      margin: 2rem 0;
    }

    .countdown-circle {
      width: 120px;
      height: 120px;
      margin: 0 auto;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--warning-color), #ff9800);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(245, 124, 0, 0.3);
      position: relative;
      animation: pulse 2s ease-in-out infinite;
    }

    @keyframes pulse {
      0%, 100% {
        transform: scale(1);
        box-shadow: 0 4px 12px rgba(245, 124, 0, 0.3);
      }
      50% {
        transform: scale(1.05);
        box-shadow: 0 6px 16px rgba(245, 124, 0, 0.4);
      }
    }

    .countdown-number {
      font-size: 3rem;
      font-weight: 700;
      color: white;
      font-variant-numeric: tabular-nums;
    }

    .countdown-label {
      margin-top: 0.75rem;
      color: var(--text-secondary);
      font-size: 0.875rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .instruction {
      font-size: 0.875rem;
    }

    .dialog-actions {
      display: flex;
      gap: 1rem;
      justify-content: center;
    }

    .dialog-actions button {
      min-width: 140px;
    }

    @media (max-width: 480px) {
      .dialog-actions {
        flex-direction: column-reverse;
      }

      .dialog-actions button {
        width: 100%;
      }
    }
  `]
})
export class SessionExpiryDialogComponent {
  private readonly sessionService = inject(SessionService);

  // Expose session service signals
  showWarning = this.sessionService.showWarning;
  countdownSeconds = this.sessionService.countdownSeconds;

  stayLoggedIn(): void {
    this.sessionService.stayLoggedIn();
  }

  logout(): void {
    this.sessionService.logout();
  }
}

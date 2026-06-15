import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionExpiryDialogComponent } from './shared/components/session-expiry-dialog/session-expiry-dialog.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, SessionExpiryDialogComponent],
  template: `
    <router-outlet />
    <app-session-expiry-dialog />
  `,
  styles: [`
    :host {
      display: block;
      height: 100%;
    }
  `]
})
export class AppComponent {}

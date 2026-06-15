# Angular Frontend

Angular 21 SPA with OAuth 2.0 PKCE authentication.

## Features

- ✅ Angular 21 Standalone Components
- ✅ NgRx Signal Store for state management
- ✅ Angular Signals for reactivity
- ✅ OAuth 2.0 PKCE flow
- ✅ Automatic token refresh
- ✅ Session inactivity timeout
- ✅ Session expiry countdown dialog
- ✅ httpOnly cookie-based authentication

## Directory Structure (Planned)

```
src/app/
├── app.config.ts              # Application configuration
├── app.routes.ts              # Route definitions
├── core/
│   ├── auth/
│   │   ├── auth.store.ts      # NgRx Signal Store
│   │   ├── auth.service.ts    # HTTP service
│   │   ├── auth.guard.ts      # Route guard
│   │   └── auth.interceptor.ts # HTTP interceptor
│   └── session/
│       └── session.service.ts  # Session management & timers
├── features/
│   ├── auth/
│   │   ├── callback/          # OAuth callback handler
│   │   └── logout/            # Logout component
│   └── dashboard/             # Protected dashboard
└── shared/
    └── components/
        └── session-expiry-dialog/ # Session warning dialog
```

## Environment Setup

Copy environment files:

```bash
cp src/environments/environment.example.ts src/environments/environment.ts
cp src/environments/environment.prod.example.ts src/environments/environment.prod.ts
```

Configure URLs in `environment.ts`:
- `apiUrl` - API server URL (default: http://localhost:3000)
- `authServerUrl` - Auth server URL (default: http://localhost:3001)

## Development

```bash
# Install dependencies (from root)
npm install

# Start dev server
npm run dev

# Build for production
npm run build:prod

# Type check
npm run typecheck
```

The app will be available at http://localhost:4200

## OAuth Flow

1. User clicks login → redirects to auth server
2. Auth server shows login form
3. User authenticates → receives auth code
4. Browser redirects to `/auth/callback?code=...&state=...`
5. Callback component exchanges code for tokens (httpOnly cookies)
6. User redirected to dashboard

## Session Management

**Proactive Token Refresh:**
- Access token refreshed 2 minutes before expiry
- Only refreshes if user was active

**Inactivity Timeout:**
- Warning dialog at 28 minutes idle
- 120-second countdown
- Auto-logout at 30 minutes

**User Activity Tracking:**
- Monitors: mousemove, keydown, click, scroll, touchstart
- Debounced to 5-second intervals

## Testing Credentials

- **Username:** testuser
- **Email:** test@dnv.com
- **Password:** Password123!

(Created by database seed script)

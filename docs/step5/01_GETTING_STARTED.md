# Step 5: Angular Frontend Implementation

## Overview

The Angular frontend is a standalone component-based SPA built with Angular 21, implementing OAuth 2.0 Authorization Code Flow with PKCE. It features:

- **Modern Angular**: Standalone components, Signals, NgRx Signal Store
- **Secure Authentication**: PKCE flow, httpOnly cookies, state validation
- **Smart Session Management**: Dual-timer system for proactive refresh and inactivity detection
- **Production Ready**: TypeScript strict mode, error handling, accessibility

## Project Structure

```
apps/fe/src/
├── app/
│   ├── app.component.ts           # Root component
│   ├── app.config.ts              # Application configuration
│   ├── app.routes.ts              # Route definitions
│   ├── core/
│   │   ├── auth/
│   │   │   ├── auth.store.ts      # NgRx Signal Store for auth state
│   │   │   ├── auth.service.ts    # HTTP calls for auth operations
│   │   │   ├── auth.guard.ts      # Route guard
│   │   │   └── auth.interceptor.ts # HTTP interceptor for token refresh
│   │   └── session/
│   │       └── session.service.ts  # Dual-timer session management
│   ├── features/
│   │   ├── auth/
│   │   │   ├── callback/
│   │   │   │   └── callback.component.ts  # OAuth callback handler
│   │   │   └── logout/
│   │   │       └── logout.component.ts
│   │   └── dashboard/
│   │       └── dashboard.component.ts     # Protected dashboard
│   └── shared/
│       └── components/
│           └── session-expiry-dialog/
│               └── session-expiry-dialog.component.ts
├── environments/
│   ├── environment.ts             # Development config
│   └── environment.prod.ts        # Production config
├── index.html
├── main.ts
└── styles.scss
```

## Key Files

### 1. Application Configuration (`app.config.ts`)

Configures the Angular application with:
- Router
- HttpClient with interceptors
- XSRF protection

```typescript
export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([authInterceptor]),
      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-Token',
      })
    ),
  ],
};
```

### 2. Routes (`app.routes.ts`)

Defines application routes with lazy loading:
- `/` → Redirects to `/dashboard`
- `/auth/callback` → OAuth callback handler
- `/auth/logout` → Logout confirmation
- `/dashboard` → Protected route (requires authentication)

### 3. Auth Store (`auth.store.ts`)

NgRx Signal Store managing authentication state:

**State:**
- `user`: Current user object
- `isAuthenticated`: Boolean authentication status
- `isLoading`: Loading indicator
- `error`: Error message
- `tokenExpiresAt`: Token expiration timestamp

**Methods:**
- `checkSession()`: Verify current session
- `initiateLogin()`: Start OAuth flow
- `handleCallback()`: Process OAuth callback
- `refresh()`: Refresh access token
- `logout()`: End session

### 4. Auth Service (`auth.service.ts`)

Handles HTTP operations and PKCE logic:

**PKCE Generation:**
```typescript
// 1. Generate code_verifier: 32 random bytes → base64url
const verifierArray = new Uint8Array(32);
crypto.getRandomValues(verifierArray);
const codeVerifier = this.base64UrlEncode(verifierArray);

// 2. Generate code_challenge: SHA-256(verifier) → base64url
const data = encoder.encode(codeVerifier);
const hashBuffer = await crypto.subtle.digest('SHA-256', data);
const codeChallenge = this.base64UrlEncode(new Uint8Array(hashBuffer));

// 3. Generate state: 16 random bytes → hex
const stateArray = new Uint8Array(16);
crypto.getRandomValues(stateArray);
const state = Array.from(stateArray)
  .map((b) => b.toString(16).padStart(2, '0'))
  .join('');
```

**Storage:**
- PKCE params stored in `sessionStorage`
- Return URL stored for post-login redirect
- All cleared after use

### 5. Auth Guard (`auth.guard.ts`)

Functional route guard protecting authenticated routes:

```typescript
export const authGuard: CanActivateFn = (route, state) => {
  // 1. Check if already authenticated
  // 2. Try session check (may have valid cookie)
  // 3. Store return URL and redirect to login if needed
};
```

### 6. Auth Interceptor (`auth.interceptor.ts`)

HTTP interceptor handling token refresh on 401 errors:

**Features:**
- Adds `withCredentials: true` to all requests
- Catches 401 errors
- Implements refresh lock to prevent duplicate refreshes
- Queues pending requests during refresh
- Retries failed requests after successful refresh
- Logs out on refresh failure

**Refresh Lock:**
```typescript
let isRefreshing = false;
const pendingRequests: Array<() => void> = [];

// If already refreshing, queue request
if (isRefreshing) {
  return new Promise<void>((resolve) => {
    pendingRequests.push(resolve);
  }).then(() => {
    return next(req.clone({ withCredentials: true }));
  });
}
```

### 7. Session Service (`session.service.ts`)

**Most critical service** - implements dual-timer system:

#### Timer 1: Proactive Token Refresh
- Monitors `tokenExpiresAt` from auth store
- Calculates refresh time: `expiresAt - now - 2 minutes`
- On timer fire: checks if user was active in last 4 minutes
  - If active → calls `authStore.refresh()` silently
  - If inactive → lets token expire (reactive interceptor handles it)

#### Timer 2: Inactivity Session Timer
- **Activity Tracking**: Listens to `mousemove`, `keydown`, `click`, `scroll`, `touchstart`
- Updates `lastActiveAt` signal (debounced 5 seconds)
- Checks every 30 seconds for inactivity:
  - **28 minutes idle** → shows warning dialog
  - **30 minutes idle** → auto-logout

**Signals:**
- `lastActiveAt`: Timestamp of last activity
- `showWarning`: Boolean for dialog visibility
- `countdownSeconds`: Countdown from 120 to 0

**Methods:**
- `stayLoggedIn()`: Refreshes token, resets activity, hides warning
- `logout()`: Ends session

### 8. Callback Component (`callback.component.ts`)

Handles OAuth callback flow:

1. Extracts `code` and `state` from query params
2. Validates state parameter against stored value
3. Calls `authStore.handleCallback()` to exchange code for tokens
4. Checks session to load user data
5. Redirects to return URL or `/dashboard`

**Error Handling:**
- Missing parameters
- State mismatch (CSRF protection)
- Token exchange failures
- Session check failures
- Timeouts

### 9. Session Expiry Dialog (`session-expiry-dialog.component.ts`)

Modal dialog shown at 28 minutes of inactivity:

**Features:**
- Animated countdown from 120 seconds
- Pulsing warning icon
- "Stay Logged In" → refreshes token and resets timer
- "Log Out" → immediate logout
- Auto-dismiss on activity
- Auto-logout at 0 seconds

**Accessibility:**
- ARIA labels
- Role attributes
- Keyboard navigation
- Auto-focus on primary action

## Security Features

### 1. PKCE Implementation
✓ Code verifier never leaves client until token exchange  
✓ Code challenge sent to auth server (SHA-256 hash)  
✓ Stored in sessionStorage (cleared after use)  
✓ Base64url encoding per RFC 4648  

### 2. State Parameter Validation
✓ Cryptographically random state generation  
✓ Stored and validated on callback  
✓ Prevents CSRF attacks  

### 3. Token Management
✓ httpOnly cookies (not accessible to JavaScript)  
✓ `withCredentials: true` on all requests  
✓ Automatic token refresh 2 minutes before expiry  
✓ Refresh lock prevents race conditions  

### 4. Session Security
✓ Inactivity timeout (30 minutes)  
✓ Warning at 28 minutes  
✓ Activity tracking across all user interactions  
✓ Secure logout with server-side token revocation  

### 5. XSRF Protection
✓ Angular's built-in XSRF token support  
✓ `X-XSRF-Token` header on state-changing requests  

## Environment Configuration

### Development (`environment.ts`)
```typescript
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000',
  authServerUrl: 'http://localhost:3001',
};
```

### Production (`environment.prod.ts`)
```typescript
export const environment = {
  production: true,
  apiUrl: 'https://portal.api.dnv.com',
  authServerUrl: 'https://auth.dnv.com',
};
```

## Running the Application

### Development
```bash
cd apps/fe
npm run dev
```
Access at: http://localhost:4200

### Production Build
```bash
npm run build:prod
```
Output: `dist/fe/`

### Type Checking
```bash
npm run typecheck
```

## User Flows

### Login Flow
1. User visits protected route → auth guard triggers
2. Guard stores return URL in sessionStorage
3. Auth service generates PKCE params
4. User redirected to auth server `/authorize`
5. User authenticates on auth server
6. Auth server redirects to `/auth/callback?code=...&state=...`
7. Callback component validates state
8. Callback exchanges code for tokens (httpOnly cookies set)
9. App checks session to load user
10. User redirected to return URL or dashboard

### Token Refresh Flow (Proactive)
1. Token expiration timestamp stored in auth store
2. Session service calculates refresh time (expiry - 2 min)
3. Timer fires → checks user activity
4. If active → calls refresh endpoint
5. New token received, expiry updated
6. Process repeats

### Token Refresh Flow (Reactive)
1. API request returns 401
2. Interceptor catches error
3. If not already refreshing → calls refresh endpoint
4. Other 401s queued during refresh
5. On success → retries all queued requests
6. On failure → logout and redirect

### Inactivity Logout Flow
1. User inactive for 28 minutes
2. Warning dialog appears with 120-second countdown
3. User can:
   - Click "Stay Logged In" → refresh token, reset timer
   - Click "Log Out" → immediate logout
   - Do nothing → auto-logout at 30 minutes

## TypeScript Strictness

All code follows TypeScript strict mode:
- No `any` types
- Explicit return types on functions
- Strict null checks
- No implicit returns
- No fallthrough cases

## Testing Checklist

- [ ] Login with valid credentials
- [ ] Login with invalid credentials
- [ ] PKCE code_verifier generated and stored correctly
- [ ] State parameter validated on callback
- [ ] Token refresh at 13 minutes (2 min before 15 min expiry)
- [ ] Token refresh skipped when inactive
- [ ] 401 error triggers refresh and retry
- [ ] Multiple 401s don't cause duplicate refreshes
- [ ] Warning dialog at 28 minutes inactive
- [ ] Auto-logout at 30 minutes inactive
- [ ] "Stay logged in" refreshes token and resets timer
- [ ] Activity tracking updates lastActiveAt
- [ ] Logout clears cookies and state
- [ ] Protected routes redirect to login
- [ ] Return URL respected after login
- [ ] Session persists across page refreshes

## Migration to Enterprise Identity

To migrate to Azure AD or other providers:

**What changes:**
- `authService.initiateLogin()`: Redirect to provider's authorize endpoint
- `authService.handleCallback()`: Exchange code with provider's token endpoint
- Environment variables for provider config

**What stays the same:**
- All Angular components
- Session service and timers
- Auth guard and interceptor
- PKCE flow (if provider supports it)
- Cookie-based token delivery
- All UI/UX

**Example Azure AD migration:**
```typescript
// environment.ts
export const environment = {
  production: false,
  identityProvider: 'azure-ad',
  azureAd: {
    tenantId: 'your-tenant-id',
    clientId: 'your-client-id',
    redirectUri: 'http://localhost:4200/auth/callback'
  },
  apiUrl: 'http://localhost:3000',
};

// auth.service.ts
async initiateLogin(): Promise<void> {
  const pkceParams = await this.generatePkceParams();
  this.storePkceParams(pkceParams);

  const authUrl = new URL(
    `https://login.microsoftonline.com/${environment.azureAd.tenantId}/oauth2/v2.0/authorize`
  );
  authUrl.searchParams.set('client_id', environment.azureAd.clientId);
  authUrl.searchParams.set('redirect_uri', environment.azureAd.redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('code_challenge', pkceParams.codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('state', pkceParams.state);
  authUrl.searchParams.set('scope', 'openid profile email');

  window.location.href = authUrl.toString();
}
```

The backend (auth-server) would handle the token exchange with Azure AD and still issue its own httpOnly cookies to the frontend. **Zero frontend changes** beyond the auth service.

## Next Steps

1. Review [02_TESTING.md](./02_TESTING.md) for testing guidelines
2. Review [03_SECURITY.md](./03_SECURITY.md) for security best practices
3. Review [04_TROUBLESHOOTING.md](./04_TROUBLESHOOTING.md) for common issues

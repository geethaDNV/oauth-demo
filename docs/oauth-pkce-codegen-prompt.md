# Code Generation Prompt — OAuth2 PKCE Full Stack System

> Use this prompt in a fresh session to generate all code for the project.
> Feed it section by section if the session has token limits, following the order defined below.

---

## CONTEXT & OVERVIEW

You are generating a **production-ready, monorepo full-stack application** with three services:

1. **OAuth Server** — Custom OAuth 2.0 Authorization Server (Node.js 24, Express, TypeScript)
2. **API Server** — Protected REST API (Node.js 24, Express, TypeScript)
3. **Angular UI** — Frontend SPA (Angular 21, Standalone Components, Signals, NgRx Signal Store)

The entire system implements **OAuth 2.0 Authorization Code Flow with PKCE**, using **JWT access tokens delivered as httpOnly cookies**. There is no third-party identity provider (no Google, no Auth0). The OAuth server is fully custom-built.

---

## MONOREPO STRUCTURE

Generate the following folder structure:

```
/
├── apps/
│   ├── auth-server/         # OAuth 2.0 Authorization Server
│   ├── api-server/          # Protected Node.js API
│   └── ui/                  # Angular 21 frontend
├── packages/
│   └── shared-types/        # Shared TypeScript interfaces/types
├── package.json             # Root package.json with workspaces
├── tsconfig.base.json       # Base TypeScript config
└── docker-compose.yml       # Local dev orchestration
```

Use **npm workspaces** for the monorepo setup.

---

## TECH STACK — EXACT VERSIONS

### Backend (auth-server + api-server)
- **Runtime:** Node.js 22+
- **Framework:** Express 5
- **Language:** TypeScript 5.x (strict mode)
- **ORM:** Prisma (PostgreSQL)
- **JWT:** `jose` library (not jsonwebtoken — use jose for RS256 asymmetric signing)
- **Password hashing:** `argon2`
- **Cookie handling:** `cookie-parser`
- **CORS:** `cors`
- **Validation:** `zod`
- **Logging:** `pino` with `pino-pretty` for dev
- **Environment:** `dotenv`
- **Dev tooling:** `tsx` for dev, `tsc` for build, `vitest` for tests

### Frontend (ui)
- **Framework:** Angular 21
- **Component style:** Standalone components only (no NgModules)
- **State management:** NgRx Signal Store (`@ngrx/signals`)
- **Reactivity:** Angular Signals throughout (no RxJS for state, RxJS only for HTTP/streams)
- **HTTP:** Angular `HttpClient` with functional interceptors
- **Routing:** Angular Router with functional guards
- **Styling:** SCSS with CSS custom properties
- **Forms:** Angular Reactive Forms
- **Testing:** Vitest + Angular Testing Library

---

## PART 1 — SHARED TYPES PACKAGE

Generate `packages/shared-types/src/index.ts` with the following TypeScript interfaces:

```typescript
// User
interface User {
  id: string;
  username: string;
  email: string;
  createdAt: Date;
}

// JWT Payload (what gets encoded in the access token)
interface JwtPayload {
  sub: string;           // user id
  username: string;
  email: string;
  iat: number;
  exp: number;
  jti: string;           // unique token id for revocation
}

// OAuth Client (registered app)
interface OAuthClient {
  clientId: string;
  clientName: string;
  allowedRedirectUris: string[];
}

// Auth Code record
interface AuthCode {
  code: string;
  userId: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;    // SHA-256 hash of code_verifier
  codeChallengeMethod: 'S256';
  expiresAt: Date;
  used: boolean;
}

// Token introspection response
interface IntrospectResponse {
  active: boolean;
  sub?: string;
  username?: string;
  email?: string;
  exp?: number;
  jti?: string;
}

// Refresh token record
interface RefreshToken {
  id: string;
  token: string;           // hashed in DB
  userId: string;
  clientId: string;
  expiresAt: Date;
  revoked: boolean;
  replacedByToken?: string;
}
```

---

## PART 2 — DATABASE SCHEMA (PRISMA)

Generate `apps/auth-server/prisma/schema.prisma`:

### Requirements:
- Provider: `postgresql`
- Use `cuid()` for all IDs

### Models needed:

**User**
- `id` String @id @default(cuid())
- `username` String @unique
- `email` String @unique
- `passwordHash` String
- `createdAt` DateTime @default(now())
- `updatedAt` DateTime @updatedAt

**OAuthClient**
- `id` String @id @default(cuid())
- `clientId` String @unique
- `clientName` String
- `allowedRedirectUris` String[] (array)
- `createdAt` DateTime @default(now())

**AuthCode**
- `id` String @id @default(cuid())
- `code` String @unique
- `userId` String (FK → User)
- `clientId` String
- `redirectUri` String
- `codeChallenge` String
- `codeChallengeMethod` String @default("S256")
- `expiresAt` DateTime
- `used` Boolean @default(false)
- `createdAt` DateTime @default(now())

**RefreshToken**
- `id` String @id @default(cuid())
- `tokenHash` String @unique  ← store hash, not raw token
- `userId` String (FK → User)
- `clientId` String
- `expiresAt` DateTime
- `revoked` Boolean @default(false)
- `replacedById` String? (self-referential for rotation chain)
- `createdAt` DateTime @default(now())

**RevokedJti** (for access token revocation / logout)
- `id` String @id @default(cuid())
- `jti` String @unique
- `expiresAt` DateTime  ← so we can clean up expired entries
- `createdAt` DateTime @default(now())

Include relations between User → AuthCode, User → RefreshToken.
Generate a seed file at `apps/auth-server/prisma/seed.ts` that:
- Creates one OAuthClient with `clientId: 'angular-ui'` and `allowedRedirectUris: ['http://localhost:4200/auth/callback', 'https://portal.dnv.com/auth/callback']`
- Creates one test user with username `testuser`, email `test@dnv.com`, password `Password123!`

---

## PART 3 — OAUTH SERVER (`apps/auth-server`)

### 3.1 Project Setup
- `package.json` with all dependencies listed in the tech stack
- `tsconfig.json` extending base
- `.env.example` with all required environment variables:
  ```
  PORT=3001
  DATABASE_URL=postgresql://...
  JWT_PRIVATE_KEY_PATH=./keys/private.pem
  JWT_PUBLIC_KEY_PATH=./keys/public.pem
  ACCESS_TOKEN_TTL_SECONDS=900        # 15 minutes
  REFRESH_TOKEN_TTL_DAYS=7
  AUTH_CODE_TTL_SECONDS=300           # 5 minutes
  ALLOWED_ORIGINS=http://localhost:4200,https://portal.dnv.com
  API_SERVER_SECRET=<shared-secret>   # for introspect endpoint auth
  NODE_ENV=development
  ```
- A script `generate-keys.ts` that generates RSA key pair (2048-bit) and saves to `./keys/`

### 3.2 Middleware
- `corsMiddleware.ts` — configure CORS with `credentials: true`, dynamic origin from env
- `rateLimiter.ts` — use `express-rate-limit`, apply strict limits to `/login` (5 req/15min per IP) and `/token` (10 req/min)
- `requestLogger.ts` — pino request logger
- `errorHandler.ts` — global Express error handler, returns consistent `{ error: string, message: string }` JSON

### 3.3 Endpoints — implement all of the following:

#### `GET /authorize`
**Query params:** `client_id`, `redirect_uri`, `response_type` (must be `code`), `code_challenge`, `code_challenge_method` (must be `S256`), `state`

**Logic:**
1. Validate all params with Zod
2. Look up `client_id` in DB — 400 if not found
3. Validate `redirect_uri` is in client's `allowedRedirectUris` — 400 if not
4. Store validated params in a server-side session (use `express-session` backed by PostgreSQL via `connect-pg-simple`) — store `{ clientId, redirectUri, codeChallenge, state }`
5. Render a login HTML page (use a simple inline HTML template string — no view engine needed) with a form POSTing to `/login`
6. The HTML page must be clean, minimal, accessible — include fields for username and password, a submit button, and display any error message passed via query param

#### `POST /login`
**Body:** `username`, `password`

**Logic:**
1. Validate body with Zod
2. Read the pending OAuth params from session — 400 if session missing
3. Look up user by username — use constant-time comparison to avoid timing attacks
4. Verify password with argon2 — if invalid, redirect back to login page with `?error=invalid_credentials`
5. Generate a cryptographically random auth code (`crypto.randomBytes(32).toString('hex')`)
6. Store in DB: `{ code, userId, clientId, redirectUri, codeChallenge, codeChallengeMethod: 'S256', expiresAt: now + 5min, used: false }`
7. Clear the OAuth session
8. Redirect to `redirectUri?code=AUTH_CODE&state=STATE`

#### `POST /token`
**Body (application/x-www-form-urlencoded):** `grant_type`, `code` OR `refresh_token`, `code_verifier` (for auth code), `client_id`, `redirect_uri`

**Logic for `grant_type=authorization_code`:**
1. Validate all fields with Zod
2. Look up auth code in DB — 400 if not found, expired, or already used
3. Verify `clientId` and `redirectUri` match
4. **PKCE Verification:** `SHA256(code_verifier)` base64url-encoded must equal stored `codeChallenge` — 400 if mismatch
5. Mark auth code as `used: true` immediately
6. Generate JWT access token (RS256, signed with private key):
   - Payload: `{ sub: userId, username, email, jti: cuid(), iat, exp: now + 15min }`
7. Generate refresh token: `crypto.randomBytes(64).toString('hex')`
8. Store hashed refresh token in DB (`argon2.hash(refreshToken)`)
9. Set **two httpOnly cookies**:
   - `access_token`: JWT, `httpOnly`, `secure` (prod only), `sameSite: lax`, `domain: .dnv.com` (prod) or omit domain (dev), `maxAge: 15min`
   - `refresh_token`: raw token, `httpOnly`, `secure` (prod only), `sameSite: lax`, `path: /token` (restrict to refresh endpoint only), `domain: .dnv.com` (prod), `maxAge: 7days`
10. Return `200 { success: true, expiresIn: 900 }`  ← do NOT return token in body

**Logic for `grant_type=refresh_token`:**
1. Read `refresh_token` from cookie (not body)
2. Look up all non-revoked refresh tokens for the client — find by argon2 verify against stored hashes
3. If not found or expired or revoked → 401, clear both cookies
4. **Token rotation:** mark old refresh token as revoked, generate new refresh token, store new hash
5. If old token was already revoked (replay attack) → revoke ALL refresh tokens for that user → 401
6. Generate new JWT access token
7. Set new cookies for both tokens
8. Return `200 { success: true, expiresIn: 900 }`

#### `POST /introspect`
**Purpose:** Called by the API server to validate an access token

**Auth:** Require `Authorization: Bearer <API_SERVER_SECRET>` header — 401 if missing/wrong

**Body:** `{ token: string }`

**Logic:**
1. Verify JWT signature using public key (jose `jwtVerify`)
2. Check `jti` is not in `RevokedJti` table
3. If valid: return `{ active: true, sub, username, email, exp, jti }`
4. If invalid (any reason): return `{ active: false }`

#### `POST /revoke` (logout)
**Logic:**
1. Read `access_token` cookie — if present, decode (don't verify — token may be expired), add `jti` to `RevokedJti` table with `expiresAt` from token
2. Read `refresh_token` cookie — if present, find and revoke in DB
3. Clear both cookies (set expired)
4. Return `200 { success: true }`

#### `GET /health`
Return `{ status: 'ok', timestamp: ISO string }`

---

## PART 4 — API SERVER (`apps/api-server`)

### 4.1 Project Setup
- `package.json`, `tsconfig.json`
- `.env.example`:
  ```
  PORT=3000
  AUTH_SERVER_INTROSPECT_URL=http://localhost:3001/introspect
  AUTH_SERVER_REVOKE_URL=http://localhost:3001/revoke
  API_SERVER_SECRET=<same-secret-as-auth-server>
  ALLOWED_ORIGINS=http://localhost:4200,https://portal.dnv.com
  NODE_ENV=development
  ```

### 4.2 Token Validation Middleware (`validateToken.ts`)

**Strategy: Hybrid — local JWT verification first, introspect as fallback**

```
1. Read access_token from cookie
2. If no cookie → 401
3. Try local JWT verification using cached public key
   - Fetch public key from auth server GET /public-key on startup, cache in memory
   - Use jose importSPKI + jwtVerify
4. If local verification succeeds AND jti not in local revocation cache → attach req.user, next()
5. If local verification fails with TokenExpiredError → call /introspect
6. If introspect returns { active: true } → attach req.user, next()
7. If introspect returns { active: false } → 401
```

Maintain a local in-memory Set of revoked JTIs (populated when logout happens via the API's `/auth/logout` route). This avoids introspect calls for already-logged-out tokens.

### 4.3 Auth Routes (`/auth/`)

#### `POST /auth/refresh`
**Logic:**
1. Forward the `refresh_token` cookie to the auth server's `POST /token` with `grant_type=refresh_token`
2. Pipe the new cookies from auth server response back to the client
3. Return `200 { success: true, expiresIn: 900 }`

#### `POST /auth/logout`
**Logic:**
1. Read `access_token` cookie, decode JWT (without verify), extract `jti`
2. Add `jti` to local revocation cache
3. Forward request to auth server `POST /revoke` (pass both cookies)
4. Clear both cookies on this domain too
5. Return `200 { success: true }`

#### `GET /auth/me`
**Protected route (use validateToken middleware)**
Return `{ user: req.user }` — used by Angular to check session on app load

### 4.4 Example Protected Routes
Generate a sample resource router at `/api/resources` with:
- `GET /api/resources` — returns mock list of resources
- `GET /api/resources/:id` — returns single mock resource

All routes protected by `validateToken` middleware.

### 4.5 CORS Configuration
```
origin: ALLOWED_ORIGINS from env (array)
credentials: true
methods: GET, POST, PUT, DELETE, OPTIONS
allowedHeaders: Content-Type, Authorization, X-XSRF-Token
```

---

## PART 5 — ANGULAR UI (`apps/ui`)

### 5.1 Project Setup
- Angular 21 project, standalone, no NgModules
- `angular.json`, `tsconfig.json`
- Environment files for dev and prod:
  - `environment.ts`: `{ apiUrl: 'http://localhost:3000', authServerUrl: 'http://localhost:3001', production: false }`
  - `environment.prod.ts`: `{ apiUrl: 'https://portal.api.dnv.com', authServerUrl: 'https://auth.dnv.com', production: true }`

### 5.2 App Structure
```
src/
├── app/
│   ├── app.config.ts              # provideRouter, provideHttpClient, interceptors
│   ├── app.routes.ts              # root routes
│   ├── core/
│   │   ├── auth/
│   │   │   ├── auth.store.ts      # NgRx Signal Store
│   │   │   ├── auth.service.ts    # HTTP calls
│   │   │   ├── auth.guard.ts      # functional route guard
│   │   │   └── auth.interceptor.ts # HTTP interceptor
│   │   └── session/
│   │       └── session.service.ts  # activity tracking + timer logic
│   ├── features/
│   │   ├── auth/
│   │   │   ├── callback/
│   │   │   │   └── callback.component.ts  # handles /auth/callback
│   │   │   └── logout/
│   │   │       └── logout.component.ts
│   │   └── dashboard/
│   │       └── dashboard.component.ts     # example protected page
│   └── shared/
│       └── components/
│           └── session-expiry-dialog/
│               └── session-expiry-dialog.component.ts
```

### 5.3 Auth Store (`auth.store.ts`)

Use `@ngrx/signals` `signalStore`:

```typescript
// State shape
interface AuthState {
  user: { id: string; username: string; email: string } | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  tokenExpiresAt: number | null;   // Unix timestamp ms
}

// Methods to implement:
// - checkSession() → calls GET /auth/me, sets user + isAuthenticated
// - initiateLogin() → builds PKCE params, stores code_verifier in sessionStorage, redirects to auth server
// - handleCallback(code, state) → calls POST /auth/refresh (no — reads from cookie flow, just calls /auth/me)
// - refresh() → calls POST /auth/refresh
// - logout() → calls POST /auth/logout, clears state
```

**PKCE generation in `initiateLogin()`:**
```
1. Generate code_verifier: crypto.getRandomValues(Uint8Array(32)) → base64url encode
2. Generate code_challenge: SHA-256(code_verifier) → base64url encode (use SubtleCrypto API)
3. Generate state: crypto.getRandomValues(Uint8Array(16)) → hex
4. Store in sessionStorage: { codeVerifier, state }
5. Build URL: authServerUrl + /authorize?client_id=angular-ui&redirect_uri=...&response_type=code&code_challenge=...&code_challenge_method=S256&state=...
6. window.location.href = builtUrl
```

### 5.4 Session Service (`session.service.ts`)

This is the most critical service. Implement with Angular Signals and `inject()`:

**Two independent timers:**

**Timer 1 — Proactive Token Refresh**
```
- Accepts tokenExpiresAt timestamp from auth store
- Calculates timeUntilRefresh = (tokenExpiresAt - now) - 120_000ms  (refresh 2min before expiry)
- Sets a setTimeout for timeUntilRefresh
- On fire: checks if user was active in the last refresh window
  - If active → call authStore.refresh() silently, reset timer with new expiry
  - If inactive → do nothing (let token expire, reactive interceptor handles it)
- Clears timer on logout
```

**Timer 2 — Inactivity Session Timer**
```
- INACTIVITY_THRESHOLD = 30 minutes
- lastActiveAt = signal<number>(Date.now())
- Listen to window events: mousemove, keydown, click, scroll, touchstart
  - Use a single debounced handler (debounce 5 seconds) that sets lastActiveAt = Date.now()
- setInterval every 30 seconds:
  - idleTime = Date.now() - lastActiveAt()
  - If idleTime > INACTIVITY_THRESHOLD - 120_000 (28 min): set showWarning = signal(true)
  - If idleTime > INACTIVITY_THRESHOLD: call authStore.logout() automatically
- showWarning signal is read by SessionExpiryDialogComponent
- countdownSeconds signal: when showWarning is true, count down from 120 to 0
- "Stay logged in" action: call authStore.refresh(), reset lastActiveAt, set showWarning = false
```

### 5.5 HTTP Interceptor (`auth.interceptor.ts`)

Implement as a **functional interceptor** using `HttpInterceptorFn`:

```typescript
// Logic:
// 1. Clone request with withCredentials: true — always
// 2. Pass request through
// 3. catchError on 401:
//    a. Check if a refresh is already in progress (use a module-level flag + pending queue)
//    b. If not refreshing: set refreshing = true, call POST /auth/refresh
//       - On success: retry all queued requests, retry current request
//       - On failure (refresh also 401): call authStore.logout(), redirect to login
//    c. If already refreshing: add current request to pending queue, wait for refresh to complete

// Implement pending queue using a Subject or a Promise-based queue
// Do NOT use BehaviorSubject for the refresh lock — use a simple module-level boolean + array of resolvers
```

### 5.6 Callback Component (`callback.component.ts`)

```typescript
// On init:
// 1. Read ?code and ?state from ActivatedRoute queryParams
// 2. Read stored { codeVerifier, state } from sessionStorage
// 3. Validate state matches — if not, navigate to /error
// 4. Call authService.exchangeCode(code, codeVerifier)
//    - POST /token on auth server with { grant_type: authorization_code, code, code_verifier, client_id, redirect_uri }
// 5. On success: call authStore.checkSession() to load user
// 6. Navigate to the originally requested URL (stored in sessionStorage as 'returnUrl') or '/dashboard'
// 7. While processing: show a loading spinner
// 8. On error: show error message
```

### 5.7 Auth Guard (`auth.guard.ts`)

Functional guard using `inject()`:

```typescript
export const authGuard: CanActivateFn = (route, state) => {
  // 1. Inject authStore
  // 2. If authStore.isAuthenticated() → return true
  // 3. Try authStore.checkSession() — it calls /auth/me
  //    - If succeeds → return true
  //    - If fails → store state.url in sessionStorage as 'returnUrl'
  //               → authStore.initiateLogin()
  //               → return false
}
```

### 5.8 Routes (`app.routes.ts`)

```typescript
[
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  { path: 'auth/callback', component: CallbackComponent },
  { path: 'auth/logout', component: LogoutComponent },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard]
  },
  { path: '**', redirectTo: '/dashboard' }
]
```

### 5.9 Session Expiry Dialog Component

Standalone component using Angular Signals:
- Reads `showWarning` and `countdownSeconds` from injected SessionService
- Shows overlay modal: "Your session is about to expire in X seconds"
- Two buttons: "Stay logged in" and "Log out"
- "Stay logged in" → calls `sessionService.stayLoggedIn()`
- "Log out" → calls `authStore.logout()`
- Renders conditionally based on `showWarning` signal using `@if`

---

## PART 6 — DOCKER COMPOSE (Local Development)

Generate `docker-compose.yml` with:

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: oauthdev
      POSTGRES_PASSWORD: oauthdev
      POSTGRES_DB: oauthdev
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  auth-server:
    build: ./apps/auth-server
    ports:
      - "3001:3001"
    depends_on: [postgres]
    environment:
      DATABASE_URL: postgresql://oauthdev:oauthdev@postgres:5432/oauthdev

  api-server:
    build: ./apps/api-server
    ports:
      - "3000:3000"
    depends_on: [auth-server]

  ui:
    build: ./apps/ui
    ports:
      - "4200:80"
    depends_on: [api-server]

volumes:
  postgres_data:
```

---

## PART 7 — CROSS-CUTTING REQUIREMENTS

Apply these requirements across all generated code:

### Security
- Never log passwords, tokens, or cookie values
- All user inputs validated with Zod (backend) or Angular Validators (frontend)
- Auth codes are single-use — mark `used: true` before issuing tokens (not after)
- Refresh token rotation with replay attack detection — if revoked token used again, revoke entire family
- Rate limit login and token endpoints
- All cookies: `httpOnly: true`, `secure: true` in production, `sameSite: 'lax'`
- Cookie domain: `.dnv.com` in production, no domain set in development (localhost)
- CSRF: Angular sends `X-XSRF-Token` header; API validates it (use Angular's built-in XSRF support with `withXsrfConfiguration`)

### TypeScript
- Strict mode everywhere: `"strict": true` in all tsconfigs
- No `any` types — use `unknown` and narrow
- All async functions properly typed with return types
- Use `satisfies` operator where appropriate

### Error Handling
- All Express routes wrapped in async error handler (use `express-async-errors` package)
- Consistent error response format: `{ error: string, message: string, statusCode: number }`
- Angular: all HTTP errors caught in interceptor or store, never unhandled

### Environment Handling
- Never hardcode secrets or URLs
- All config read from environment variables
- Provide `.env.example` for all services

### Code Style
- Use `async/await` — no raw Promise chains
- Named exports only (no default exports except Angular components)
- Each file has a single responsibility
- Group imports: external packages, then internal modules

---

## GENERATION ORDER

Generate code in this exact order to avoid forward-reference issues:

1. Root `package.json` + `tsconfig.base.json` + `docker-compose.yml`
2. `packages/shared-types/`
3. `apps/auth-server/` — prisma schema first, then seed, then server code
4. `apps/api-server/`
5. `apps/ui/` — app config first, then store, then services, then components

After generating each part, confirm the interfaces align with `shared-types` before proceeding.

---

## MIGRATION TO AZURE AD / VERACITY ID

This architecture supports easy migration to enterprise identity providers (Azure AD, Veracity ID, etc.) by modifying ONLY the auth server:

**What stays the same:**
- Angular app code (no changes needed)
- Cookie-based token delivery
- API server validation logic
- Session management & timers
- All frontend workflows

**What changes (auth-server only):**
1. Replace custom `/login` + user database with identity provider redirect:
   ```typescript
   // Instead of rendering login form, redirect to Azure AD:
   GET /authorize → build Azure AD authorize URL → redirect user
   ```

2. Modify `/token` endpoint to exchange code with identity provider:
   ```typescript
   POST /token → exchange code with Azure AD → validate response → issue OWN cookies
   ```

3. Update token validation to use provider's JWKS endpoint or introspect endpoint

**Environment change:**
```typescript
// auth-server/.env
IDENTITY_PROVIDER=azure-ad  # or 'custom' or 'veracity'
AZURE_AD_TENANT_ID=...
AZURE_AD_CLIENT_ID=...
AZURE_AD_CLIENT_SECRET=...
```

**Frontend change:** Just update `authServerUrl` in environment.ts - everything else works as-is because cookies are automatically attached with `withCredentials: true`.

---

## FINAL CHECKLIST

Before considering generation complete, verify:

- [ ] PKCE `code_verifier` never sent to auth server except in `/token` exchange
- [ ] `code_verifier` stored in `sessionStorage` (not `localStorage`) and deleted after use
- [ ] Auth codes expire in 5 minutes and are single-use
- [ ] Refresh token is hashed in DB — raw value only ever in the httpOnly cookie
- [ ] JWT signed with RS256 (asymmetric) — private key only on auth server, public key shared
- [ ] API server caches public key on startup, does not fetch per request
- [ ] Refresh token cookie path is restricted to `/token` on auth server and `/auth/refresh` on API
- [ ] Session expiry dialog appears at 28 minutes idle, auto-logout at 30 minutes
- [ ] Proactive token refresh fires 2 minutes before expiry — only if user was active
- [ ] HTTP interceptor refresh lock prevents duplicate refresh calls
- [ ] `withCredentials: true` on all Angular HTTP requests
- [ ] `state` parameter validated in callback component before proceeding
- [ ] `returnUrl` respected after login redirect
- [ ] All three services start cleanly with `docker-compose up`

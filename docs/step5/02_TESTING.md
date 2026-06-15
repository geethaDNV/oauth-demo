# Testing the Angular Frontend

## Overview

This guide covers testing the Angular frontend authentication and session management features.

## Local Development Testing

### Prerequisites
1. Auth server running on port 3001
2. API server running on port 3000
3. PostgreSQL database seeded with test data

### Start the Frontend
```bash
cd apps/fe
npm run dev
```

Access at: http://localhost:4200

## Manual Testing Scenarios

### 1. Login Flow

**Test: Successful Login**
```
1. Navigate to http://localhost:4200/dashboard
2. Not authenticated → redirected to auth server
3. Login with: testuser / Password123!
4. Redirected back to /auth/callback
5. Then redirected to /dashboard
6. User info displayed
```

**Expected:**
- ✓ Return URL stored and respected
- ✓ PKCE params in sessionStorage during flow
- ✓ State parameter validated
- ✓ Token expiry displayed
- ✓ Last active time tracked

**Test: Invalid Credentials**
```
1. Navigate to /dashboard
2. Login with invalid credentials
3. Error message displayed
4. Can retry login
```

**Expected:**
- ✓ Error message from auth server shown
- ✓ Stays on login page
- ✓ Can retry

### 2. PKCE Verification

**Test: PKCE Parameters**
```
1. Open browser DevTools → Application → Session Storage
2. Click login
3. Before redirecting back, check sessionStorage
4. Should see: oauth_pkce_params
5. Contains: codeVerifier, codeChallenge, state
6. After callback, sessionStorage cleared
```

**Expected:**
- ✓ code_verifier: 43+ character base64url string
- ✓ code_challenge: 43 character base64url string (SHA-256 hash)
- ✓ state: 32 character hex string
- ✓ Cleared after successful callback

**Test: State Validation**
```
1. Login normally
2. Manually tamper with callback URL state parameter
3. Error: "State parameter mismatch"
```

**Expected:**
- ✓ CSRF protection working
- ✓ Cannot proceed with mismatched state

### 3. Session Management

**Test: Token Expiry Display**
```
1. Login and reach dashboard
2. Watch "Token Expires" countdown
3. Should show: "14m 59s", "14m 58s", etc.
4. Counts down from 15 minutes
```

**Expected:**
- ✓ Real-time countdown
- ✓ Updates every second

**Test: Last Active Tracking**
```
1. Login and reach dashboard
2. Stay completely inactive (don't move mouse)
3. Watch "Last Active" value increase
4. Move mouse → should reset to "0s ago"
```

**Expected:**
- ✓ Tracks inactivity
- ✓ Resets on any activity (mouse, keyboard, scroll)

### 4. Proactive Token Refresh

**Test: Active User Refresh**
```
1. Login and reach dashboard
2. Stay active (move mouse occasionally)
3. After 13 minutes, watch Network tab
4. Should see POST to /auth/refresh
5. Token expiry resets to 15 minutes
```

**Expected:**
- ✓ Refresh happens at 13 minutes (2 min before expiry)
- ✓ No user interruption
- ✓ Token countdown resets
- ✓ User stays on dashboard

**Test: Inactive User No Refresh**
```
1. Login and reach dashboard
2. DO NOT move mouse or interact
3. After 13 minutes, watch Network tab
4. Should NOT see refresh call
5. Token expires at 15 minutes
6. Next API call returns 401
7. Interceptor refreshes reactively
```

**Expected:**
- ✓ No proactive refresh when inactive
- ✓ Token allowed to expire
- ✓ Reactive refresh on next request

### 5. Reactive Token Refresh (401 Handler)

**Test: Automatic Refresh on 401**
```
1. Login to dashboard
2. Wait for token to expire (15+ minutes) OR
   Delete access_token cookie in DevTools
3. Click "Refresh Token" button
4. Watch Network tab:
   - Initial request returns 401
   - Automatic POST to /auth/refresh
   - Original request retried
5. Success
```

**Expected:**
- ✓ Interceptor catches 401
- ✓ Calls refresh endpoint
- ✓ Retries original request
- ✓ User sees no error

**Test: Multiple 401s During Refresh**
```
1. Setup: Delay /auth/refresh response (use network throttling)
2. Delete access_token cookie
3. Quickly click multiple buttons that make API calls
4. Watch Network tab:
   - Multiple requests fail with 401
   - Only ONE refresh call made
   - All requests queued and retried after refresh
```

**Expected:**
- ✓ Refresh lock prevents duplicate refreshes
- ✓ All requests queued
- ✓ All retried after successful refresh

### 6. Inactivity Warning & Logout

**Test: Warning Dialog Appearance**
```
1. Login to dashboard
2. DO NOT interact for 28 minutes
3. Warning dialog appears
4. Shows countdown from 120 seconds
5. Shows pulsing warning icon
```

**Expected:**
- ✓ Dialog appears at exactly 28 minutes
- ✓ Countdown accurate
- ✓ Visual warning clear

**Test: Stay Logged In**
```
1. Wait for warning dialog (28 min)
2. Click "Stay Logged In"
3. Dialog closes
4. POST to /auth/refresh in Network tab
5. Token refreshed
6. Last Active resets
```

**Expected:**
- ✓ Dialog dismisses
- ✓ Token refreshed
- ✓ Inactivity timer reset
- ✓ Can continue working

**Test: Auto-Logout on Countdown End**
```
1. Wait for warning dialog (28 min)
2. DO NOT click anything
3. Watch countdown reach 0
4. Automatically logged out
5. Redirected to /auth/logout
```

**Expected:**
- ✓ Auto-logout at 0 seconds
- ✓ Tokens revoked
- ✓ Session ended
- ✓ Logout confirmation shown

**Test: Activity Dismisses Warning**
```
1. Wait for warning dialog (28 min)
2. Move mouse or press key
3. Dialog automatically closes
4. No logout
```

**Expected:**
- ✓ Activity detected
- ✓ Dialog dismissed
- ✓ Timer reset

### 7. Manual Logout

**Test: Logout Button**
```
1. Login to dashboard
2. Click "Sign Out" button
3. Network tab shows POST to /auth/logout
4. Redirected to /auth/logout
5. Confirmation message shown
6. Cookies cleared
```

**Expected:**
- ✓ Logout endpoint called
- ✓ Tokens revoked server-side
- ✓ Cookies cleared
- ✓ Cannot access dashboard anymore

### 8. Protected Routes

**Test: Direct Access When Logged Out**
```
1. Ensure logged out
2. Navigate to http://localhost:4200/dashboard
3. Redirected to auth server login
4. After login, redirected back to dashboard
```

**Expected:**
- ✓ Cannot access dashboard when logged out
- ✓ Return URL preserved
- ✓ Redirected to original destination after login

### 9. Session Persistence

**Test: Page Refresh**
```
1. Login to dashboard
2. Press F5 or Ctrl+R to reload page
3. Still logged in
4. User info still displayed
```

**Expected:**
- ✓ Session persists across refreshes
- ✓ Cookies still valid
- ✓ User data reloaded

**Test: New Tab**
```
1. Login to dashboard in Tab A
2. Open new Tab B → navigate to http://localhost:4200/dashboard
3. Should see dashboard immediately (no login)
```

**Expected:**
- ✓ Session shared across tabs (same domain)
- ✓ Cookies shared

### 10. Error Handling

**Test: Network Failure During Login**
```
1. Stop auth server
2. Try to login
3. Error shown
```

**Expected:**
- ✓ Graceful error message
- ✓ Can retry when server back

**Test: Refresh Failure**
```
1. Login
2. Stop API server
3. Wait 13 minutes for refresh attempt
4. Refresh fails
5. Logged out automatically
```

**Expected:**
- ✓ Failed refresh detected
- ✓ User logged out
- ✓ Cannot access protected routes

## Browser DevTools Inspection

### Network Tab
Monitor these requests:
- `GET /authorize` → Auth server (redirect)
- `POST /token` → Auth server (code exchange)
- `GET /auth/me` → API server (session check)
- `POST /auth/refresh` → API server (token refresh)
- `POST /auth/logout` → API server (logout)

### Application Tab
Check storage:
- **Session Storage**: `oauth_pkce_params` (during login only)
- **Session Storage**: `returnUrl` (when redirected to login)
- **Cookies**: `access_token`, `refresh_token` (httpOnly, not visible)

### Console Tab
Should be clean (no errors in normal flow)

## Testing Timers

### Fast Testing (Modify Constants)

For faster testing, temporarily modify `session.service.ts`:

```typescript
// BEFORE (production values)
private readonly INACTIVITY_THRESHOLD = 30 * 60 * 1000; // 30 minutes
private readonly WARNING_THRESHOLD = 28 * 60 * 1000; // 28 minutes
private readonly TOKEN_REFRESH_BUFFER = 2 * 60 * 1000; // 2 minutes

// AFTER (testing values)
private readonly INACTIVITY_THRESHOLD = 2 * 60 * 1000; // 2 minutes
private readonly WARNING_THRESHOLD = 1.5 * 60 * 1000; // 1.5 minutes
private readonly TOKEN_REFRESH_BUFFER = 10 * 1000; // 10 seconds
```

**Restore production values before committing!**

### Timer Test Scenarios

With modified constants:
1. Login
2. Stay active → token refreshes after ~50 seconds
3. Stay inactive for 1.5 minutes → warning appears
4. Wait 30 more seconds → auto-logout

## Automated Testing (Future)

### Unit Tests with Vitest
```bash
npm run test
```

Test files to create:
- `auth.store.spec.ts`
- `auth.service.spec.ts`
- `auth.guard.spec.ts`
- `auth.interceptor.spec.ts`
- `session.service.spec.ts`

### E2E Tests with Playwright
```bash
npm run e2e
```

Scenarios:
- Complete login flow
- Token refresh
- Inactivity logout
- Protected route access

## Common Issues

See [04_TROUBLESHOOTING.md](./04_TROUBLESHOOTING.md) for debugging help.

## Next Steps

1. Test each scenario above
2. Review [03_SECURITY.md](./03_SECURITY.md) for security validation
3. Set up automated tests

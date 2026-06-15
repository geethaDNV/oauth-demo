# Troubleshooting Guide

## Common Issues and Solutions

### Login Issues

#### Issue: "State parameter mismatch" error
**Symptoms:**
- Error on callback page
- Cannot complete login

**Causes:**
1. sessionStorage cleared during redirect
2. Multiple login attempts in different tabs
3. Browser privacy settings blocking storage

**Solutions:**
```typescript
// Check sessionStorage
console.log(sessionStorage.getItem('oauth_pkce_params'));

// Should contain: { codeVerifier, codeChallenge, state }
// If null → storage was cleared
```

**Fix:**
1. Don't open multiple login windows
2. Disable browser extensions that clear storage
3. Check browser privacy settings
4. Clear sessionStorage and retry

#### Issue: Infinite redirect loop
**Symptoms:**
- Keeps redirecting between app and auth server
- Never completes login

**Causes:**
1. Auth server not setting cookies
2. CORS misconfigured
3. Cookie domain mismatch

**Debug:**
```bash
# Check Network tab → Response headers
# Should see: Set-Cookie: access_token=...; HttpOnly; Secure

# Check CORS
# Response should have: Access-Control-Allow-Credentials: true
```

**Solutions:**
1. Verify `withCredentials: true` in HTTP calls
2. Check CORS `credentials: true` on server
3. Verify cookie domain matches (localhost vs 127.0.0.1)

#### Issue: Login works but dashboard shows "Not authenticated"
**Symptoms:**
- Login succeeds
- Redirected to dashboard
- Shows "Not authenticated" or redirects back

**Causes:**
1. Session check fails
2. Cookies not sent with requests
3. API server not receiving cookies

**Debug:**
```typescript
// In browser console
document.cookie  // Should show cookies (if not httpOnly)

// In Network tab
// GET /auth/me request should have Cookie header
// If no Cookie header → withCredentials issue
```

**Solutions:**
1. Verify `withCredentials: true` in all HTTP requests
2. Check interceptor is applied globally
3. Verify API server accepts credentials

### Token Refresh Issues

#### Issue: Token not refreshing proactively
**Symptoms:**
- Token expires after 15 minutes
- No refresh call at 13 minutes
- 401 errors after expiry

**Causes:**
1. User inactive (by design - only refreshes if active)
2. Timer not starting
3. tokenExpiresAt not set

**Debug:**
```typescript
// In browser console (on dashboard)
const authStore = inject(AuthStore);
console.log(authStore.tokenExpiresAt());  // Should be timestamp

const sessionService = inject(SessionService);
console.log(sessionService.lastActiveAt());  // Should update on activity
```

**Solutions:**
1. Verify user activity (move mouse)
2. Check `tokenExpiresAt` is set in store
3. Verify timer logic in session service

#### Issue: Refresh loop (keeps refreshing)
**Symptoms:**
- POST /auth/refresh called repeatedly
- Never stops

**Causes:**
1. Refresh response doesn't update `tokenExpiresAt`
2. Refresh fails but retries infinitely

**Debug:**
```typescript
// Check refresh response
// Should return: { success: true, expiresIn: 900 }
```

**Solutions:**
1. Verify refresh endpoint returns correct response
2. Check auth store updates `tokenExpiresAt` on refresh
3. Add error handling to break refresh loop

#### Issue: 401 errors not triggering refresh
**Symptoms:**
- API call returns 401
- No refresh attempt
- User logged out immediately

**Causes:**
1. Interceptor not catching 401
2. Refresh already failed
3. URL excluded from interceptor

**Debug:**
```typescript
// Check interceptor logic
if (req.url.includes('/auth/me') || req.url.includes('/auth/refresh')) {
  return throwError(() => error);  // Don't retry auth endpoints
}
```

**Solutions:**
1. Verify interceptor is registered in `app.config.ts`
2. Check error response status code
3. Ensure API returns proper 401 (not 403)

### Session Management Issues

#### Issue: Inactivity warning doesn't appear
**Symptoms:**
- Inactive for 28+ minutes
- No warning dialog
- Either auto-logout or nothing happens

**Causes:**
1. Session service not initialized
2. Timer thresholds misconfigured
3. Component not subscribed to signal

**Debug:**
```typescript
// In browser console
const sessionService = inject(SessionService);
console.log(sessionService.showWarning());  // Should be true after 28 min
console.log(sessionService.lastActiveAt());  // Check activity timestamp

// Calculate idle time
const idleTime = Date.now() - sessionService.lastActiveAt();
console.log('Idle for:', Math.floor(idleTime / 60000), 'minutes');
```

**Solutions:**
1. Verify session service is injected in dashboard
2. Check timer intervals are running
3. Verify dialog component subscribes to `showWarning` signal

#### Issue: Activity not resetting timer
**Symptoms:**
- Moving mouse doesn't update lastActiveAt
- Warning appears even when active

**Causes:**
1. Event listeners not attached
2. Debounce time too long
3. Activity events not firing

**Debug:**
```typescript
// Add console.log to activity handler
fromEvent(window, 'mousemove')
  .pipe(debounceTime(5000))
  .subscribe(() => {
    console.log('Activity detected!');  // Should log on mouse move
    this.lastActiveAt.set(Date.now());
  });
```

**Solutions:**
1. Verify event listeners initialized in constructor
2. Check `takeUntilDestroyed` not destroying too early
3. Test with different event types (click, keypress)

#### Issue: Countdown not accurate
**Symptoms:**
- Countdown shows wrong time
- Doesn't reach 0
- Jumps values

**Causes:**
1. Multiple countdown intervals running
2. Interval not cleared properly
3. Countdown math incorrect

**Debug:**
```typescript
// Check interval handle
console.log(this.countdownInterval);  // Should not be null when counting

// Check countdown value
console.log(this.countdownSeconds());  // Should decrease by 1 every second
```

**Solutions:**
1. Clear interval before starting new one
2. Verify `stopCountdown()` clears interval
3. Check countdown decrements correctly

### PKCE Issues

#### Issue: "PKCE verification failed" on token exchange
**Symptoms:**
- Callback succeeds (has code)
- Token exchange fails with 400
- Error: "PKCE verification failed"

**Causes:**
1. code_verifier doesn't match code_challenge
2. Encoding mismatch (base64 vs base64url)
3. code_verifier lost from sessionStorage

**Debug:**
```typescript
// Before redirect, log PKCE params
const pkceParams = await this.generatePkceParams();
console.log('Verifier:', pkceParams.codeVerifier);
console.log('Challenge:', pkceParams.codeChallenge);

// On callback, check they exist
const stored = sessionStorage.getItem('oauth_pkce_params');
console.log('Stored:', stored);
```

**Solutions:**
1. Verify base64url encoding (not base64)
2. Check sessionStorage not cleared during redirect
3. Ensure verifier sent in token exchange request

#### Issue: Code challenge doesn't match server
**Symptoms:**
- Server logs: "Code challenge mismatch"
- Client logs: Challenge looks correct

**Causes:**
1. Different SHA-256 implementation
2. Different encoding
3. Character encoding issue

**Debug:**
```typescript
// Test PKCE generation manually
const verifier = 'test_verifier_12345678901234567890123456789012';
const encoder = new TextEncoder();
const data = encoder.encode(verifier);
const hash = await crypto.subtle.digest('SHA-256', data);
const challenge = base64UrlEncode(new Uint8Array(hash));

console.log('Challenge:', challenge);
// Should match server's SHA-256(verifier) output
```

**Solutions:**
1. Use same SHA-256 library on client and server
2. Verify base64url encoding (no +, /, or =)
3. Test with known test vectors

### Cookie Issues

#### Issue: Cookies not being set
**Symptoms:**
- Login succeeds
- No cookies in browser
- Subsequent requests fail with 401

**Causes:**
1. Server not sending Set-Cookie headers
2. Browser blocking third-party cookies
3. CORS credentials not enabled

**Debug:**
```bash
# Check Response headers in Network tab
Set-Cookie: access_token=...; HttpOnly; Secure; SameSite=Lax

# Should see both cookies:
# - access_token
# - refresh_token
```

**Solutions:**
1. Verify server sets cookies correctly
2. Enable third-party cookies (for localhost testing)
3. Check CORS `credentials: true`

#### Issue: Cookies not sent with requests
**Symptoms:**
- Cookies visible in DevTools
- Not sent with API requests
- API returns 401

**Causes:**
1. `withCredentials: false`
2. Domain mismatch
3. CORS headers missing

**Debug:**
```typescript
// Check request headers in Network tab
Cookie: access_token=...; refresh_token=...

// If missing → withCredentials issue
```

**Solutions:**
1. Add `withCredentials: true` to all HTTP calls
2. Use interceptor to add globally
3. Verify API server accepts credentials

#### Issue: "SameSite" cookie warnings
**Symptoms:**
- Console warnings about SameSite
- Cookies may not work correctly

**Causes:**
1. Missing SameSite attribute
2. Using SameSite=None without Secure
3. Cross-site request

**Solutions:**
```typescript
// Server-side cookie config
res.cookie('access_token', jwt, {
  httpOnly: true,
  secure: true,        // Required for SameSite=None
  sameSite: 'lax',    // Or 'strict' / 'none'
});
```

### Performance Issues

#### Issue: App slow to load
**Symptoms:**
- Blank screen for several seconds
- Session check taking too long

**Causes:**
1. Auth check blocking render
2. Multiple concurrent checks
3. Network latency

**Solutions:**
1. Show loading indicator during check
2. Implement timeout on session check
3. Cache session check result briefly

#### Issue: Too many refresh calls
**Symptoms:**
- Multiple POST /auth/refresh in short time
- Network tab flooded with requests

**Causes:**
1. Refresh lock not working
2. Multiple components calling refresh
3. Timer firing multiple times

**Debug:**
```typescript
// Check refresh lock
console.log('Is refreshing:', isRefreshing);
console.log('Pending requests:', pendingRequests.length);
```

**Solutions:**
1. Verify refresh lock implementation
2. Use single auth store instance
3. Clear timers properly

### Browser Compatibility

#### Issue: Works in Chrome, not Safari
**Symptoms:**
- Chrome works perfectly
- Safari shows errors or blank page

**Causes:**
1. Safari stricter third-party cookie policy
2. Different crypto.subtle implementation
3. sessionStorage differences

**Solutions:**
1. Test with Safari's privacy settings
2. Use polyfills for crypto if needed
3. Test thoroughly in target browsers

#### Issue: Works locally, not in production
**Symptoms:**
- localhost works
- Production domain fails

**Causes:**
1. HTTPS not configured
2. Cookie domain mismatch
3. CORS not allowing production domain

**Debug:**
```typescript
// Check environment config
console.log(environment);
// Should show production URLs

// Check cookies
console.log(document.cookie);
// Domain should match
```

**Solutions:**
1. Enable HTTPS in production
2. Configure cookie domain correctly
3. Update CORS allowed origins

## Debugging Checklist

When things aren't working:

1. **Check Browser Console**
   - Any errors?
   - Network requests succeeding?

2. **Check Network Tab**
   - /authorize redirect working?
   - /token exchange successful?
   - /auth/me returning user?
   - Cookies being set?
   - Cookies being sent?

3. **Check Application Tab**
   - sessionStorage has PKCE params during login?
   - sessionStorage cleared after callback?

4. **Check Auth Store State**
   ```typescript
   const authStore = inject(AuthStore);
   console.log({
     isAuthenticated: authStore.isAuthenticated(),
     user: authStore.user(),
     tokenExpiresAt: authStore.tokenExpiresAt(),
     error: authStore.error(),
   });
   ```

5. **Check Session Service State**
   ```typescript
   const sessionService = inject(SessionService);
   console.log({
     lastActiveAt: sessionService.lastActiveAt(),
     showWarning: sessionService.showWarning(),
     countdownSeconds: sessionService.countdownSeconds(),
   });
   ```

## Getting Help

### Log Files
When reporting issues, provide:
1. Browser console output
2. Network tab HAR export
3. Steps to reproduce
4. Expected vs actual behavior

### Common Log Locations
- Browser DevTools Console
- Network tab
- Application tab → Storage

### Support Resources
- GitHub Issues
- Internal documentation
- Security team (for auth issues)

## Next Steps

1. If issue persists, check [01_GETTING_STARTED.md](./01_GETTING_STARTED.md)
2. Review [03_SECURITY.md](./03_SECURITY.md) for security-related issues
3. Consult auth-server and api-server docs for backend issues

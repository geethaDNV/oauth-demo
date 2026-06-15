# Security Best Practices

## Overview

This document covers security considerations for the Angular frontend implementation of OAuth 2.0 with PKCE.

## PKCE Security

### Code Verifier
✓ **Generated client-side only** - never sent to server until token exchange  
✓ **Cryptographically random** - 32 bytes from `crypto.getRandomValues()`  
✓ **Base64url encoded** - per RFC 4648  
✓ **Stored in sessionStorage** - cleared immediately after use  
✓ **Never logged** - not in console, network logs, or error messages  

### Code Challenge
✓ **SHA-256 hash** of code verifier  
✓ **Base64url encoded** output  
✓ **Sent to auth server** in authorize request  
✓ **Verified on token exchange** - server computes `SHA256(code_verifier)` and compares  

### Verification
```typescript
// Auth server verification (for reference)
const receivedChallenge = storedAuthCode.codeChallenge;
const computedChallenge = base64url(SHA256(receivedVerifier));
if (receivedChallenge !== computedChallenge) {
  return 401; // PKCE verification failed
}
```

## State Parameter Protection

### CSRF Prevention
✓ **Cryptographically random** - 16 bytes  
✓ **Stored in sessionStorage** before redirect  
✓ **Validated on callback** - must match stored value  
✓ **Single use** - cleared after validation  

### Attack Mitigation
```typescript
// Attacker cannot:
// 1. Guess the state (128 bits entropy)
// 2. Reuse an old state (cleared after use)
// 3. Bypass validation (guard prevents callback without state)
```

## Token Storage

### httpOnly Cookies
✓ **Not accessible** to JavaScript (prevents XSS theft)  
✓ **Automatically sent** with requests via `withCredentials: true`  
✓ **Secure flag** in production (HTTPS only)  
✓ **SameSite=Lax** - CSRF protection  
✓ **Domain scoped** - `.dnv.com` in production  

### Why NOT localStorage/sessionStorage?
❌ Accessible to any JavaScript (XSS vulnerability)  
❌ Sent with every request (even non-HTTP)  
❌ No automatic expiry  
❌ No secure flag  

### Cookie Configuration
```typescript
// Auth server sets cookies
res.cookie('access_token', jwt, {
  httpOnly: true,           // Not accessible to JS
  secure: isProduction,     // HTTPS only in prod
  sameSite: 'lax',         // CSRF protection
  domain: isProduction ? '.dnv.com' : undefined,
  maxAge: 15 * 60 * 1000,  // 15 minutes
  path: '/',
});
```

## Session Management Security

### Inactivity Timeout
✓ **30-minute threshold** - industry standard  
✓ **Client-side enforcement** - session service  
✓ **Server-side enforcement** - token expiry  
✓ **Warning at 28 minutes** - user-friendly  
✓ **Automatic logout** - no exceptions  

### Activity Tracking
✓ **Multiple event types** - mouse, keyboard, touch, scroll  
✓ **Debounced** - 5-second window prevents spam  
✓ **Resets on any activity** - comprehensive detection  

### Attack Prevention
```typescript
// Prevents:
// 1. Session hijacking after user leaves
// 2. Shoulder surfing attacks
// 3. Abandoned session exploitation
```

## Token Refresh Security

### Proactive Refresh
✓ **Activity-based** - only if user active  
✓ **Timed correctly** - 2 minutes before expiry  
✓ **Silent operation** - no user interruption  

### Reactive Refresh
✓ **Refresh lock** - prevents race conditions  
✓ **Request queueing** - no duplicate refreshes  
✓ **Failure handling** - logout on refresh failure  

### Refresh Token Rotation
✓ **Server-side rotation** - new token issued on each refresh  
✓ **Old token revoked** - prevents replay attacks  
✓ **Replay detection** - revokes entire token family if old token reused  

## XSS Prevention

### Content Security Policy (CSP)
Add to `index.html`:
```html
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https:;
  connect-src 'self' http://localhost:3000 http://localhost:3001;
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
">
```

### Input Sanitization
✓ **Angular auto-escapes** - templates prevent XSS  
✓ **No innerHTML** - avoid bypassing security  
✓ **DomSanitizer** - for trusted HTML only  

### Code Practices
```typescript
// GOOD: Angular template (auto-escaped)
<div>{{ user.name }}</div>

// BAD: innerHTML (bypasses security)
<div [innerHTML]="user.name"></div>

// OK: Explicitly sanitized
<div [innerHTML]="sanitizer.sanitize(SecurityContext.HTML, user.name)"></div>
```

## CSRF Protection

### XSRF Token
✓ **Angular built-in** - `withXsrfConfiguration`  
✓ **Cookie name**: `XSRF-TOKEN`  
✓ **Header name**: `X-XSRF-Token`  
✓ **Sent on state-changing requests** - POST, PUT, DELETE  

### SameSite Cookies
✓ **Lax mode** - cookies not sent on cross-site requests  
✓ **Prevents** CSRF attacks from external sites  

### State Parameter
✓ **OAuth-level CSRF** protection  
✓ **Independent** of XSRF token  
✓ **Validates** authorization flow  

## Network Security

### HTTPS Enforcement
Production configuration:
```typescript
// environment.prod.ts
export const environment = {
  production: true,
  apiUrl: 'https://portal.api.dnv.com',      // HTTPS only
  authServerUrl: 'https://auth.dnv.com',     // HTTPS only
};

// Cookies
secure: true,  // HTTPS only
```

### CORS Configuration
```typescript
// API server CORS
{
  origin: ['http://localhost:4200', 'https://portal.dnv.com'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-XSRF-Token'],
}
```

## Logging & Monitoring

### What to Log
✓ Authentication attempts (success/failure)  
✓ Token refresh operations  
✓ Session timeouts  
✓ Logout events  

### What NOT to Log
❌ Passwords  
❌ Tokens (access or refresh)  
❌ Code verifiers  
❌ State parameters  
❌ Cookie values  

### Safe Logging Example
```typescript
// GOOD
console.log('User authenticated', { userId: user.id });

// BAD
console.log('Token received', { token: accessToken });
```

## Error Handling Security

### Error Messages
✓ **Generic messages** to users - don't leak implementation details  
✓ **Detailed logs** server-side - for debugging  
✓ **No stack traces** in production  

```typescript
// User-facing error
this.error = 'Authentication failed. Please try again.';

// Server-side log
logger.error('OAuth callback failed', {
  error: err.message,
  userId: req.user?.id,
  timestamp: new Date().toISOString(),
});
```

### Timing Attacks
✓ **Constant-time comparisons** for sensitive data (server-side)  
✓ **Generic error messages** - don't reveal what failed  

## Session Storage Security

### Temporary Storage Only
✓ **PKCE params** - cleared after callback  
✓ **Return URL** - cleared after redirect  
✓ **Never** store tokens or passwords  

### Storage Clearing
```typescript
// Clear on logout
sessionStorage.removeItem('oauth_pkce_params');
sessionStorage.removeItem('returnUrl');

// Clear on error
sessionStorage.clear();
```

## Dependency Security

### Regular Updates
```bash
# Check for vulnerabilities
npm audit

# Update dependencies
npm update

# Fix vulnerabilities
npm audit fix
```

### Angular Security Advisories
Monitor: https://github.com/angular/angular/security/advisories

## Production Checklist

### Before Deployment
- [ ] Environment variables configured (not hardcoded)
- [ ] HTTPS enforced (no mixed content)
- [ ] Secure cookies enabled (`secure: true`)
- [ ] SameSite cookies configured
- [ ] CORS properly restricted
- [ ] CSP headers configured
- [ ] No console.logs with sensitive data
- [ ] Error messages generic for users
- [ ] npm audit shows no vulnerabilities
- [ ] TypeScript strict mode enabled
- [ ] Refresh token rotation enabled (server-side)
- [ ] Inactivity timeout configured
- [ ] Rate limiting on auth endpoints (server-side)
- [ ] Token expiry times appropriate
- [ ] Revoked token list cleanup job (server-side)

### Runtime Monitoring
- [ ] Failed login attempts tracked
- [ ] Token refresh failures monitored
- [ ] Session timeout events logged
- [ ] Unusual activity patterns detected

## Security Headers (Server-Side)

Add to API server responses:
```typescript
// helmet.js middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  noSniff: true,
  xssFilter: true,
  frameguard: { action: 'deny' },
}));
```

## Incident Response

### If Tokens Compromised
1. Revoke all tokens for affected user
2. Force re-authentication
3. Review access logs
4. Notify user

### If Session Hijacked
1. Invalidate session immediately
2. Revoke all refresh tokens
3. Force password change
4. Audit recent activity

## Testing Security

### Manual Testing
- [ ] PKCE verifier never visible in network logs
- [ ] Cookies have `httpOnly` flag
- [ ] State mismatch prevents login
- [ ] Inactivity timeout enforces logout
- [ ] Refresh failure triggers logout
- [ ] XSS attempts fail (Angular escaping)

### Automated Testing
```typescript
// Example: PKCE validation test
it('should reject callback with mismatched state', async () => {
  const { code } = await initiateLogin();
  const wrongState = 'attacker-state';
  
  const result = await handleCallback(code, wrongState);
  
  expect(result.error).toBe('State parameter mismatch');
});
```

## Security Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OAuth 2.0 Security Best Practices](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-security-topics)
- [PKCE RFC 7636](https://datatracker.ietf.org/doc/html/rfc7636)
- [Angular Security Guide](https://angular.dev/best-practices/security)

## Next Steps

1. Review this checklist before production deployment
2. Set up monitoring for security events
3. Schedule regular security audits
4. Keep dependencies updated

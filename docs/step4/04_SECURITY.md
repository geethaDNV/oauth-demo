# Security Best Practices

This document covers security considerations and hardening recommendations for the API server in production.

## Cookie Security

### HttpOnly Flag

**Status**: ✅ Implemented

All authentication cookies use the `httpOnly` flag:

```typescript
res.cookie('access_token', jwt, {
  httpOnly: true,  // ← Prevents JavaScript access
  // ...
});
```

**Why this matters:**
- ✅ Immune to XSS attacks (JavaScript cannot read cookies)
- ✅ Tokens cannot be stolen via `document.cookie`
- ✅ Follows OWASP best practices

### Secure Flag (Production Only)

**Status**: ⚠️ Partially implemented

In production, enable the `secure` flag:

```typescript
// In production
res.cookie('access_token', jwt, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',  // ← HTTPS only
  // ...
});
```

**Why this matters:**
- ✅ Cookies only sent over HTTPS
- ✅ Prevents man-in-the-middle attacks
- ✅ Required for `.dnv.com` domain cookies

**Action required:**
1. Deploy behind HTTPS termination (NGINX, Azure App Service, etc.)
2. Set `NODE_ENV=production` in environment
3. Test with `https://` URLs

### SameSite Policy

**Status**: ✅ Implemented

All cookies use `sameSite: 'lax'`:

```typescript
res.cookie('access_token', jwt, {
  httpOnly: true,
  sameSite: 'lax',  // ← Protects against CSRF
  // ...
});
```

**Why this matters:**
- ✅ Protects against CSRF attacks
- ✅ Cookies not sent on cross-site POST requests
- ✅ Still allows navigation from external sites

**SameSite options:**
- `strict`: Maximum security, but breaks some flows
- `lax`: **Recommended** - balances security and usability
- `none`: Requires `secure: true`, only for cross-site cookies

### Cookie Domain

**Development:**
```typescript
// Domain omitted (defaults to current domain)
res.cookie('access_token', jwt, {
  httpOnly: true,
  // No domain set
});
```

**Production:**
```typescript
// Set domain for subdomain sharing
res.cookie('access_token', jwt, {
  httpOnly: true,
  domain: '.dnv.com',  // ← Allows portal.dnv.com, api.dnv.com, etc.
});
```

**Security implications:**
- ⚠️ Setting `domain: '.dnv.com'` allows ALL subdomains to access cookies
- ✅ Only set domain if you control all subdomains
- ✅ For single-domain setups, omit domain attribute

### Cookie Paths

**Access token** (available everywhere):
```typescript
res.cookie('access_token', jwt, {
  path: '/',  // ← Available on all routes
});
```

**Refresh token** (restricted path):
```typescript
res.cookie('refresh_token', token, {
  path: '/auth/refresh',  // ← Only sent to refresh endpoint
});
```

**Why this matters:**
- ✅ Limits refresh token exposure
- ✅ Follows principle of least privilege
- ✅ Reduces attack surface

## CORS Security

### Origin Validation

**Status**: ✅ Implemented

```typescript
export const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);  // Allow non-browser clients
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
});
```

**Why this matters:**
- ✅ Only specified origins can make requests
- ✅ Prevents unauthorized frontend apps
- ✅ Logged when blocked

### Credentials Support

**Status**: ✅ Implemented

```typescript
cors({
  credentials: true,  // ← Allows cookies in cross-origin requests
});
```

**Security considerations:**
- ⚠️ `credentials: true` requires specific origin (cannot use `*`)
- ⚠️ Only enable for trusted origins
- ⚠️ Must also set `withCredentials: true` on frontend

### Production Configuration

```bash
# .env (production)
ALLOWED_ORIGINS=https://portal.dnv.com,https://admin.dnv.com
```

**⚠️ Common mistakes:**
- Including `http://` origins in production
- Using `*` wildcard (not allowed with credentials)
- Forgetting to update after domain changes

## API Server Secret

### Purpose

The `API_SERVER_SECRET` authenticates the API server when calling the auth server's introspect endpoint.

```typescript
// API server calls introspect
fetch(introspectUrl, {
  headers: {
    'Authorization': `Bearer ${API_SERVER_SECRET}`,
  },
});
```

### Security Requirements

**Minimum length**: 32 characters

```typescript
// In config validation
apiServerSecret: z.string().min(32),
```

**Generation:**

```bash
# Generate a secure secret
openssl rand -base64 48

# Or
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

**Storage:**

```bash
# ✅ GOOD: Environment variable
API_SERVER_SECRET=generated-secret-here

# ❌ BAD: Hardcoded in code
# ❌ BAD: Committed to git
# ❌ BAD: Shared via email/Slack
```

**Rotation:**

To rotate the secret:
1. Generate new secret
2. Update auth-server `.env`
3. Update api-server `.env`
4. Restart both servers (no downtime if load balanced)

### Threat Model

**What it protects against:**
- ✅ Unauthorized services calling `/introspect`
- ✅ Attackers validating stolen tokens
- ✅ Token farming attacks

**What it doesn't protect against:**
- ❌ Compromised API server (can validate any token)
- ❌ Compromised auth server (can issue any token)

## JWT Security

### Signature Algorithm

**Status**: ✅ RS256 (asymmetric)

```typescript
await jwtVerify(token, publicKey, {
  algorithms: ['RS256'],  // ← Only allow RS256
});
```

**Why RS256:**
- ✅ API server cannot forge tokens (no private key)
- ✅ Public key can be shared safely
- ✅ Industry standard for distributed systems

**⚠️ Never use:**
- HS256 for distributed systems (symmetric key)
- `algorithms: undefined` (allows "none" algorithm attack)

### Token Expiration

**Current TTLs:**
- Access token: 15 minutes
- Refresh token: 7 days

**Security vs. Usability:**

| TTL | Security | Usability |
|-----|----------|-----------|
| 5 min | ✅ High | ❌ Frequent refreshes |
| 15 min | ✅ Good | ✅ Good |
| 60 min | ⚠️ Medium | ✅ Excellent |
| 24 hours | ❌ Low | ✅ Excellent |

**Recommendations:**
- **High security**: 5-10 minutes
- **Standard**: 15 minutes (current)
- **Internal apps**: 30-60 minutes

### JTI (Token Revocation)

Each JWT has a unique `jti` (JWT ID) for revocation support:

```json
{
  "sub": "user-id",
  "jti": "unique-token-id",  // ← Used for revocation
  "exp": 1718453400
}
```

**On logout:**
```typescript
revocationCache.add(jti, expiresAt);
```

**On validation:**
```typescript
if (revocationCache.isRevoked(jti)) {
  throw new Error('Token revoked');
}
```

## Rate Limiting

### Current Implementation

**Status**: ⚠️ Not yet implemented on API server

The API server should implement rate limiting to prevent abuse.

### Recommended Implementation

```typescript
import rateLimit from 'express-rate-limit';

// Global rate limiter
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 1000 requests per window
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20, // 20 requests per 15 minutes
  skipSuccessfulRequests: true, // Only count failed attempts
});

app.use('/api', globalLimiter);
app.use('/auth', authLimiter);
```

**Why this matters:**
- ✅ Prevents brute force attacks
- ✅ Protects against DoS
- ✅ Limits abuse of refresh endpoint

## Logging and Monitoring

### What to Log

**✅ Do log:**
- Failed authentication attempts
- Token validation failures
- CORS violations
- Rate limit triggers
- Unexpected errors

**❌ Don't log:**
- Full JWT tokens
- Refresh tokens
- User passwords
- Cookie values
- API secrets

### Sensitive Data Redaction

**Current implementation:**

```typescript
// In requestLogger.ts
serializers: {
  req: (req) => ({
    method: req.method,
    url: req.url,
    headers: nodeEnv === 'development' ? req.headers : undefined,  // ← Hide in prod
  }),
},
```

**⚠️ Production hardening:**

```typescript
// Remove sensitive headers
serializers: {
  req: (req) => {
    const headers = { ...req.headers };
    delete headers.cookie;
    delete headers.authorization;
    return {
      method: req.method,
      url: req.url,
      headers: nodeEnv === 'development' ? headers : undefined,
    };
  },
},
```

### Monitoring

**Metrics to track:**
- Request rate (by endpoint)
- Error rate (4xx, 5xx)
- Token validation method (local vs introspect)
- Revocation cache hit rate
- Public key cache refresh rate

**Alerting on:**
- High error rate (>5%)
- Spike in introspect calls (public key issue?)
- CORS violations (attack?)
- Rate limit triggers (abuse?)

## Production Deployment Checklist

### Environment Variables

- [ ] `NODE_ENV=production`
- [ ] `API_SERVER_SECRET` is 32+ characters
- [ ] `API_SERVER_SECRET` matches auth server
- [ ] `ALLOWED_ORIGINS` contains only HTTPS URLs
- [ ] `LOG_LEVEL=info` (not debug)

### HTTPS Configuration

- [ ] API server behind HTTPS termination
- [ ] Valid SSL/TLS certificate
- [ ] Cookies have `secure: true`
- [ ] HSTS header enabled

### Cookie Configuration

- [ ] `httpOnly: true` on all auth cookies
- [ ] `secure: true` in production
- [ ] `sameSite: 'lax'` or `'strict'`
- [ ] `domain` set correctly (or omitted)
- [ ] Refresh token path restricted

### CORS Configuration

- [ ] Only HTTPS origins in `ALLOWED_ORIGINS`
- [ ] No wildcards (`*`)
- [ ] Origins match frontend deployment
- [ ] `credentials: true` enabled

### Secrets Management

- [ ] No secrets in source code
- [ ] No secrets in git history
- [ ] Secrets in environment variables or secret manager
- [ ] Separate secrets per environment

### Rate Limiting

- [ ] Global rate limiter enabled
- [ ] Auth endpoints have stricter limits
- [ ] Limits appropriate for expected traffic

### Logging

- [ ] Sensitive data not logged
- [ ] Error tracking enabled (Sentry, etc.)
- [ ] Metrics exported (Prometheus, etc.)
- [ ] Alerts configured

### Dependency Security

```bash
# Check for vulnerabilities
npm audit

# Fix auto-fixable issues
npm audit fix

# Review and update dependencies
npm outdated
```

## Security Headers

### Recommended Headers

Add these headers for defense in depth:

```typescript
// In server startup
app.use((req, res, next) => {
  // Prevent MIME sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  
  // XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  // HSTS (if behind HTTPS)
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  
  next();
});
```

### Content Security Policy

For API endpoints (JSON only), CSP is less critical, but you can add:

```typescript
res.setHeader('Content-Security-Policy', "default-src 'none'");
```

## Threat Scenarios

### Scenario 1: Stolen Access Token

**Attack:** Attacker steals access token from user's cookies

**Mitigations:**
- ✅ HttpOnly cookies (can't steal via XSS)
- ✅ Secure flag (can't intercept over HTTP)
- ✅ Short TTL (15 minutes - limits damage)
- ✅ SameSite (can't use cross-site)

**Impact:** Low (token expires in 15 min, limited scope)

### Scenario 2: Stolen Refresh Token

**Attack:** Attacker steals refresh token

**Mitigations:**
- ✅ HttpOnly cookies
- ✅ Secure flag
- ✅ Token rotation (old token revoked on use)
- ✅ Replay detection (using revoked token revokes entire family)

**Impact:** Medium (7-day validity, but rotation limits damage)

### Scenario 3: CSRF Attack

**Attack:** Malicious site makes request to API with user's cookies

**Mitigations:**
- ✅ SameSite cookies (blocks cross-site requests)
- ✅ CORS (blocks unauthorized origins)
- ✅ Origin validation

**Impact:** Very Low (multiple layers of protection)

### Scenario 4: Compromised API Server Secret

**Attack:** Attacker obtains `API_SERVER_SECRET`

**Mitigations:**
- ✅ Secret rotation capability
- ✅ Audit logging of introspect calls
- ✅ Environment-based secrets (not in code)

**Impact:** High (can validate any token via introspect)

**Response:**
1. Rotate `API_SERVER_SECRET` immediately
2. Review audit logs for suspicious introspect calls
3. Consider revoking all tokens (force re-login)

### Scenario 5: Man-in-the-Middle

**Attack:** Attacker intercepts traffic between client and API

**Mitigations:**
- ✅ HTTPS only (Secure flag)
- ✅ HSTS header
- ✅ Certificate pinning (advanced)

**Impact:** None if HTTPS properly configured

## Compliance Considerations

### GDPR

- [ ] User data in JWT is minimal (no sensitive PII)
- [ ] Logging complies with data retention policies
- [ ] User can request token revocation (logout)

### PCI-DSS

If handling payment data:
- [ ] No payment data in JWT
- [ ] Logging excludes payment details
- [ ] Encryption in transit (HTTPS)

## Incident Response

### If Tokens Are Compromised

1. **Immediate actions:**
   - Revoke all refresh tokens (database query)
   - Clear revocation cache (to force re-introspect)
   - Rotate JWT signing keys (auth server)

2. **Investigation:**
   - Review audit logs
   - Identify affected users
   - Determine attack vector

3. **Recovery:**
   - Force all users to re-login
   - Update security controls
   - Post-mortem and remediation

### If API Server Is Compromised

1. **Immediate actions:**
   - Isolate the server
   - Rotate `API_SERVER_SECRET`
   - Review all API access logs

2. **Investigation:**
   - Forensics on compromised server
   - Check for data exfiltration
   - Identify vulnerabilities

3. **Recovery:**
   - Deploy patched version
   - Rotate all secrets
   - Post-mortem and hardening

## Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OAuth 2.0 Security Best Practices](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-security-topics)
- [JWT Best Practices](https://datatracker.ietf.org/doc/html/rfc8725)

## Next Steps

- [Troubleshooting Guide](05_TROUBLESHOOTING.md) - Common issues and solutions

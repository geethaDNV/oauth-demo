# OAuth Server - Security Guide

This guide covers security considerations, best practices, and hardening for the OAuth server.

## Security Features Implemented

✅ **PKCE (Proof Key for Code Exchange)**
- SHA-256 code challenge/verifier
- Prevents authorization code interception

✅ **httpOnly Cookies**
- Tokens never exposed to JavaScript
- Prevents XSS token theft

✅ **Token Rotation**
- Refresh tokens rotated on each use
- Old tokens immediately revoked

✅ **Replay Attack Detection**
- Revoked token reuse triggers family revocation
- All tokens for that user invalidated

✅ **Single-Use Authorization Codes**
- Codes marked as used before token issuance
- 5-minute expiration

✅ **Rate Limiting**
- Login: 5 attempts per 15 minutes
- Token: 10 requests per minute
- General API: 100 requests per minute

✅ **Constant-Time Comparison**
- Username lookup uses timing-safe comparison
- Prevents timing attacks

✅ **Argon2 Password Hashing**
- Memory-hard algorithm
- Resistant to brute-force and GPU attacks

✅ **RS256 JWT Signing**
- Asymmetric key cryptography
- Private key never leaves auth server

✅ **CORS with Credentials**
- Whitelist-based origin validation
- Credentials only sent to trusted origins

✅ **Session Security**
- PostgreSQL-backed sessions
- 10-minute expiration for OAuth flow
- Secure, httpOnly, sameSite cookies

---

## Production Hardening Checklist

### 1. Environment Variables

**❌ Never use default secrets in production!**

```bash
# Generate secure secrets (min 32 chars)
openssl rand -base64 32
```

Update `.env`:
```env
NODE_ENV=production
API_SERVER_SECRET=<64-char-random-string>
SESSION_SECRET=<64-char-random-string>
```

### 2. HTTPS/TLS

**❌ Never run in production without HTTPS!**

Options:
- Use a reverse proxy (nginx, Caddy) with TLS termination
- Use a cloud load balancer with SSL certificate
- Use Let's Encrypt for free SSL certificates

**nginx example:**
```nginx
server {
    listen 443 ssl http2;
    server_name auth.dnv.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    location / {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 3. Cookie Security

Ensure cookies are secure in production (already configured):

```typescript
cookie: {
  secure: true,           // ✅ Requires HTTPS
  httpOnly: true,         // ✅ No JavaScript access
  sameSite: 'lax',        // ✅ CSRF protection
  domain: '.dnv.com',     // ✅ Subdomain sharing
}
```

### 4. Database Security

**Connection pooling:**
```env
DATABASE_URL=postgresql://user:password@host:5432/db?connection_limit=20&pool_timeout=10
```

**Use read-only user for introspection:**
```sql
CREATE USER oauth_read WITH PASSWORD 'strong-password';
GRANT SELECT ON TABLE "User", "RefreshToken", "RevokedJti" TO oauth_read;
```

**Enable SSL for database connections:**
```env
DATABASE_URL=postgresql://user:password@host:5432/db?sslmode=require
```

### 5. Rate Limiting (Advanced)

For production, use Redis for distributed rate limiting:

```bash
npm install rate-limit-redis ioredis
```

**Update `middleware/rateLimiter.ts`:**
```typescript
import Redis from 'ioredis';
import RedisStore from 'rate-limit-redis';

const redis = new Redis(process.env.REDIS_URL);

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  store: new RedisStore({
    sendCommand: (...args: string[]) => redis.call(...args),
  }),
});
```

### 6. Logging and Monitoring

**Production logging:**
```env
LOG_LEVEL=info  # Don't use debug in production
```

**Log to file (pino with rotation):**
```bash
npm install pino-rotating-file-stream
```

**Configure monitoring:**
- Application Performance Monitoring (APM): Datadog, New Relic, Sentry
- Log aggregation: ELK stack, Splunk, CloudWatch
- Uptime monitoring: Pingdom, UptimeRobot

**Key metrics to monitor:**
- Request rate per endpoint
- Error rate (4xx, 5xx)
- Token generation rate
- Failed login attempts per IP
- Database connection pool usage
- Response time percentiles (p50, p95, p99)

### 7. Security Headers

Add security headers middleware:

```bash
npm install helmet
```

**Update `server.ts`:**
```typescript
import helmet from 'helmet';

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
}));
```

### 8. Input Validation

**Already implemented with Zod!** ✅

All endpoints validate input with strict schemas.

### 9. Secrets Management

**Never commit secrets to Git!**

Options:
- AWS Secrets Manager
- Azure Key Vault
- HashiCorp Vault
- Doppler
- Environment variables from CI/CD

**Example with AWS Secrets Manager:**
```typescript
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

async function loadSecrets() {
  const client = new SecretsManagerClient({ region: "us-east-1" });
  const response = await client.send(
    new GetSecretValueCommand({ SecretId: "oauth-server-secrets" })
  );
  return JSON.parse(response.SecretString);
}
```

### 10. Key Rotation

**JWT Key Rotation:**

1. Generate new key pair
2. Keep old public key for verification (grace period)
3. Sign new tokens with new private key
4. After grace period (e.g., 24 hours), remove old public key

**Refresh Token Rotation:**
✅ Already implemented! Every refresh generates a new token.

---

## Vulnerability Prevention

### SQL Injection
✅ **Protected** - Prisma uses parameterized queries

### XSS (Cross-Site Scripting)
✅ **Protected** - Tokens in httpOnly cookies, HTML escaped in login page

### CSRF (Cross-Site Request Forgery)
✅ **Protected** - SameSite cookies, state parameter in OAuth flow

### Timing Attacks
✅ **Protected** - Constant-time string comparison for usernames

### Brute Force Attacks
✅ **Protected** - Rate limiting on login endpoint

### Session Fixation
✅ **Protected** - Session regenerated after login

### Token Replay
✅ **Protected** - Single-use auth codes, refresh token rotation

### JWT None Algorithm Attack
✅ **Protected** - Explicitly require RS256

---

## Security Testing

### 1. Static Analysis

```bash
npm audit
npm audit fix
```

### 2. Dependency Scanning

Use tools like:
- Snyk
- Dependabot (GitHub)
- npm audit

### 3. Penetration Testing

Consider hiring security professionals for:
- OAuth flow testing
- Session management testing
- Authorization bypass attempts
- Rate limit bypass attempts

### 4. OWASP Top 10 Compliance

Verify compliance with:
- A01: Broken Access Control ✅
- A02: Cryptographic Failures ✅
- A03: Injection ✅
- A04: Insecure Design ✅
- A05: Security Misconfiguration ✅
- A06: Vulnerable Components (run `npm audit`)
- A07: Authentication Failures ✅
- A08: Software and Data Integrity Failures ✅
- A09: Logging and Monitoring Failures (configure APM)
- A10: Server-Side Request Forgery (N/A)

---

## Incident Response

### Compromised Private Key

1. **Immediately** generate new key pair:
   ```bash
   npm run generate-keys
   ```

2. Revoke all active tokens:
   ```sql
   UPDATE "RefreshToken" SET revoked = true;
   ```

3. Force all users to re-authenticate

4. Notify users of security incident

### Compromised Refresh Token

1. Revoke the specific token family:
   ```sql
   UPDATE "RefreshToken" 
   SET revoked = true 
   WHERE "userId" = '<user-id>';
   ```

2. Force user to re-authenticate

3. Investigate potential replay attacks

### Compromised Database

1. **Immediately** change database password
2. Rotate all application secrets
3. Revoke all tokens
4. Force password reset for all users
5. Investigate data breach extent
6. Notify affected users (GDPR compliance)

---

## Compliance

### GDPR (EU)

- ✅ User data minimization (only essential fields stored)
- ✅ Right to erasure (can delete user records)
- ✅ Data encryption in transit (HTTPS)
- ⚠️ Add data encryption at rest (PostgreSQL TDE)
- ⚠️ Add audit logging for user data access

### CCPA (California)

- ✅ Right to know what data is collected
- ✅ Right to delete data
- ⚠️ Add data export functionality

### SOC 2

- ⚠️ Implement comprehensive audit logging
- ⚠️ Add access control for admin operations
- ⚠️ Document security policies

---

## Next Steps

Proceed to [05_TROUBLESHOOTING.md](./05_TROUBLESHOOTING.md) for common issues and debugging.

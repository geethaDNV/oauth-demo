# OAuth Server - Troubleshooting Guide

This guide covers common issues, debugging techniques, and solutions.

---

## Common Issues

### 1. "Failed to load JWT keys"

**Symptoms:**
```
Failed to load JWT keys. Run `npm run generate-keys` first.
```

**Cause:** RSA key pair not generated

**Solution:**
```bash
cd apps/auth-server
npm run generate-keys
```

**Verify:**
```bash
ls -la keys/
# Should show: private.pem and public.pem
```

---

### 2. "Failed to connect to database"

**Symptoms:**
```
Error: P1001: Can't reach database server at `localhost:5432`
```

**Causes:**
- PostgreSQL not running
- Wrong connection string
- Firewall blocking connection

**Solutions:**

**Check if PostgreSQL is running:**
```bash
# Linux/macOS
pg_isready

# Windows
pg_isready -U postgres
```

**Start PostgreSQL:**
```bash
# Linux (systemd)
sudo systemctl start postgresql

# macOS
brew services start postgresql@16

# Windows (Service)
net start postgresql-x64-16
```

**Verify connection string:**
```bash
psql postgresql://oauthdev:oauthdev@localhost:5432/oauthdev
```

**Check DATABASE_URL in .env:**
```env
DATABASE_URL=postgresql://oauthdev:oauthdev@localhost:5432/oauthdev
```

---

### 3. "Relation does not exist"

**Symptoms:**
```
Error: P2021: The table `User` does not exist in the current database.
```

**Cause:** Database not migrated

**Solution:**
```bash
npm run db:migrate
```

If that fails:
```bash
npm run db:generate
npx prisma db push
```

---

### 4. "Invalid client_id"

**Symptoms:**
```json
{
  "error": "invalid_client",
  "message": "Invalid client_id"
}
```

**Cause:** OAuth client not seeded in database

**Solution:**
```bash
npm run db:seed
```

**Verify:**
```sql
SELECT * FROM "OAuthClient";
```

Should show client with `clientId = 'angular-ui'`

---

### 5. "Invalid redirect_uri"

**Symptoms:**
```json
{
  "error": "invalid_redirect_uri",
  "message": "Invalid redirect_uri for this client"
}
```

**Cause:** Redirect URI not in client's allowed list

**Solution:**

Check allowed URIs in database:
```sql
SELECT "allowedRedirectUris" FROM "OAuthClient" WHERE "clientId" = 'angular-ui';
```

Add new redirect URI:
```sql
UPDATE "OAuthClient" 
SET "allowedRedirectUris" = array_append("allowedRedirectUris", 'http://localhost:3000/callback')
WHERE "clientId" = 'angular-ui';
```

---

### 6. "Session expired or not found"

**Symptoms:**
```json
{
  "error": "invalid_session",
  "message": "OAuth session expired or not found"
}
```

**Causes:**
- Session cookie expired (10 minute timeout)
- Session store not working
- Browser not sending cookies

**Solutions:**

**Check session table exists:**
```sql
\dt session
```

If not:
```bash
npm run dev  # Session table auto-created on first run
```

**Check browser cookies:**
- Open DevTools → Application → Cookies
- Look for `oauth_session` cookie

**Disable browser cookie blocking:**
- Check if third-party cookies are blocked
- Check if "SameSite" cookies are allowed

---

### 7. PKCE Verification Failed

**Symptoms:**
```json
{
  "error": "invalid_grant",
  "message": "Invalid code_verifier"
}
```

**Cause:** Code verifier doesn't match code challenge

**Debug:**

1. Log the stored code challenge:
```sql
SELECT code, "codeChallenge", "codeChallengeMethod" 
FROM "AuthCode" 
ORDER BY "createdAt" DESC 
LIMIT 1;
```

2. Verify SHA-256 hash:
```bash
echo -n "<code_verifier>" | openssl dgst -sha256 -binary | openssl base64 | tr -d '=' | tr '+/' '-_'
```

Should match the `codeChallenge` in database.

**Common mistakes:**
- Using plain code_verifier as challenge (should be SHA-256 hashed)
- Wrong base64url encoding (must replace `+` with `-`, `/` with `_`, remove `=`)
- Including newline in code_verifier

---

### 8. Token Already Used

**Symptoms:**
```json
{
  "error": "invalid_grant",
  "message": "Authorization code already used"
}
```

**Cause:** Trying to exchange the same authorization code twice

**Solution:** Authorization codes are single-use. Generate a new code by restarting the OAuth flow from `/authorize`.

**Prevention:** Don't retry failed `/token` requests with the same code.

---

### 9. Refresh Token Replay Detected

**Symptoms:**
```json
{
  "error": "invalid_grant",
  "message": "Refresh token replay detected - all tokens revoked"
}
```

**Cause:** Using an old refresh token that's already been rotated

**Explanation:** 
- Refresh tokens rotate on each use
- Old tokens are immediately revoked
- Reusing an old token triggers security mechanism that revokes ALL tokens for that user

**Solution:** User must re-authenticate from scratch via `/authorize`

**Prevention:** Always use the latest refresh token from the most recent `/token` response

---

### 10. Rate Limit Exceeded

**Symptoms:**
```json
{
  "error": "too_many_requests",
  "message": "Too many login attempts..."
}
```

**Cause:** Exceeded rate limit

**Limits:**
- Login: 5 per 15 minutes
- Token: 10 per minute
- General: 100 per minute

**Solution:** Wait for the time window to reset

**For testing, temporarily increase limits:**
```typescript
// middleware/rateLimiter.ts
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,  // Increased from 5
  // ...
});
```

**⚠️ Reset to production values before deploying!**

---

### 11. CORS Errors

**Symptoms (Browser Console):**
```
Access to fetch at 'http://localhost:3001/token' from origin 'http://localhost:4200' 
has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present.
```

**Cause:** Origin not in ALLOWED_ORIGINS

**Solution:**

1. Check `.env`:
```env
ALLOWED_ORIGINS=http://localhost:4200,http://localhost:3000
```

2. Restart server after changing .env

3. Verify CORS headers in response:
```bash
curl -v -H "Origin: http://localhost:4200" http://localhost:3001/health
```

Should include:
```
Access-Control-Allow-Origin: http://localhost:4200
Access-Control-Allow-Credentials: true
```

---

### 12. Cookie Not Set

**Symptoms:**
- `/token` returns `{"success": true}` but no cookies in browser
- Subsequent requests fail with 401

**Causes:**
- `secure: true` in development (requires HTTPS)
- Wrong domain setting
- Browser blocking third-party cookies

**Solutions:**

**Check cookie settings match environment:**
```typescript
// token.controller.ts
const isProduction = config.nodeEnv === 'production';

res.cookie('access_token', accessToken, {
  httpOnly: true,
  secure: isProduction,  // Should be false in dev
  sameSite: 'lax',
  domain: isProduction ? '.dnv.com' : undefined,
  // ...
});
```

**Test cookie setting:**
```bash
curl -v -X POST http://localhost:3001/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -c cookies.txt \
  -d "grant_type=..."
```

Check `cookies.txt` for cookies.

---

### 13. JWT Signature Verification Failed

**Symptoms (API Server):**
```
JWT signature verification failed
```

**Causes:**
- API server using wrong public key
- Keys regenerated without restarting API server
- Clock skew between servers

**Solutions:**

**Verify public key matches:**
```bash
# From auth-server
cat keys/public.pem

# From API server (fetch endpoint)
curl http://localhost:3001/public-key
```

**Check for clock skew:**
```bash
# Both servers should be within 5 minutes
date -u
```

**Restart API server** to fetch new public key.

---

## Debugging Techniques

### Enable Debug Logging

**.env:**
```env
LOG_LEVEL=debug
```

Restart server. You'll see:
- All database queries
- Request/response details
- Session operations

### Inspect JWT Tokens

**Decode without verification:**
```bash
ACCESS_TOKEN="<your-jwt-here>"
echo $ACCESS_TOKEN | cut -d. -f2 | base64 -d | jq
```

**Verify signature manually:**
```bash
# Requires openssl and the public key
openssl dgst -sha256 -verify keys/public.pem -signature <signature> <header.payload>
```

### Monitor Database Queries

**Enable Prisma query logging:**
```typescript
// utils/db.ts
prisma.$on('query', (e) => {
  logger.debug({ duration: e.duration, query: e.query }, 'Database query');
});
```

**Or use PostgreSQL log:**
```bash
tail -f /var/log/postgresql/postgresql-16-main.log
```

### Test with curl Verbose Mode

```bash
curl -v <url>
```

Shows:
- Request headers
- Response headers
- Redirects
- Cookies
- SSL handshake

### Use Postman Interceptor

Capture all requests/responses including:
- Cookies
- Headers
- Redirects
- Timing

### Check Network Tab (Browser DevTools)

1. Open DevTools → Network
2. Trigger OAuth flow
3. Inspect each request:
   - Headers
   - Cookies
   - Response
   - Timing

---

## Performance Issues

### Slow Database Queries

**Diagnose:**
```sql
-- Check slow queries
SELECT 
  query,
  mean_exec_time,
  calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;
```

**Solution:** Add indexes on frequently queried columns

### Memory Leaks

**Diagnose:**
```bash
# Monitor Node.js memory
node --expose-gc --max-old-space-size=4096 dist/server.js
```

**Check for:**
- Unclosed database connections
- Event listener leaks
- Large object retention

**Solution:** Profile with Chrome DevTools or clinic.js

### High CPU Usage

**Common causes:**
- Expensive crypto operations (argon2)
- Too many concurrent requests
- Inefficient loops

**Solution:**
- Use worker threads for crypto operations
- Implement request queuing
- Optimize algorithms

---

## Getting Help

### Check Logs First

```bash
# Development
npm run dev  # Logs to console

# Production
tail -f /var/log/oauth-server/app.log
```

### Enable Verbose Logging

```typescript
// utils/logger.ts
export const logger = pino({
  level: 'trace',  // Most verbose
  // ...
});
```

### Collect Debug Information

When reporting issues, include:
1. Error message (full stack trace)
2. Request details (headers, body, URL)
3. Environment (OS, Node version, PostgreSQL version)
4. Relevant logs
5. Steps to reproduce

### Search Issues

- GitHub Issues
- Stack Overflow (tag: oauth2, pkce)
- RFC 6749 (OAuth 2.0)
- RFC 7636 (PKCE)

### Community Support

- Open GitHub issue
- Post on Stack Overflow
- Join OAuth community forums

---

## Emergency Recovery

### Complete Reset (⚠️ Deletes ALL data)

```bash
# Stop server
npm run db:reset
npm run db:migrate
npm run db:seed
npm run generate-keys
npm run dev
```

### Backup Before Reset

```bash
pg_dump -U oauthdev -d oauthdev > backup.sql
```

### Restore from Backup

```bash
psql -U oauthdev -d oauthdev < backup.sql
```

---

## Next Steps

- Review [01_GETTING_STARTED.md](./01_GETTING_STARTED.md) for setup
- Review [02_TESTING.md](./02_TESTING.md) for endpoint testing
- Review [04_SECURITY.md](./04_SECURITY.md) for security hardening

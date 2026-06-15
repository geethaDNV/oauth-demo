# Troubleshooting Guide

This guide covers common issues when setting up and running the API server, along with solutions.

## Common Issues

### 1. Server Won't Start

#### Symptom
```bash
npm run dev
# Error: Failed to start server
```

#### Possible Causes & Solutions

**Missing Environment Variables**

```bash
# Error
❌ Invalid environment variables:
{
  "apiServerSecret": {
    "_errors": ["String must contain at least 32 character(s)"]
  }
}
```

**Solution:**
```bash
# Generate a proper secret
openssl rand -base64 48

# Update .env
API_SERVER_SECRET=your-generated-secret-here
```

**Port Already in Use**

```bash
# Error
Error: listen EADDRINUSE: address already in use :::3000
```

**Solution:**
```bash
# Find process using port 3000
# Windows
netstat -ano | findstr :3000

# Mac/Linux
lsof -i :3000

# Kill the process or change port
# In .env
PORT=3001
```

**Auth Server Not Running**

```bash
# Warning
⚠ Failed to fetch public key from auth server
⚠ Server will start but token validation may fail until auth server is available
```

**Solution:**
```bash
# Start auth server first
cd apps/auth-server
npm run dev

# Wait for "Auth Server started" message
# Then start API server
```

### 2. Cannot Fetch Public Key

#### Symptom
```bash
✗ Failed to fetch public key from auth server
Error: fetch failed
```

#### Possible Causes & Solutions

**Wrong URL**

```bash
# Check .env
AUTH_SERVER_PUBLIC_KEY_URL=http://localhost:3001/public-key  # ✓ Correct
# Not: http://localhost:3001/publicKey  # ✗ Wrong
```

**Auth Server Not Running**

```bash
# Test manually
curl http://localhost:3001/public-key

# If fails, start auth server
cd apps/auth-server
npm run dev
```

**Auth Server Doesn't Have Public Key**

```bash
# In auth-server directory
npm run generate-keys

# Restart auth server
```

### 3. CORS Errors

#### Symptom
```
Access to fetch at 'http://localhost:3000/auth/me' from origin 'http://localhost:4200' 
has been blocked by CORS policy
```

#### Possible Causes & Solutions

**Origin Not in Allowed List**

```bash
# Check api-server/.env
ALLOWED_ORIGINS=http://localhost:4200,https://portal.dnv.com

# Make sure your frontend URL is included
# No trailing slashes!
# http://localhost:4200  ✓
# http://localhost:4200/ ✗
```

**Frontend Not Sending Credentials**

```typescript
// In Angular HttpClient
this.http.get(url, {
  withCredentials: true,  // ← Required for cookies!
});
```

**Preflight Request Failing**

```bash
# Test preflight manually
curl -X OPTIONS \
  -H "Origin: http://localhost:4200" \
  -H "Access-Control-Request-Method: POST" \
  http://localhost:3000/auth/me

# Should return CORS headers
```

### 4. Authentication Fails

#### Symptom
```json
{
  "error": "AppError",
  "message": "No access token provided",
  "statusCode": 401
}
```

#### Possible Causes & Solutions

**No Cookies Sent**

**Solution:**
```bash
# Check if cookies are set
# In browser DevTools → Application → Cookies

# In curl, use -b flag
curl -b cookies.txt http://localhost:3000/auth/me
```

**Cookies on Wrong Domain**

```bash
# Development (localhost)
# Cookie domain should be empty or "localhost"

# Production
# Cookie domain should match (e.g., ".dnv.com")
```

**Cookies Not HttpOnly/Secure**

```bash
# Check cookie attributes in DevTools
HttpOnly: true  ✓
Secure: true (in production)  ✓
SameSite: Lax  ✓
```

**Cookie Path Mismatch**

```bash
# Access token: path=/
# Can be sent to any endpoint ✓

# Refresh token: path=/auth/refresh
# Only sent to /auth/refresh endpoint ✓
```

### 5. Token Validation Fails

#### Symptom
```json
{
  "error": "AppError",
  "message": "Invalid or expired token",
  "statusCode": 401
}
```

#### Debugging Steps

**Check Token Contents**

```bash
# Decode JWT (doesn't verify signature)
# Online: https://jwt.io
# CLI:
echo "YOUR_JWT_HERE" | cut -d. -f2 | base64 -d | jq

# Check:
# - "exp" (expiration) - should be in the future
# - "sub" (user ID) - should exist
# - "jti" (token ID) - should be unique
```

**Check Local Verification**

```bash
# Enable debug logging
# In api-server/.env
LOG_LEVEL=debug

# Restart server and watch logs
npm run dev

# Look for:
✓ Token validated locally  # ← Should see this for valid tokens
✗ Token expired (local verification)  # ← Token is expired
```

**Check Introspect Fallback**

```bash
# If local verification fails, should call introspect
# Look for logs:
Local verification failed, calling introspect endpoint
Token validated via introspect  # ← Should see this

# If introspect also fails:
Token validation failed (introspect returned inactive)
```

**Test Introspect Manually**

```bash
# Get your access token from cookies
TOKEN="your-access-token-here"

# Call introspect endpoint
curl -X POST \
  -H "Authorization: Bearer $API_SERVER_SECRET" \
  -H "Content-Type: application/json" \
  -d "{\"token\":\"$TOKEN\"}" \
  http://localhost:3001/introspect

# Should return:
{
  "active": true,
  "sub": "...",
  "username": "testuser",
  ...
}
```

### 6. Token Refresh Fails

#### Symptom
```bash
POST /auth/refresh
{
  "error": "AppError",
  "message": "Failed to refresh token",
  "statusCode": 401
}
```

#### Possible Causes & Solutions

**No Refresh Token Cookie**

```bash
# Check if refresh_token cookie exists
# DevTools → Application → Cookies

# Path should be: /auth/refresh
# If path is wrong, cookie won't be sent
```

**Refresh Token Expired**

```bash
# Refresh tokens last 7 days
# After that, user must re-login

# Check token in database
# apps/auth-server:
npx prisma studio

# RefreshToken table → check expiresAt column
```

**Refresh Token Revoked**

```bash
# Check "revoked" column in database
# If true, user logged out and must re-login
```

**API Server Secret Mismatch**

```bash
# Check that API_SERVER_SECRET matches in both servers

# auth-server/.env
API_SERVER_SECRET=secret123

# api-server/.env
API_SERVER_SECRET=secret123  # ← Must match!
```

### 7. Logout Doesn't Work

#### Symptom
After logout, can still access protected endpoints

#### Possible Causes & Solutions

**Cookies Not Cleared**

```bash
# Check DevTools → Cookies after logout
# Both access_token and refresh_token should be gone

# If still there, check logout response headers
# Should include Set-Cookie with expired date
```

**Token Not in Revocation Cache**

```bash
# Enable debug logging
LOG_LEVEL=debug

# Logout and watch logs
POST /auth/logout
# Should see:
Added JTI to local revocation cache

# Access protected endpoint
GET /auth/me
# Should see:
Token found in revocation cache
```

**Revocation Cache Cleared**

```bash
# Revocation cache is in-memory
# Lost on server restart

# Solution for production:
# - Use Redis for shared cache
# - Use shorter token TTL
# - Store revocations in database
```

### 8. High Latency

#### Symptom
API responses are slow (>100ms)

#### Debugging Steps

**Check Which Validation Method Is Used**

```bash
# Enable debug logging
LOG_LEVEL=debug

# Watch logs for each request:
Token validated locally  # ← Fast (~1ms)
Token validated via introspect  # ← Slow (~50ms)

# If seeing lots of introspect calls:
# - Public key cache may be stale
# - Tokens may be expired
# - Auth server may be slow
```

**Check Public Key Cache**

```bash
# Public key cache refreshes every hour
# If auth server is slow, this can cause issues

# Force refresh public key cache:
# Restart API server
npm run dev

# Should see:
Auth server public key cached successfully
```

**Check Database Connection (Introspect)**

```bash
# If introspect is slow, check auth server DB

# In auth-server directory:
# Check DB connection
npx prisma db push

# Check query performance
# Enable query logging in Prisma
```

**Profile with Benchmarks**

```bash
# Install Apache Bench
# Test endpoint performance

# Local verification (should be fast)
ab -n 100 -c 10 \
  -C "access_token=VALID_TOKEN" \
  http://localhost:3000/auth/me

# Check "Time per request" - should be <10ms
```

## Error Messages Reference

### Authentication Errors (401)

| Message | Cause | Solution |
|---------|-------|----------|
| No access token provided | Cookie missing | Login again |
| Invalid or expired token | Token invalid/expired | Refresh or login |
| Failed to refresh token | Refresh token invalid | Login again |
| Token has been revoked | User logged out | Login again |

### Authorization Errors (403)

| Message | Cause | Solution |
|---------|-------|----------|
| Not allowed by CORS | Origin not in allowed list | Add origin to ALLOWED_ORIGINS |
| Forbidden | User lacks permissions | Check user roles (future feature) |

### Validation Errors (400)

| Message | Cause | Solution |
|---------|-------|----------|
| Name and description are required | Missing fields in POST | Include all required fields |
| Invalid request data | Zod validation failed | Check request format |

### Not Found Errors (404)

| Message | Cause | Solution |
|---------|-------|----------|
| Resource with id X not found | Resource doesn't exist | Use valid resource ID |

### Server Errors (500)

| Message | Cause | Solution |
|---------|-------|----------|
| Internal server error | Unexpected error | Check server logs |
| Token refresh failed | Auth server issue | Check auth server status |

## Debugging Tools

### Enable Debug Logging

```bash
# In api-server/.env
LOG_LEVEL=debug

# Restart server
npm run dev
```

You'll see detailed logs for:
- Every request (method, URL, headers)
- Token validation (which method used)
- CORS decisions
- Cache hits/misses
- Errors with stack traces

### Inspect JWT Tokens

**Online Tool:**
- https://jwt.io (paste token, see decoded payload)

**CLI:**
```bash
# Decode payload (doesn't verify)
echo "YOUR.JWT.HERE" | cut -d. -f2 | base64 -d | jq
```

**Node.js:**
```javascript
// Decode without verifying
import { jwtDecode } from 'jose';
const payload = jwtDecode(token);
console.log(payload);
```

### Check Cookies

**Browser DevTools:**
1. F12 → Application → Cookies
2. Look for `access_token` and `refresh_token`
3. Check attributes (HttpOnly, Secure, SameSite, Path)

**curl:**
```bash
# Save cookies
curl -c cookies.txt ...

# View cookies
cat cookies.txt

# Use cookies
curl -b cookies.txt ...
```

### Monitor Network Traffic

**Browser:**
1. F12 → Network tab
2. Make API request
3. Check:
   - Request headers (Cookie sent?)
   - Response headers (Set-Cookie received?)
   - Response status (200, 401, etc.)
   - CORS headers

**Wireshark/Fiddler:**
- For deep packet inspection
- See raw HTTP traffic
- Useful for HTTPS debugging

### Test Auth Server Connection

```bash
# Health check
curl http://localhost:3001/health

# Public key
curl http://localhost:3001/public-key

# Introspect (requires secret)
curl -X POST \
  -H "Authorization: Bearer $API_SERVER_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"token":"TEST"}' \
  http://localhost:3001/introspect
```

## Common Workflow Issues

### Issue: "I logged in but still get 401"

**Checklist:**
1. [ ] Auth server returned authorization code?
2. [ ] Frontend exchanged code for tokens?
3. [ ] Cookies were set in browser?
4. [ ] Frontend sends `withCredentials: true`?
5. [ ] API server origin is in `ALLOWED_ORIGINS`?
6. [ ] Cookies have correct domain/path?

**Debug steps:**
```bash
# Check browser DevTools → Network
# Look for /token request
# Check response headers for Set-Cookie

# Check browser DevTools → Application → Cookies
# Should see access_token and refresh_token

# Check browser DevTools → Network
# Look for /auth/me request
# Check request headers for Cookie
```

### Issue: "Token refresh works in dev, fails in production"

**Common causes:**
- `secure: true` not set (HTTPS required in prod)
- `domain` mismatch (`.dnv.com` vs `localhost`)
- `ALLOWED_ORIGINS` not updated for prod URLs
- HTTPS not properly configured

**Solution:**
```bash
# Check production .env
NODE_ENV=production  # ← Must be set
ALLOWED_ORIGINS=https://portal.dnv.com  # ← HTTPS only
# Cookies will have secure: true

# Verify HTTPS is working
curl -I https://api.dnv.com/api/health
# Should see HTTPS, not HTTP redirect
```

### Issue: "Works in Postman, fails in browser"

**Cause:** CORS

**Solution:**
```bash
# Postman doesn't enforce CORS
# Browser does

# Fix:
# 1. Add origin to ALLOWED_ORIGINS
# 2. Make sure CORS middleware is enabled
# 3. Check for preflight OPTIONS requests
```

## Performance Optimization

### Issue: Every request calls introspect endpoint

**Cause:** Local verification failing

**Debug:**
```bash
# Check logs
LOG_LEVEL=debug

# Should see:
Token validated locally  # ← Good
# Not:
Token validated via introspect  # ← Bad (if every request)
```

**Solutions:**
1. Check public key cache is working
2. Verify JWT signature is valid
3. Ensure token isn't expired

### Issue: High memory usage

**Cause:** Revocation cache growing too large

**Debug:**
```bash
# Check cache size in logs
# Look for cleanup messages:
Cleaned up expired JTIs from revocation cache
{ removedCount: 10, remainingCount: 50 }
```

**Solutions:**
1. Reduce access token TTL (less revocations needed)
2. Implement Redis cache (shared, persistent)
3. Increase cleanup frequency

## Getting Help

### Information to Provide

When asking for help, include:

1. **Environment:**
   - OS (Windows, Mac, Linux)
   - Node.js version (`node --version`)
   - npm version (`npm --version`)

2. **Logs:**
   ```bash
   # Enable debug logging
   LOG_LEVEL=debug npm run dev
   # Paste relevant logs
   ```

3. **Configuration:**
   ```bash
   # Redact secrets!
   cat .env | sed 's/API_SERVER_SECRET=.*/API_SERVER_SECRET=***/'
   ```

4. **Steps to reproduce:**
   - What you tried
   - What you expected
   - What actually happened

5. **Error message:**
   - Full error text
   - Stack trace if available

### Resources

- **Documentation:** Check other docs in `docs/step4/`
- **Auth Server Docs:** See `docs/step3/`
- **OAuth 2.0 RFC:** https://datatracker.ietf.org/doc/html/rfc6749
- **JWT Spec:** https://datatracker.ietf.org/doc/html/rfc7519

## Quick Reference

### Restart Everything

```bash
# Stop all services (Ctrl+C in each terminal)

# Start PostgreSQL (if not running)
docker-compose up -d postgres

# Start auth server
cd apps/auth-server
npm run dev

# Wait for "Auth Server started"

# Start API server (new terminal)
cd apps/api-server
npm run dev

# Wait for "API Server started"
```

### Reset Database

```bash
cd apps/auth-server

# Reset and seed
npx prisma migrate reset

# Or just seed
npx prisma db seed
```

### Clear All Cookies

```bash
# Browser: DevTools → Application → Cookies → Clear all

# curl: Delete cookies file
rm cookies.txt
```

### Regenerate Keys

```bash
cd apps/auth-server

# Generate new RSA keys
npm run generate-keys

# Restart both servers
```

## Still Having Issues?

1. Check [Getting Started](01_GETTING_STARTED.md) for setup
2. Review [Testing Guide](02_TESTING.md) for examples
3. Read [Token Validation](03_TOKEN_VALIDATION.md) for validation details
4. Check [Security](04_SECURITY.md) for production hardening

If none of these help, file an issue with:
- Error message
- Logs (debug mode)
- Steps to reproduce

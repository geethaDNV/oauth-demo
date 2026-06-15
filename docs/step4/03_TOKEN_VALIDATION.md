# Token Validation Strategy

This document explains the API server's hybrid token validation approach in detail.

## Overview

The API server uses a **three-tier validation strategy** that balances performance, security, and reliability:

1. **Local JWT verification** (fast path)
2. **Revocation cache check** (logout support)
3. **Introspect endpoint** (fallback)

This hybrid approach provides:
- ⚡ **Performance**: Most requests validated locally (no network call)
- 🔒 **Security**: Immediate revocation support for logout
- 🛡️ **Reliability**: Fallback for edge cases and key rotation

## Validation Flow

```
┌─────────────────────────────────────────────────────────┐
│              Token Validation Middleware                │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
              ┌───────────────────────┐
              │ Read access_token     │
              │ from cookie          │
              └───────────────────────┘
                           │
                           ▼
                    ┌──────────┐
                    │ Present? │
                    └──────────┘
                       │     │
                   No  │     │  Yes
                       │     │
                       ▼     ▼
                    ┌──────────────────────┐
                    │ 401 Unauthorized     │
                    └──────────────────────┘
                                │
                                ▼
              ┌─────────────────────────────────┐
              │ Step 1: Local JWT Verification  │
              │ - Verify signature with pub key │
              │ - Check expiration              │
              │ - Validate claims               │
              └─────────────────────────────────┘
                                │
                                ▼
                         ┌──────────┐
                         │ Valid?   │
                         └──────────┘
                            │     │
                        No  │     │  Yes
                            │     │
                            │     ▼
                            │  ┌──────────────────────┐
                            │  │ Step 2: Check JTI    │
                            │  │ in revocation cache  │
                            │  └──────────────────────┘
                            │           │
                            │           ▼
                            │    ┌──────────┐
                            │    │ Revoked? │
                            │    └──────────┘
                            │      │     │
                            │  Yes │     │  No
                            │      │     │
                            │      ▼     ▼
                            │   ┌──────────────┐
                            │   │ Attach user  │
                            │   │ to request   │
                            │   └──────────────┘
                            │           │
                            │           ▼
                            │    ┌──────────┐
                            │    │ Success! │
                            │    └──────────┘
                            │
                            ▼
              ┌────────────────────────────────┐
              │ Step 3: Introspect Fallback    │
              │ - Call auth server /introspect │
              │ - Pass token + API secret      │
              └────────────────────────────────┘
                            │
                            ▼
                     ┌──────────┐
                     │ Active?  │
                     └──────────┘
                        │     │
                    No  │     │  Yes
                        │     │
                        ▼     ▼
              ┌────────────────────┐
              │ 401 Unauthorized   │
              └────────────────────┘
                              │
                              ▼
                   ┌──────────────────┐
                   │ Attach user      │
                   │ to request       │
                   └──────────────────┘
                              │
                              ▼
                       ┌──────────┐
                       │ Success! │
                       └──────────┘
```

## Step 1: Local JWT Verification

### What It Does

Verifies the JWT access token using the auth server's **cached public key**.

### How It Works

```typescript
// Pseudo-code
async function verifyTokenLocally(token: string): Promise<JwtPayload | null> {
  // Get cached public key (or fetch if expired/missing)
  const publicKey = await publicKeyCache.getPublicKey();
  
  // Verify JWT signature and claims
  const { payload } = await jwtVerify(token, publicKey, {
    algorithms: ['RS256'],
  });
  
  return payload as JwtPayload;
}
```

### Public Key Caching

```typescript
class PublicKeyCache {
  private publicKey: KeyLike | null = null;
  private lastFetchTime: number = 0;
  private readonly CACHE_TTL_MS = 3600000; // 1 hour
  
  async getPublicKey(): Promise<KeyLike> {
    const now = Date.now();
    const isCacheExpired = now - this.lastFetchTime > this.CACHE_TTL_MS;
    
    if (!this.publicKey || isCacheExpired) {
      return await this.fetchPublicKey(); // Fetch from auth server
    }
    
    return this.publicKey;
  }
}
```

### Performance Benefits

- ✅ **No network call** for most requests
- ✅ **Cryptographically verified** using RS256 signature
- ✅ **Sub-millisecond** validation time
- ✅ **Automatic key rotation** support (1-hour cache TTL)

### What Can Go Wrong

| Scenario | Behavior |
|----------|----------|
| Token expired | Throws `JWTExpired` error → falls through to introspect |
| Invalid signature | Returns `null` → falls through to introspect |
| Public key outdated | Cache expires every hour, re-fetches from auth server |
| Auth server down | Cannot fetch new key, but cached key still works |

## Step 2: Revocation Cache Check

### What It Does

Checks if the token's `jti` (unique token ID) is in the **local revocation cache**.

### How It Works

```typescript
class RevocationCache {
  private revokedJtis: Map<string, number> = new Map(); // jti -> expiresAt
  
  add(jti: string, expiresAt: number): void {
    this.revokedJtis.set(jti, expiresAt);
  }
  
  isRevoked(jti: string): boolean {
    const expiresAt = this.revokedJtis.get(jti);
    
    if (!expiresAt) return false;
    
    // Auto-clean expired entries
    if (Date.now() > expiresAt) {
      this.revokedJtis.delete(jti);
      return false;
    }
    
    return true;
  }
}
```

### When Tokens Are Added to Cache

Tokens are added to the revocation cache when:

1. **User logs out** via `POST /auth/logout`
   ```typescript
   // In logout handler
   const payload = jwtDecode(accessToken);
   revocationCache.add(payload.jti, payload.exp * 1000);
   ```

2. **Admin revokes a token** (future feature)

### Why This Is Needed

Without the revocation cache:
- ❌ Logged-out users could still use their access token until expiration (15 min)
- ❌ Every request would need to call the introspect endpoint
- ❌ Slow and wasteful

With the revocation cache:
- ✅ Logged-out users immediately rejected
- ✅ No network call needed
- ✅ Automatic cleanup when tokens expire

### Memory Management

The cache automatically cleans up expired JTIs:

```typescript
// Runs every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [jti, expiresAt] of revokedJtis.entries()) {
    if (now > expiresAt) {
      revokedJtis.delete(jti);
    }
  }
}, 300000);
```

## Step 3: Introspect Fallback

### What It Does

Falls back to calling the auth server's `/introspect` endpoint when local verification fails.

### When It's Used

- ✅ Token signature verification fails
- ✅ Token is expired (can't verify locally)
- ✅ Public key cache is empty/invalid
- ✅ Any other local verification error

### How It Works

```typescript
async function introspectToken(token: string): Promise<IntrospectResponse> {
  const response = await fetch(authServerIntrospectUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_SERVER_SECRET}`, // Auth required!
    },
    body: JSON.stringify({ token }),
  });
  
  return await response.json();
}
```

### Authentication

The introspect endpoint requires **API server authentication**:
- Uses the `API_SERVER_SECRET` as a bearer token
- Prevents unauthorized parties from validating tokens
- Must match the secret configured in auth server

### Response Format

```json
// Active token
{
  "active": true,
  "sub": "clxxx...",
  "username": "testuser",
  "email": "test@dnv.com",
  "exp": 1718453400,
  "jti": "token-unique-id"
}

// Inactive token (expired, revoked, or invalid)
{
  "active": false
}
```

### Performance Considerations

Introspect calls are **slower** than local verification:
- ⏱️ Local: ~1ms (in-memory)
- ⏱️ Introspect: ~20-100ms (network + DB query)

But they're **rare** in normal operation:
- Most requests use local verification
- Only called for expired/invalid tokens
- Typically happens during token refresh flow

## Token Expiration vs. Refresh

Understanding the difference is crucial:

### Access Token (15 minutes)

```
Time →  0min          13min         15min         16min
        │              │             │             │
        ├──────────────┼─────────────┼─────────────┤
        │              │             │             │
     Issued      Proactive      Expires     Rejected
                 Refresh
```

- **0-13 min**: Valid, uses local verification
- **13-15 min**: Still valid, but frontend may proactively refresh
- **15+ min**: Expired, local verification fails → introspect fallback
- **If user inactive**: Introspect returns `{ active: false }` → 401

### Refresh Token (7 days)

```
Time →  0 days        6.5 days      7 days        7.1 days
        │              │             │             │
        ├──────────────┼─────────────┼─────────────┤
        │              │             │             │
     Issued      Still valid     Expires     Cannot refresh
```

- **0-7 days**: Valid for refreshing access token
- **7+ days**: Expired, user must re-login
- **Rotated on use**: Each refresh issues a new refresh token

## Error Handling

### Common Errors

| Error | Cause | HTTP Status | Next Step |
|-------|-------|-------------|-----------|
| No access token | Cookie missing | 401 | User must login |
| Token revoked | User logged out | 401 | User must login |
| Token expired | 15+ minutes old | 401 | Frontend should refresh |
| Invalid signature | Token tampered | 401 | User must login |
| Introspect failed | Auth server down | 500 | Retry or fallback |

### Error Response Format

```json
{
  "error": "AppError",
  "message": "Invalid or expired token",
  "statusCode": 401
}
```

## Security Considerations

### Why RS256 (Asymmetric) Instead of HS256?

```
HS256 (Symmetric - BAD for this use case):
┌────────────┐              ┌────────────┐
│ Auth Server│─────────────▶│ API Server │
└────────────┘              └────────────┘
      │                           │
      │      Same Secret Key      │
      │◀─────────────────────────▶│
      │                           │
   Problem: API server can create tokens!
   
RS256 (Asymmetric - GOOD):
┌────────────┐              ┌────────────┐
│ Auth Server│              │ API Server │
└────────────┘              └────────────┘
      │                           │
 Private Key              Public Key Only
  (signs)                  (verifies)
      │                           │
   ✓ API server cannot create tokens
```

Benefits:
- ✅ API server cannot forge tokens
- ✅ Public key can be shared safely
- ✅ Follows OAuth 2.0 best practices

### Why Not Just Use Introspect Every Time?

Some OAuth implementations always call the introspect endpoint. We don't because:

- ❌ **Performance**: 20-100ms per request vs. 1ms local
- ❌ **Scaling**: Auth server becomes bottleneck
- ❌ **Availability**: API server depends on auth server for every request
- ❌ **Cost**: More database queries, more compute

Our hybrid approach gives you the best of both worlds.

### Revocation Trade-offs

Our revocation strategy has trade-offs:

**In-memory cache:**
- ✅ Fast (no DB query)
- ✅ Simple implementation
- ❌ Lost on server restart (small window where revoked tokens work)
- ❌ Not shared across API server instances

**For production**, consider:
- Redis cache (shared across instances)
- Database-backed revocation list
- Shorter access token TTL (e.g., 5 minutes)

## Performance Benchmarks

Typical latency for token validation:

| Method | Latency | Use Case |
|--------|---------|----------|
| Local JWT verification | ~1ms | Valid, non-revoked tokens (99% of requests) |
| Revocation cache check | ~0.1ms | After logout (<1% of requests) |
| Introspect fallback | ~20-50ms | Expired tokens, key rotation (<1% of requests) |

## Debugging Token Validation

Enable debug logging to see which validation path is used:

```bash
# In api-server/.env
LOG_LEVEL=debug
```

Then watch the logs:

```bash
npm run dev -w @oauth-demo/api-server
```

You'll see:
```
✓ Token validated locally              # Fast path
✓ Token found in revocation cache      # Logout
✓ Local verification failed, calling introspect endpoint  # Fallback
✓ Token validated via introspect       # Fallback success
```

## Next Steps

- [Security Best Practices](04_SECURITY.md) - Hardening your deployment
- [Troubleshooting](05_TROUBLESHOOTING.md) - Common issues and solutions

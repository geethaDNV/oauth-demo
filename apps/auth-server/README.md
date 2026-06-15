# OAuth 2.0 Authorization Server

Custom OAuth 2.0 Authorization Server implementing Authorization Code Flow with PKCE.

## Features

- ✅ OAuth 2.0 Authorization Code Flow with PKCE (RFC 7636)
- ✅ JWT access tokens with RS256 signing
- ✅ Refresh token rotation with replay attack detection
- ✅ httpOnly cookie-based token delivery
- ✅ Token revocation (logout)
- ✅ Token introspection endpoint
- ✅ Rate limiting on sensitive endpoints
- ✅ PostgreSQL with Prisma ORM
- ✅ Password hashing with argon2
- ✅ Ready for Azure AD / Veracity ID integration

## Directory Structure (Planned)

```
src/
├── index.ts                    # Application entry point
├── lib/
│   ├── prisma.ts              # Prisma client
│   ├── logger.ts              # Pino logger
│   └── jwt.ts                 # JWT utilities (sign, verify)
├── middleware/
│   ├── cors.middleware.ts     # CORS configuration
│   ├── rate-limiter.middleware.ts
│   ├── logger.middleware.ts   # Request logging
│   └── error.middleware.ts    # Global error handler
├── routes/
│   ├── authorize.routes.ts    # GET /authorize, POST /login
│   ├── token.routes.ts        # POST /token
│   ├── introspect.routes.ts   # POST /introspect
│   ├── revoke.routes.ts       # POST /revoke
│   └── public-key.routes.ts   # GET /public-key
└── utils/
    ├── pkce.ts                # PKCE verification
    ├── env.ts                 # Environment configuration
    └── crypto.ts              # Cryptographic utilities
```

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Configuration

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env` and configure:
- `DATABASE_URL` - PostgreSQL connection string
- `API_SERVER_SECRET` - Shared secret for introspect endpoint
- `SESSION_SECRET` - Session encryption secret
- `ALLOWED_ORIGINS` - CORS origins

### 3. Generate RSA Keys

```bash
npm run generate-keys
```

This creates:
- `keys/private.pem` - Private key for signing JWTs
- `keys/public.pem` - Public key for verification (share with API server)

### 4. Database Setup

```bash
# Apply schema
npm run db:push

# Seed initial data
npm run db:seed
```

Seeds:
- OAuth client: `angular-ui`
- Test user: `testuser` / `test@dnv.com` / `Password123!`

### 5. Start Development Server

```bash
npm run dev
```

Server runs at http://localhost:3001

## API Endpoints

### OAuth Flow

**GET /authorize**
```
Query params:
  - client_id
  - redirect_uri
  - response_type=code
  - code_challenge
  - code_challenge_method=S256
  - state

Returns: HTML login form
```

**POST /login**
```
Body:
  - username
  - password

Returns: Redirect to redirect_uri with auth code
```

**POST /token**
```
Content-Type: application/x-www-form-urlencoded

Authorization Code Grant:
  - grant_type=authorization_code
  - code
  - code_verifier
  - client_id
  - redirect_uri

Refresh Token Grant:
  - grant_type=refresh_token
  - client_id

Returns: Sets access_token and refresh_token cookies
{
  "success": true,
  "expiresIn": 900
}
```

### Token Management

**POST /introspect**
```
Authorization: Bearer <API_SERVER_SECRET>

Body:
  - token (JWT string)

Returns:
{
  "active": true,
  "sub": "user_id",
  "username": "...",
  "email": "...",
  "exp": 1234567890,
  "jti": "..."
}
```

**POST /revoke**
```
Cookies: access_token, refresh_token

Returns:
{
  "success": true
}

Clears both cookies
```

**GET /public-key**
```
Returns: PEM-encoded RSA public key
(For API server to cache and verify JWTs locally)
```

**GET /health**
```
Returns:
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Database Schema

- **User** - User accounts with hashed passwords
- **OAuthClient** - Registered client applications
- **AuthCode** - Short-lived authorization codes (5 min)
- **RefreshToken** - Long-lived refresh tokens (7 days)
- **RevokedJti** - Revoked access token JTIs
- **Session** - OAuth flow state storage

## Security Features

### PKCE (Proof Key for Code Exchange)
- Client generates random `code_verifier`
- Sends SHA-256 hash as `code_challenge`
- Server verifies verifier matches challenge before issuing tokens

### Token Security
- Access tokens: 15-minute expiry, RS256 signed JWTs
- Refresh tokens: 7-day expiry, hashed in DB, rotation on use
- httpOnly cookies: Not accessible to JavaScript
- Replay detection: Revoked refresh tokens invalidate entire chain

### Rate Limiting
- `/login`: 5 requests per 15 minutes per IP
- `/token`: 10 requests per minute per IP

### Password Security
- argon2id hashing (64 MB memory, 3 iterations, parallelism 4)
- Constant-time comparison to prevent timing attacks

## Migration to Azure AD / Veracity ID

To integrate with enterprise identity providers:

1. Set `IDENTITY_PROVIDER=azure-ad` in `.env`
2. Configure Azure AD credentials
3. Modify `/authorize` to redirect to Azure AD
4. Modify `/token` to exchange code with Azure AD
5. Keep same cookie issuance - no frontend changes needed

See main README for full migration guide.

## Scripts

- `npm run dev` - Start dev server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run typecheck` - Type check without emitting
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema to database
- `npm run db:migrate` - Create migration
- `npm run db:seed` - Seed initial data
- `npm run db:studio` - Open Prisma Studio
- `npm run generate-keys` - Generate RSA key pair

## Troubleshooting

**Database connection failed:**
- Check PostgreSQL is running
- Verify `DATABASE_URL` in `.env`
- Ensure database exists

**Key files not found:**
- Run `npm run generate-keys`
- Check `keys/` directory exists
- Verify paths in `.env`

**CORS errors:**
- Add frontend URL to `ALLOWED_ORIGINS` in `.env`
- Ensure `credentials: true` in CORS config

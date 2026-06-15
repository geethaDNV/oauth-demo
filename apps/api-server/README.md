# API Server

Protected REST API server that validates OAuth 2.0 access tokens.

## Features

- ✅ JWT token validation (local + introspect fallback)
- ✅ httpOnly cookie-based authentication
- ✅ Token refresh endpoint proxy
- ✅ Automatic token revocation tracking
- ✅ CORS with credentials support
- ✅ Rate limiting

## Directory Structure

```
src/
├── index.ts                    # Application entry point
├── lib/
│   ├── prisma.ts              # Database client (if needed)
│   └── logger.ts              # Pino logger setup
├── middleware/
│   ├── auth.middleware.ts     # Token validation middleware
│   ├── cors.middleware.ts     # CORS configuration
│   ├── error.middleware.ts    # Global error handler
│   └── logger.middleware.ts   # Request logging
├── routes/
│   ├── auth.routes.ts         # /auth/* endpoints (refresh, logout, me)
│   └── resources.routes.ts    # /api/resources/* example protected routes
└── utils/
    ├── token-validator.ts     # JWT validation logic
    └── env.ts                 # Environment configuration
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
PORT=3000
AUTH_SERVER_INTROSPECT_URL=http://localhost:3001/introspect
AUTH_SERVER_REVOKE_URL=http://localhost:3001/revoke
API_SERVER_SECRET=your-secure-secret-here
ALLOWED_ORIGINS=http://localhost:4200
```

## Development

```bash
# Start dev server
npm run dev

# Type check
npm run typecheck

# Build
npm run build

# Start production
npm start
```

## API Endpoints

### Authentication Endpoints

- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - Logout and revoke tokens
- `GET /auth/me` - Get current user info (protected)

### Resource Endpoints (examples)

- `GET /api/resources` - List resources (protected)
- `GET /api/resources/:id` - Get resource by ID (protected)

All protected routes require a valid `access_token` cookie.

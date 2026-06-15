# API Server

Protected REST API server for the OAuth 2.0 PKCE application.

## 📖 Documentation

For comprehensive documentation, see **[docs/step4/](../../docs/step4/README.md)**

### Quick Links

- [Getting Started](../../docs/step4/01_GETTING_STARTED.md) - Setup and configuration
- [Testing Guide](../../docs/step4/02_TESTING.md) - Testing endpoints
- [Token Validation](../../docs/step4/03_TOKEN_VALIDATION.md) - Validation strategy
- [Security](../../docs/step4/04_SECURITY.md) - Security best practices
- [Troubleshooting](../../docs/step4/05_TROUBLESHOOTING.md) - Common issues

## 🚀 Quick Start

```bash
# 1. Copy environment variables
cp .env.example .env

# 2. Edit .env with your configuration
# IMPORTANT: API_SERVER_SECRET must match auth-server

# 3. Install dependencies (from project root)
npm install

# 4. Start development server
npm run dev
```

## 🎯 Overview

The API Server provides:

- **Protected REST endpoints** requiring OAuth 2.0 authentication
- **Hybrid token validation** (local JWT verification + introspect fallback)
- **Cookie-based authentication** (httpOnly cookies for security)
- **CORS support** for cross-origin requests with credentials
- **Example resource API** demonstrating protected routes

## 🏗️ Architecture

```
Token Validation Strategy:
1. Local JWT verification (~1ms) - Fast path
2. Revocation cache check (~0.1ms) - Logout support
3. Auth server introspect (~50ms) - Fallback
```

## 📋 Prerequisites

- ✅ Auth server running on port 3001
- ✅ PostgreSQL database running
- ✅ Node.js 22+
- ✅ Environment variables configured

## 🔑 Endpoints

### Public
- `GET /api/health` - Health check

### Protected (require authentication)
- `GET /auth/me` - Get current user info
- `GET /api/resources` - List all resources
- `GET /api/resources/:id` - Get single resource
- `POST /api/resources` - Create resource
- `DELETE /api/resources/:id` - Delete resource

### Auth Management
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - Logout and revoke tokens

## ⚙️ Configuration

### Environment Variables

```bash
# Server
PORT=3000
NODE_ENV=development

# Auth Server Integration
AUTH_SERVER_INTROSPECT_URL=http://localhost:3001/introspect
AUTH_SERVER_REVOKE_URL=http://localhost:3001/revoke
AUTH_SERVER_PUBLIC_KEY_URL=http://localhost:3001/public-key

# Shared secret (must match auth-server)
API_SERVER_SECRET=your-secure-secret-here-min-32-chars

# CORS
ALLOWED_ORIGINS=http://localhost:4200,https://portal.dnv.com

# Logging
LOG_LEVEL=info
```

## 🛠️ Development

```bash
# Development mode (auto-reload)
npm run dev

# Type checking
npm run typecheck

# Build for production
npm run build

# Start production server
npm start

# Run tests
npm test
```

## 🔒 Security Features

- ✅ HttpOnly cookies (XSS protection)
- ✅ RS256 JWT signature verification
- ✅ CORS with credentials support
- ✅ Token revocation on logout
- ✅ Rate limiting (recommended for production)
- ✅ Secure cookies in production (HTTPS only)

## 📦 Tech Stack

- **Runtime**: Node.js 22+
- **Framework**: Express 5
- **Language**: TypeScript 5.x (strict mode)
- **JWT**: `jose` library (RS256)
- **Logging**: `pino` with `pino-pretty`
- **Validation**: `zod`
- **Testing**: `vitest`

## 🧪 Testing

```bash
# Run tests
npm test

# Test with UI
npm run test:ui

# Test specific endpoint
curl -b cookies.txt http://localhost:3000/auth/me
```

See the [Testing Guide](../../docs/step4/02_TESTING.md) for comprehensive testing instructions.

## 🐛 Troubleshooting

Common issues:

- **Server won't start**: Check environment variables and auth server status
- **CORS errors**: Verify `ALLOWED_ORIGINS` includes your frontend URL
- **401 errors**: Ensure cookies are being sent (`withCredentials: true`)
- **Token validation fails**: Check that auth server is running and keys are valid

See the [Troubleshooting Guide](../../docs/step4/05_TROUBLESHOOTING.md) for detailed solutions.

## 📊 Project Structure

```
api-server/
├── src/
│   ├── config/
│   │   └── index.ts              # Configuration loader
│   ├── middleware/
│   │   ├── corsMiddleware.ts     # CORS setup
│   │   ├── errorHandler.ts       # Global error handler
│   │   ├── requestLogger.ts      # HTTP request logger
│   │   └── validateToken.ts      # Token validation middleware
│   ├── routes/
│   │   ├── api.routes.ts         # Protected API routes
│   │   ├── auth.routes.ts        # Auth management routes
│   │   └── index.ts              # Route aggregator
│   ├── utils/
│   │   ├── logger.ts             # Pino logger
│   │   ├── publicKeyCache.ts     # Public key caching
│   │   └── revocationCache.ts    # Token revocation cache
│   └── index.ts                  # Server entry point
├── .env.example
├── Dockerfile
├── package.json
├── tsconfig.json
└── README.md
```

## 🚀 Production Deployment

Before deploying to production:

1. ✅ Set `NODE_ENV=production`
2. ✅ Use strong `API_SERVER_SECRET` (32+ characters)
3. ✅ Configure HTTPS (sets `secure: true` on cookies)
4. ✅ Update `ALLOWED_ORIGINS` to production URLs only
5. ✅ Set `LOG_LEVEL=info` or `warn`
6. ✅ Implement rate limiting
7. ✅ Set up monitoring and alerts

See the [Security Guide](../../docs/step4/04_SECURITY.md) for a complete production checklist.

## 📚 Related Documentation

- [Step 3: Auth Server](../../docs/step3/README.md)
- [Shared Types](../../packages/shared-types/)
- [OAuth 2.0 PKCE Flow](../../docs/oauth-pkce-codegen-prompt.md)

## 🤝 Contributing

When making changes:

1. Update TypeScript types in `shared-types` if needed
2. Add tests for new functionality
3. Update relevant documentation in `docs/step4/`
4. Ensure `npm run typecheck` passes
5. Test with auth server integration

## 📄 License

MIT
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

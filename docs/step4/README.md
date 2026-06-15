# Step 4: API Server Documentation

Welcome to the API Server documentation! This step covers the protected REST API that validates OAuth 2.0 tokens and serves your application's backend.

## 📚 Documentation Index

1. **[Getting Started](01_GETTING_STARTED.md)** - Setup and configuration
   - Environment setup
   - Installation
   - Running the server
   - Verification

2. **[Testing](02_TESTING.md)** - Endpoint testing and validation
   - End-to-end OAuth flow
   - Testing all endpoints
   - Error scenarios
   - Automated test scripts

3. **[Token Validation](03_TOKEN_VALIDATION.md)** - Deep dive into validation strategy
   - Hybrid validation approach
   - Local JWT verification
   - Revocation cache
   - Introspect fallback
   - Performance benchmarks

4. **[Security](04_SECURITY.md)** - Security best practices
   - Cookie security
   - CORS configuration
   - Secret management
   - Production hardening
   - Threat scenarios

5. **[Troubleshooting](05_TROUBLESHOOTING.md)** - Common issues and solutions
   - Server startup issues
   - CORS errors
   - Authentication failures
   - Performance debugging

## 🎯 Quick Start

```bash
# 1. Setup environment
cd apps/api-server
cp .env.example .env
# Edit .env with your configuration

# 2. Install dependencies
npm install

# 3. Start server (development)
npm run dev

# 4. Verify server is running
curl http://localhost:3000/api/health
```

## 🏗️ Architecture Overview

The API Server provides:

- **Protected REST API** - Endpoints requiring authentication
- **Token Validation** - Hybrid local/remote verification
- **Cookie-Based Auth** - HttpOnly cookies for security
- **CORS Support** - Cross-origin requests with credentials
- **Error Handling** - Consistent error responses

## 📋 Prerequisites

Before starting this step, ensure you have completed:

- ✅ **Step 1**: Shared types package
- ✅ **Step 2**: Database setup (Prisma)
- ✅ **Step 3**: Auth server running on port 3001

## 🔑 Key Features

### Hybrid Token Validation

Three-tier validation strategy:
1. **Local JWT verification** (~1ms) - Fast path
2. **Revocation cache** (~0.1ms) - Logout support
3. **Introspect fallback** (~50ms) - Reliability

### Cookie Security

All tokens delivered via httpOnly cookies:
- `access_token` - 15-minute JWT, path: `/`
- `refresh_token` - 7-day token, path: `/auth/refresh`

Benefits:
- ✅ XSS protection
- ✅ Automatic attachment
- ✅ Secure by default

### Endpoints

**Public:**
- `GET /api/health` - Health check

**Protected (require authentication):**
- `GET /auth/me` - Get current user
- `GET /api/resources` - List resources
- `GET /api/resources/:id` - Get single resource
- `POST /api/resources` - Create resource
- `DELETE /api/resources/:id` - Delete resource

**Auth Management:**
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - Logout and revoke tokens

## 🚀 Next Steps

After completing the API server setup:

1. **Test the endpoints** - Follow [Testing Guide](02_TESTING.md)
2. **Understand validation** - Read [Token Validation](03_TOKEN_VALIDATION.md)
3. **Harden for production** - Review [Security Guide](04_SECURITY.md)
4. **Build the frontend** - Proceed to Step 5 (Angular UI)

## 📊 Flow Diagram

```
┌─────────────┐
│   Browser   │
│  (Angular)  │
└─────────────┘
       │
       │ 1. Request with cookies
       │    (access_token, refresh_token)
       ▼
┌─────────────────────────────────────┐
│          API Server (3000)          │
│                                     │
│  ┌──────────────────────────────┐  │
│  │    CORS Middleware           │  │
│  │    - Validate origin         │  │
│  │    - Allow credentials       │  │
│  └──────────────────────────────┘  │
│              │                      │
│              ▼                      │
│  ┌──────────────────────────────┐  │
│  │  Token Validation Middleware │  │
│  │  1. Local JWT verify         │  │
│  │  2. Check revocation cache   │  │
│  │  3. Introspect fallback      │──┼─┐
│  └──────────────────────────────┘  │ │
│              │                      │ │
│              ▼                      │ │
│  ┌──────────────────────────────┐  │ │
│  │     Route Handlers           │  │ │
│  │     /auth/me                 │  │ │
│  │     /api/resources/*         │  │ │
│  └──────────────────────────────┘  │ │
└─────────────────────────────────────┘ │
                                        │
       ┌────────────────────────────────┘
       │ 3. Introspect (if needed)
       ▼
┌─────────────────────────────────────┐
│       Auth Server (3001)            │
│                                     │
│  ┌──────────────────────────────┐  │
│  │  POST /introspect            │  │
│  │  - Verify token              │  │
│  │  - Check revocation (DB)     │  │
│  │  - Return active status      │  │
│  └──────────────────────────────┘  │
│                                     │
│  ┌──────────────────────────────┐  │
│  │  GET /public-key             │  │
│  │  - Return RSA public key     │  │
│  │  - Cached by API server      │  │
│  └──────────────────────────────┘  │
└─────────────────────────────────────┘
```

## 🛠️ Development Commands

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

# Clean build artifacts
npm run clean
```

## 📦 Dependencies

**Runtime:**
- `express` - Web framework
- `jose` - JWT verification
- `cookie-parser` - Cookie handling
- `cors` - CORS middleware
- `pino` - Logging
- `zod` - Validation

**Dev:**
- `typescript` - TypeScript compiler
- `tsx` - Development server
- `vitest` - Testing

## 🔍 Monitoring

### Logs

```bash
# Set log level
LOG_LEVEL=debug  # trace, debug, info, warn, error, fatal

# Watch logs
npm run dev
```

### Metrics to Track

- Request rate (by endpoint)
- Error rate (4xx, 5xx)
- Token validation method (local vs introspect)
- Revocation cache hit rate
- Public key cache refresh rate

## 📖 Additional Resources

- [OAuth 2.0 RFC 6749](https://datatracker.ietf.org/doc/html/rfc6749)
- [OAuth 2.0 Token Introspection RFC 7662](https://datatracker.ietf.org/doc/html/rfc7662)
- [JWT Best Practices RFC 8725](https://datatracker.ietf.org/doc/html/rfc8725)
- [OAuth 2.0 Security Best Practices](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-security-topics)

## ⚠️ Important Notes

### Development vs Production

| Feature | Development | Production |
|---------|-------------|------------|
| Cookie `secure` flag | `false` | `true` |
| Cookie `domain` | omitted | `.dnv.com` |
| HTTPS | Optional | **Required** |
| `LOG_LEVEL` | `debug` | `info` |
| `NODE_ENV` | `development` | `production` |

### Common Gotchas

1. **API_SERVER_SECRET must match** between auth-server and api-server
2. **ALLOWED_ORIGINS** must include your frontend URL
3. **Auth server must be running** before starting API server
4. **Public key fetched on startup** - restart if auth server keys change
5. **Revocation cache is in-memory** - lost on restart (use Redis in prod)

## 🎓 Learning Path

1. Start with [Getting Started](01_GETTING_STARTED.md) to set up
2. Follow [Testing Guide](02_TESTING.md) to verify everything works
3. Read [Token Validation](03_TOKEN_VALIDATION.md) to understand internals
4. Review [Security](04_SECURITY.md) before going to production
5. Keep [Troubleshooting](05_TROUBLESHOOTING.md) handy for issues

---

**Ready to begin?** Start with [Getting Started](01_GETTING_STARTED.md) →

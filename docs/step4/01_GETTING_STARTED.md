# API Server - Getting Started

This guide covers setting up and running the API Server, which provides protected REST endpoints for your OAuth 2.0 application.

## Overview

The API Server is a Node.js/Express application that:
- Validates OAuth 2.0 access tokens (JWT with RS256)
- Provides protected REST API endpoints
- Implements hybrid token validation (local JWT verification + introspect fallback)
- Manages token refresh and logout flows
- Uses httpOnly cookies for token delivery

## Prerequisites

Before starting the API server, ensure you have:

1. **Auth Server running** on port 3001 (see [step3 documentation](../step3/01_GETTING_STARTED.md))
2. **PostgreSQL database** running and migrated
3. **Node.js 22+** installed
4. **Environment variables** configured (see below)

## Environment Setup

### 1. Copy Example Environment File

```bash
cd apps/api-server
cp .env.example .env
```

### 2. Configure Environment Variables

Edit `.env` with your settings:

```bash
# Server Configuration
PORT=3000
NODE_ENV=development

# Auth Server Integration
AUTH_SERVER_INTROSPECT_URL=http://localhost:3001/introspect
AUTH_SERVER_REVOKE_URL=http://localhost:3001/revoke
AUTH_SERVER_PUBLIC_KEY_URL=http://localhost:3001/public-key

# Shared secret for authenticating with auth server
# IMPORTANT: Must match API_SERVER_SECRET in auth-server/.env
API_SERVER_SECRET=your-secure-secret-here-change-in-production

# CORS Configuration
ALLOWED_ORIGINS=http://localhost:4200,https://portal.dnv.com

# Logging
LOG_LEVEL=info  # Options: trace, debug, info, warn, error, fatal
```

### 3. Important Configuration Notes

**API_SERVER_SECRET:**
- Must be at least 32 characters long
- Must match the secret in `auth-server/.env`
- Used to authenticate API server when calling the introspect endpoint
- Change this in production!

**ALLOWED_ORIGINS:**
- Comma-separated list of allowed origins
- Must include your frontend URL (e.g., `http://localhost:4200`)
- Required for CORS to work with credentials

## Installation

From the project root:

```bash
# Install all dependencies
npm install

# Or install just for api-server
cd apps/api-server
npm install
```

## Running the Server

### Development Mode (with auto-reload)

```bash
# From project root
npm run dev -w @oauth-demo/api-server

# Or from apps/api-server
npm run dev
```

The server will:
- Start on port 3000 (or PORT from .env)
- Auto-reload on code changes
- Show pretty-printed logs
- Attempt to fetch the auth server's public key on startup

### Production Mode

```bash
# Build TypeScript
npm run build

# Start production server
npm start
```

## Verifying the Server

### Health Check

The API server provides a health check endpoint that doesn't require authentication:

```bash
curl http://localhost:3000/api/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2026-06-15T10:30:00.000Z",
  "service": "api-server"
}
```

### Check Startup Logs

You should see logs indicating:

```
✓ Auth server public key cached successfully
✓ API Server started
  port: 3000
  nodeEnv: development
  allowedOrigins: ["http://localhost:4200", "https://portal.dnv.com"]
```

## Next Steps

- [Testing the API Server](02_TESTING.md) - Learn how to test endpoints
- [Token Validation](03_TOKEN_VALIDATION.md) - Understand the validation strategy
- [Security](04_SECURITY.md) - Security best practices
- [Troubleshooting](05_TROUBLESHOOTING.md) - Common issues and solutions

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                      API Server                          │
│                                                          │
│  ┌────────────┐  ┌──────────────┐  ┌─────────────────┐ │
│  │   CORS     │→ │   Request    │→ │  Cookie Parser  │ │
│  │ Middleware │  │    Logger    │  │                 │ │
│  └────────────┘  └──────────────┘  └─────────────────┘ │
│                                                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │              Routes                               │  │
│  │  /api/health      - Health check (public)         │  │
│  │  /auth/me         - Get current user (protected)  │  │
│  │  /auth/refresh    - Refresh access token          │  │
│  │  /auth/logout     - Logout and revoke tokens      │  │
│  │  /api/resources/* - Protected resource endpoints  │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │         Token Validation Middleware               │  │
│  │  1. Local JWT verification (cached public key)    │  │
│  │  2. Check revocation cache                        │  │
│  │  3. Fallback to introspect endpoint               │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  ┌────────────┐  ┌──────────────┐                       │
│  │ Public Key │  │  Revocation  │                       │
│  │   Cache    │  │    Cache     │                       │
│  └────────────┘  └──────────────┘                       │
└─────────────────────────────────────────────────────────┘
                    ↓                    ↑
         ┌──────────────────────────────────────┐
         │        Auth Server (port 3001)       │
         │  - /public-key (get public key)      │
         │  - /introspect (validate tokens)     │
         │  - /token (refresh tokens)           │
         │  - /revoke (logout)                  │
         └──────────────────────────────────────┘
```

## Key Features

### Hybrid Token Validation

The API server uses a hybrid approach for maximum performance and reliability:

1. **Fast Path**: Local JWT verification using cached public key
2. **Revocation Check**: In-memory cache of revoked JTIs
3. **Fallback**: Introspect endpoint for expired/invalid tokens

This provides:
- ⚡ Fast validation (no network call for valid tokens)
- 🔒 Immediate revocation support (logout)
- 🛡️ Fallback for edge cases

### Cookie-Based Authentication

All tokens are delivered via httpOnly cookies:
- **access_token**: JWT with 15-minute expiration, path: `/`
- **refresh_token**: Opaque token with 7-day expiration, path: `/auth/refresh`

Benefits:
- Immune to XSS attacks
- Automatic attachment to requests
- No token storage in JavaScript

### CORS with Credentials

Configured to support cross-origin requests with cookies:
- Dynamic origin validation
- `credentials: true` for cookie support
- Proper preflight handling

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | 3000 | Server port |
| `NODE_ENV` | No | development | Environment (development/production/test) |
| `AUTH_SERVER_INTROSPECT_URL` | Yes | - | Auth server introspect endpoint |
| `AUTH_SERVER_REVOKE_URL` | Yes | - | Auth server revoke endpoint |
| `AUTH_SERVER_PUBLIC_KEY_URL` | Yes | - | Auth server public key endpoint |
| `API_SERVER_SECRET` | Yes | - | Shared secret for auth server (min 32 chars) |
| `ALLOWED_ORIGINS` | Yes | - | Comma-separated list of allowed origins |
| `LOG_LEVEL` | No | info | Log level (trace/debug/info/warn/error/fatal) |

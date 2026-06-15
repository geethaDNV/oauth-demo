# OAuth 2.0 PKCE Full Stack System

Production-ready monorepo implementing OAuth 2.0 Authorization Code Flow with PKCE.

## Architecture

```
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│   Angular   │─────▶│ API Server  │─────▶│Auth Server  │
│  Frontend   │◀─────│  (Node.js)  │◀─────│  (OAuth2)   │
│  (Port 4200)│      │ (Port 3000) │      │ (Port 3001) │
└─────────────┘      └─────────────┘      └─────────────┘
                            │                     │
                            └──────────┬──────────┘
                                       │
                                 ┌─────▼─────┐
                                 │ PostgreSQL│
                                 │ Database  │
                                 └───────────┘
```

## Project Structure

```
oauth-demo/
├── apps/
│   ├── auth-server/         # OAuth 2.0 Authorization Server
│   ├── api-server/          # Protected REST API
│   └── fe/                  # Angular 21 Frontend
├── packages/
│   └── shared-types/        # Shared TypeScript interfaces
├── package.json             # Root workspace config
└── tsconfig.base.json       # Base TypeScript config
```

## Technology Stack

### Backend
- **Runtime:** Node.js 24
- **Framework:** Express 5
- **Language:** TypeScript 5.x (strict mode)
- **Database:** PostgreSQL + Prisma ORM
- **JWT:** jose (RS256 asymmetric signing)
- **Security:** argon2, httpOnly cookies, PKCE

### Frontend
- **Framework:** Angular 21 (Standalone Components)
- **State:** NgRx Signal Store
- **Reactivity:** Angular Signals

## Prerequisites

- Node.js >= 22.0.0
- PostgreSQL >= 14
- npm >= 10.0.0

## Quick Start

1. **Verify your setup (automated):**
   ```bash
   .\test-setup.ps1
   ```
   This tests Node.js 22, installs dependencies, configures the database, and validates everything.

2. **Start development servers** (after implementation):
   ```bash
   # Terminal 1: Auth Server
   npm run dev:auth
   
   # Terminal 2: API Server
   npm run dev:api
   
   # Terminal 3: Frontend
   npm run dev:fe
   ```

For detailed setup instructions, see [GETTING_STARTED.md](GETTING_STARTED.md).

For testing the current setup, see [TEST_SETUP.md](TEST_SETUP.md).

## Prerequisites

- Node.js >= 22.0.0
- PostgreSQL >= 14 (or cloud database like Neon)
- npm >= 10.0.0

## Available Scripts

- `npm run dev:auth` - Start auth server in dev mode
- `npm run dev:api` - Start API server in dev mode
- `npm run dev:fe` - Start frontend in dev mode
- `npm run build:all` - Build all projects
- `npm run typecheck` - Type check all projects
- `npm run db:studio` - Open Prisma Studio
- `npm run db:seed` - Seed database

## Security Features

- ✅ OAuth 2.0 Authorization Code Flow with PKCE
- ✅ JWT with RS256 asymmetric signing
- ✅ httpOnly cookies (no token exposure to JavaScript)
- ✅ Refresh token rotation with replay detection
- ✅ Session inactivity timeout (30 minutes)
- ✅ Proactive token refresh (2 minutes before expiry)
- ✅ Rate limiting on sensitive endpoints
- ✅ CORS with credentials support
- ✅ Password hashing with argon2

## Migration to Azure AD / Veracity ID

This architecture supports easy migration to enterprise identity providers. Only the auth-server needs modification - the Angular app and API server remain unchanged.

See `MIGRATION.md` for details.

## License

MIT

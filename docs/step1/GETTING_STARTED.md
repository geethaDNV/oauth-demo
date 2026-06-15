# Getting Started Guide

This guide will help you set up and run the OAuth 2.0 PKCE Full Stack System.

## 🚀 Quick Start (Automated Test)

Want to verify everything works in one command? Run this:

```powershell
.\test-setup.ps1
```

This automated script will:
- ✅ Check Node.js 22 compatibility
- ✅ Install all dependencies
- ✅ Build shared types
- ✅ Generate RSA keys
- ✅ Connect to Neon PostgreSQL
- ✅ Apply database schema
- ✅ Seed test data
- ✅ Run type checks

**If all tests pass**, you're ready! Skip to [Next Steps](#next-steps---implementation).

**If you prefer manual setup**, continue with the sections below.

---

## What Has Been Created

### ✅ Part 1 - Shared Types Package
- Complete TypeScript type definitions in `packages/shared-types/`
- Includes: User, JWT, OAuth Client, Auth Code, Refresh Token types
- Type guards and utility functions

### ✅ Part 2 - Database Schema (Prisma)
- Comprehensive Prisma schema in `apps/auth-server/prisma/schema.prisma`
- Models: User, OAuthClient, AuthCode, RefreshToken, RevokedJti, Session
- Database seed script with test user and OAuth client
- Key generation script for RSA keys

### ✅ Project Structure
```
oauth-demo/
├── apps/
│   ├── auth-server/        ✅ OAuth 2.0 server skeleton
│   ├── api-server/         ✅ REST API skeleton
│   └── fe/                 ✅ Angular frontend skeleton
├── packages/
│   └── shared-types/       ✅ Complete with types
├── package.json            ✅ Workspace configuration
├── tsconfig.base.json      ✅ Base TypeScript config
├── docker-compose.yml      ✅ Local dev orchestration
└── README.md               ✅ Documentation
```

## Prerequisites

Before you begin, ensure you have:

- ✅ Node.js 22 or higher ([Download](https://nodejs.org/))
- ✅ PostgreSQL 14 or higher (or use cloud PostgreSQL like Neon)
- ✅ npm 10 or higher (comes with Node.js)
- ✅ Git (optional, for version control)

Check your versions:
```powershell
node --version    # Should be v22.x.x or higher
npm --version     # Should be v10.x.x or higher
```

## Step-by-Step Setup

### Step 1: Install Dependencies

```powershell
# From the root directory
npm install
```

This will install dependencies for all workspaces (shared-types, auth-server, api-server, fe).

### Step 2: Set Up PostgreSQL Database

**Option A: Use Neon PostgreSQL (Recommended - Already Configured)**

Your `.env.example` already contains a Neon PostgreSQL connection string:
```
DATABASE_URL=postgresql://replacewithurl
```

Just copy `.env.example` to `.env` in Step 3 and you're ready!

**Option B: Local PostgreSQL**

```powershell
# Create database
psql -U postgres
CREATE DATABASE oauthdev;
CREATE USER oauthdev WITH PASSWORD 'oauthdev';
GRANT ALL PRIVILEGES ON DATABASE oauthdev TO oauthdev;
\q
```

Then update `DATABASE_URL` in `.env` to:
```
DATABASE_URL=postgresql://oauthdev:oauthdev@localhost:5432/oauthdev
```

**Option C: Docker PostgreSQL**

```powershell
docker-compose up -d postgres
```

### Step 3: Configure Auth Server

```powershell
# Copy environment file
cd apps\auth-server
copy .env.example .env

# Edit .env and update if needed:
# - DATABASE_URL (if using different credentials)
# - API_SERVER_SECRET (change in production)
# - SESSION_SECRET (change in production)
```

### Step 4: Generate RSA Keys

```powershell
# Still in apps/auth-server
npm run generate-keys
```

This creates:
- `keys/private.pem` - Private key for JWT signing
- `keys/public.pem` - Public key for verification

⚠️ **Never commit private.pem to git!** (Already in .gitignore)

### Step 5: Set Up Database Schema

```powershell
# Still in apps/auth-server

# Apply schema to database
npm run db:push

# Seed initial data
npm run db:seed
```

You should see:
```
✅ OAuth client created: angular-ui
✅ Test user created: testuser (test@dnv.com)
   Password: Password123!
```

### Step 6: Configure API Server

```powershell
cd ..\api-server
copy .env.example .env

# Edit .env and ensure API_SERVER_SECRET matches auth-server
```

### Step 7: Configure Frontend

```powershell
cd ..\fe\src\environments
copy environment.example.ts environment.ts
copy environment.prod.example.ts environment.prod.ts
```

## Running the Application

### Option 1: Run All Services Separately (Recommended for Development)

Open **three terminal windows**:

**Terminal 1 - Auth Server:**
```powershell
cd apps\auth-server
npm run dev
```
Server starts at http://localhost:3001

**Terminal 2 - API Server:**
```powershell
cd apps\api-server
npm run dev
```
Server starts at http://localhost:3000

**Terminal 3 - Frontend:**
```powershell
cd apps\fe
npm run dev
```
App starts at http://localhost:4200

### Option 2: Docker Compose (Once Backend Code is Implemented)

```powershell
docker-compose up -d
```

## Next Steps - Implementation

You've completed **Part 1** and **Part 2** of the prompt. Next steps:

### 🔨 Part 3: Implement Auth Server
- [ ] Create middleware (CORS, rate limiter, error handler, logger)
- [ ] Implement `/authorize` endpoint
- [ ] Implement `/login` endpoint  
- [ ] Implement `/token` endpoint (authorization_code + refresh_token grants)
- [ ] Implement `/introspect` endpoint
- [ ] Implement `/revoke` endpoint
- [ ] Implement `/public-key` endpoint
- [ ] Implement `/health` endpoint

### 🔨 Part 4: Implement API Server
- [ ] Create token validation middleware (hybrid local + introspect)
- [ ] Implement `/auth/refresh` endpoint
- [ ] Implement `/auth/logout` endpoint
- [ ] Implement `/auth/me` endpoint
- [ ] Create example protected routes (`/api/resources`)

### 🔨 Part 5: Implement Angular Frontend
- [ ] Set up Angular 21 project (if using CLI: `ng new`)
- [ ] Create NgRx Signal Store for auth state
- [ ] Create auth service with PKCE logic
- [ ] Create session service with timers
- [ ] Create HTTP interceptor with refresh logic
- [ ] Create auth guard
- [ ] Create callback component
- [ ] Create session expiry dialog
- [ ] Create dashboard

### 🔨 Part 6: Testing & Validation
- [ ] Test full OAuth flow
- [ ] Test token refresh
- [ ] Test session timeout
- [ ] Test logout
- [ ] Load testing

## Testing the Database

View your data with Prisma Studio:

```powershell
cd apps\auth-server
npm run db:studio
```

Opens at http://localhost:5555

## Test Credentials

After seeding:
- **Username:** `testuser`
- **Email:** `test@dnv.com`
- **Password:** `Password123!`

## Troubleshooting

### Database Connection Error
```
Error: Can't reach database server
```
**Solution:** Ensure PostgreSQL is running and DATABASE_URL is correct

### Port Already in Use
```
Error: Port 3001 already in use
```
**Solution:** Kill the process or change PORT in .env

### Module Not Found
```
Error: Cannot find module '@shared/types'
```
**Solution:** Build shared-types first:
```powershell
cd packages\shared-types
npm run build
```

### Prisma Client Not Generated
```
Error: @prisma/client not generated
```
**Solution:**
```powershell
cd apps\auth-server
npm run db:generate
```

## Useful Commands

```powershell
# Type check all projects
npm run typecheck

# Clean all build artifacts
npm run clean

# View database
npm run db:studio

# Reset database (⚠️ deletes all data)
cd apps\auth-server
npm run db:reset

# Generate new keys
cd apps\auth-server
npm run generate-keys
```

## Architecture Recap

```
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│   Angular   │─────▶│ API Server  │─────▶│Auth Server  │
│  (Port 4200)│◀─────│ (Port 3000) │◀─────│ (Port 3001) │
└─────────────┘      └─────────────┘      └─────────────┘
                            │                     │
                            └──────────┬──────────┘
                                       │
                                 ┌─────▼─────┐
                                 │ PostgreSQL│
                                 └───────────┘
```

**Token Flow:**
1. User → Auth Server (login)
2. Auth Server → User (httpOnly cookies with access + refresh tokens)
3. User → API Server (cookies auto-attached)
4. API Server → Auth Server (token validation via introspect)
5. API Server → User (protected data)

## Security Checklist

Before deploying to production:

- [ ] Change `API_SERVER_SECRET` to a strong random value
- [ ] Change `SESSION_SECRET` to a strong random value
- [ ] Use environment-specific `DATABASE_URL`
- [ ] Set `NODE_ENV=production`
- [ ] Enable `secure: true` on cookies (HTTPS only)
- [ ] Configure proper CORS origins (no wildcards)
- [ ] Set up rate limiting in production
- [ ] Use strong passwords for database users
- [ ] Never commit `.env` files or `private.pem`
- [ ] Set up SSL/TLS certificates
- [ ] Configure proper logging (remove sensitive data)
- [ ] Set up monitoring and alerts

## What's Next?

Now that the foundation is ready, you can either:

1. **Continue with the prompt** - Feed Part 3, 4, 5 to an AI to generate the implementation
2. **Implement manually** - Use the READMEs and type definitions as your guide
3. **Hybrid approach** - Generate code with AI, then refine and customize

The database schema, types, and project structure follow best practices and are ready for implementation!

---

**Need help?** Check the individual README files in each package:
- [Auth Server README](apps/auth-server/README.md)
- [API Server README](apps/api-server/README.md)
- [Frontend README](apps/fe/README.md)

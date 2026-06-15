# OAuth Server - Getting Started Guide

This guide will walk you through setting up and running the OAuth 2.0 Authorization Server.

## Prerequisites

- Node.js 22+
- PostgreSQL 14+
- npm 10+

## Step 1: Environment Setup

1. **Navigate to the auth-server directory:**
   ```bash
   cd apps/auth-server
   ```

2. **Copy the environment template:**
   ```bash
   cp .env.example .env
   ```

3. **Edit `.env` and configure your settings:**
   ```env
   PORT=3001
   NODE_ENV=development
   DATABASE_URL=postgresql://oauthdev:oauthdev@localhost:5432/oauthdev
   
   JWT_PRIVATE_KEY_PATH=./keys/private.pem
   JWT_PUBLIC_KEY_PATH=./keys/public.pem
   
   ACCESS_TOKEN_TTL_SECONDS=900
   REFRESH_TOKEN_TTL_DAYS=7
   AUTH_CODE_TTL_SECONDS=300
   
   ALLOWED_ORIGINS=http://localhost:4200,https://portal.dnv.com
   
   API_SERVER_SECRET=your-secure-secret-change-in-production-min-20-chars
   SESSION_SECRET=your-session-secret-change-in-production-min-20-chars
   
   IDENTITY_PROVIDER=custom
   ```

## Step 2: Generate RSA Keys

Generate the RSA key pair for JWT signing:

```bash
npm run generate-keys
```

This will create:
- `keys/private.pem` - RSA private key (2048-bit)
- `keys/public.pem` - RSA public key

**⚠️ Important:** Never commit `private.pem` to version control!

## Step 3: Database Setup

1. **Ensure PostgreSQL is running:**
   ```bash
   # Check if PostgreSQL is running
   pg_isready
   ```

2. **Create the database:**
   ```bash
   createdb oauthdev
   # Or using psql:
   psql -U postgres -c "CREATE DATABASE oauthdev;"
   ```

3. **Run Prisma migrations:**
   ```bash
   npm run db:migrate
   ```

4. **Seed the database with test data:**
   ```bash
   npm run db:seed
   ```

   This creates:
   - OAuth Client: `clientId: 'angular-ui'`
   - Test User: `username: 'testuser'`, `password: 'Password123!'`

## Step 4: Install Dependencies

From the repository root:

```bash
npm install
```

Or from the auth-server directory:

```bash
npm install
```

## Step 5: Start the Server

**Development mode (with hot reload):**
```bash
npm run dev
```

**Production mode:**
```bash
npm run build
npm start
```

The server will start on `http://localhost:3001`.

## Step 6: Verify Installation

1. **Check health endpoint:**
   ```bash
   curl http://localhost:3001/health
   ```

   Expected response:
   ```json
   {
     "status": "ok",
     "timestamp": "2026-06-15T10:30:00.000Z"
   }
   ```

2. **Check public key endpoint:**
   ```bash
   curl http://localhost:3001/public-key
   ```

   Expected response:
   ```json
   {
     "publicKey": "-----BEGIN PUBLIC KEY-----\n...",
     "algorithm": "RS256"
   }
   ```

## Docker Setup (Alternative)

If you prefer using Docker:

```bash
# From the repository root
docker-compose up auth-server
```

## Troubleshooting

### Error: "Failed to load JWT keys"

**Solution:** Run `npm run generate-keys` to create the RSA key pair.

### Error: "Failed to connect to database"

**Solution:** 
- Verify PostgreSQL is running: `pg_isready`
- Check `DATABASE_URL` in `.env` is correct
- Ensure database exists: `psql -l | grep oauthdev`

### Error: "API_SERVER_SECRET must be at least 20 characters"

**Solution:** Update `API_SERVER_SECRET` and `SESSION_SECRET` in `.env` with secure random strings (min 20 chars).

### Port 3001 already in use

**Solution:** Either stop the process using port 3001, or change `PORT` in `.env`.

## Next Steps

Proceed to [02_TESTING.md](./02_TESTING.md) to learn how to test the OAuth server endpoints.

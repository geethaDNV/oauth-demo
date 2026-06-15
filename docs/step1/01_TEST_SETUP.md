# Testing What's Been Created So Far

This guide will help you verify that Part 1 (Shared Types) and Part 2 (Database Schema) are working correctly with Node.js 22 and your Neon PostgreSQL database.

## ✅ Prerequisites Check

First, verify your Node.js version:

```powershell
node --version
```

Should show `v22.x.x` or higher. ✅

```powershell
npm --version
```

Should show `v10.x.x` or higher. ✅

## Step 1: Install Dependencies

From the root directory:

```powershell
cd c:\Users\GEEB\source\repos\sanbox\oauth-demo
npm install
```

**Expected result:**
- Dependencies installed for all workspaces
- No errors about Node version compatibility

**If you see errors:**
- Clear cache: `npm cache clean --force`
- Delete node_modules: `rm -r -fo node_modules`
- Delete package-lock.json: `rm package-lock.json`
- Try again: `npm install`

## Step 2: Verify Shared Types Package

Test that TypeScript types compile:

```powershell
cd packages\shared-types
npm run build
```

**Expected result:**
```
✓ Compiled successfully
dist/index.js created
dist/index.d.ts created
```

**Verify output:**
```powershell
ls dist
```

Should show `index.js` and `index.d.ts` files.

## Step 3: Configure Auth Server with Neon Database

```powershell
cd ..\..\apps\auth-server
copy .env.example .env
```

Your `.env` should already have the Neon database URL:
```
DATABASE_URL=postgresql://neondb_owner
```

**Important:** The other secrets should be changed:

Edit `.env` and set:
```env
API_SERVER_SECRET=my-secure-secret-123
SESSION_SECRET=my-session-secret-456
```

## Step 4: Generate RSA Keys

Still in `apps/auth-server`:

```powershell
npm run generate-keys
```

**Expected output:**
```
🔐 Generating RSA key pair for JWT signing...

✅ Private key saved: C:\Users\GEEB\...\oauth-demo\apps\auth-server\keys\private.pem
   (Permissions: 600 - owner read/write only)
✅ Public key saved: C:\Users\GEEB\...\oauth-demo\apps\auth-server\keys\public.pem
   (Permissions: 644 - world readable)

🎉 RSA key pair generated successfully!
```

**Verify keys were created:**
```powershell
ls keys
```

Should show `private.pem` and `public.pem`.

## Step 5: Test Database Connection

Generate Prisma client:

```powershell
npm run db:generate
```

**Expected output:**
```
✔ Generated Prisma Client
```

## Step 6: Apply Database Schema to Neon

Push the schema to your Neon database:

```powershell
npm run db:push
```

**Expected output:**
```
🚀  Your database is now in sync with your Prisma schema. Done in Xms

✔ Generated Prisma Client
```

**This creates:**
- `users` table
- `oauth_clients` table
- `auth_codes` table
- `refresh_tokens` table
- `revoked_jtis` table
- `sessions` table

**If you get connection errors:**
1. Check your internet connection
2. Verify the Neon database URL is correct
3. Ensure your IP is allowed in Neon dashboard (if IP restrictions are enabled)

## Step 7: Seed Test Data

```powershell
npm run db:seed
```

**Expected output:**
```
🌱 Starting database seed...
📦 Creating OAuth client...
✅ OAuth client created: angular-ui
👤 Creating test user...
✅ Test user created: testuser (test@dnv.com)
   Password: Password123!

✨ Seed completed successfully!

📋 Summary:
   • OAuth Clients: 1
   • Users: 1

🔐 Test Credentials:
   Username: testuser
   Email: test@dnv.com
   Password: Password123!
```

## Step 8: Verify Data in Neon

**Option A: Using Prisma Studio**

```powershell
npm run db:studio
```

Opens at http://localhost:5555

You should see:
- **users** table with 1 row (testuser)
- **oauth_clients** table with 1 row (angular-ui)

**Option B: Using Neon Console**

Go to https://console.neon.tech/ and run SQL:

```sql
SELECT * FROM users;
SELECT * FROM oauth_clients;
```

## Step 9: Type Check Everything

From root directory:

```powershell
cd c:\Users\GEEB\source\repos\sanbox\oauth-demo
npm run typecheck
```

**Expected output:**
```
> @oauth-demo/shared-types@1.0.0 typecheck
> tsc --noEmit

> @oauth-demo/auth-server@1.0.0 typecheck
> tsc --noEmit

> @oauth-demo/api-server@1.0.0 typecheck
> tsc --noEmit
```

No errors = ✅ Everything type-checks correctly!

## Step 10: Build All Packages

```powershell
npm run build:all
```

**Expected output:**
```
✓ shared-types built successfully
✓ auth-server built successfully
✓ api-server built successfully
```

## ✅ Success Checklist

If all steps passed, you should have:

- [x] Node.js 22 installed and working
- [x] All npm dependencies installed
- [x] Shared types package compiled (`packages/shared-types/dist/`)
- [x] RSA key pair generated (`apps/auth-server/keys/`)
- [x] Database schema applied to Neon PostgreSQL
- [x] Test data seeded (testuser + angular-ui client)
- [x] All TypeScript code type-checks without errors
- [x] All packages build successfully

## 🎉 What Works So Far

### ✅ Shared Types Package
- All TypeScript interfaces defined
- Type guards implemented
- Compiles without errors
- Can be imported by other packages

### ✅ Database Schema
- All 6 tables created in Neon
- Foreign key relationships working
- Indexes created for performance
- Seed data populated successfully

### ✅ Infrastructure
- npm workspaces configured
- TypeScript strict mode enabled
- Path aliases working
- Build pipeline functional

## 🚧 What's Not Implemented Yet

The following are **not yet implemented** (Part 3-5 of the prompt):

- ❌ Auth server endpoints (`/authorize`, `/login`, `/token`, etc.)
- ❌ Auth server middleware (CORS, rate limiting, error handling)
- ❌ API server endpoints (`/auth/refresh`, `/auth/me`, etc.)
- ❌ API server token validation
- ❌ Angular frontend application
- ❌ PKCE flow implementation
- ❌ Session management and timers

## Troubleshooting

### Error: "Cannot find module '@shared/types'"

**Solution:**
```powershell
cd packages\shared-types
npm run build
```

### Error: "P1001: Can't reach database server"

**Solution:**
1. Check internet connection
2. Verify DATABASE_URL in `.env`
3. Test connection manually:
   ```powershell
   cd apps\auth-server
   npx prisma db pull
   ```

### Error: "Prisma Client not generated"

**Solution:**
```powershell
cd apps\auth-server
npm run db:generate
```

### Error: "Key files not found"

**Solution:**
```powershell
cd apps\auth-server
npm run generate-keys
```

### Error: Node version mismatch

**Solution:**
Your Node.js 22 should work now. If you still see version errors:
1. Clear npm cache: `npm cache clean --force`
2. Delete node_modules: `rm -r -fo node_modules`
3. Reinstall: `npm install`

## Next Steps

Now that the foundation is tested and working, you can:

1. **Continue with Part 3:** Implement auth-server endpoints and middleware
2. **Continue with Part 4:** Implement api-server endpoints
3. **Continue with Part 5:** Set up Angular frontend

Or use AI to generate the implementation code from the original prompt!

## Quick Smoke Test Script

Want a one-command test? Save this as `test-setup.ps1`:

```powershell
# Quick setup verification script
Write-Host "`n🧪 Testing OAuth Demo Setup...`n" -ForegroundColor Cyan

Write-Host "1. Checking Node version..." -ForegroundColor Yellow
node --version

Write-Host "`n2. Building shared types..." -ForegroundColor Yellow
Set-Location packages\shared-types
npm run build
if ($LASTEXITCODE -eq 0) { Write-Host "✅ Shared types OK" -ForegroundColor Green } else { Write-Host "❌ Failed" -ForegroundColor Red }

Write-Host "`n3. Generating Prisma client..." -ForegroundColor Yellow
Set-Location ..\..\apps\auth-server
npm run db:generate
if ($LASTEXITCODE -eq 0) { Write-Host "✅ Prisma OK" -ForegroundColor Green } else { Write-Host "❌ Failed" -ForegroundColor Red }

Write-Host "`n4. Type checking..." -ForegroundColor Yellow
Set-Location ..\..
npm run typecheck
if ($LASTEXITCODE -eq 0) { Write-Host "✅ Type check OK" -ForegroundColor Green } else { Write-Host "❌ Failed" -ForegroundColor Red }

Write-Host "`n✅ Setup verification complete!`n" -ForegroundColor Green
```

Run with:
```powershell
.\test-setup.ps1
```

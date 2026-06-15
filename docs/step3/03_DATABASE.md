# OAuth Server - Database Management

This guide covers database operations, inspection, and maintenance.

## Database Schema Overview

The OAuth server uses PostgreSQL with Prisma ORM. The schema includes:

### Models

1. **User** - User accounts
2. **OAuthClient** - Registered OAuth clients
3. **AuthCode** - Authorization codes (PKCE)
4. **RefreshToken** - Refresh tokens with rotation support
5. **RevokedJti** - Revoked access token JTIs (logout)
6. **Session** - Express session store (auto-created by connect-pg-simple)

---

## Prisma Commands

### Generate Prisma Client

After modifying `schema.prisma`:

```bash
npm run db:generate
```

### Create Migration

```bash
npm run db:migrate
# Enter migration name when prompted
```

### Apply Migrations

```bash
npx prisma migrate deploy
```

### Reset Database (⚠️ Deletes all data)

```bash
npm run db:reset
```

### Seed Database

```bash
npm run db:seed
```

### Open Prisma Studio (Database GUI)

```bash
npm run db:studio
```

This opens a web interface at `http://localhost:5555` where you can:
- Browse all tables
- Edit records
- Run queries
- Inspect relationships

---

## Direct Database Queries

### Connect to PostgreSQL

```bash
psql postgresql://oauthdev:oauthdev@localhost:5432/oauthdev
```

### Useful Queries

#### 1. List all users

```sql
SELECT id, username, email, "createdAt" 
FROM "User";
```

#### 2. List all OAuth clients

```sql
SELECT "clientId", "clientName", "allowedRedirectUris" 
FROM "OAuthClient";
```

#### 3. View active authorization codes

```sql
SELECT 
  code, 
  "userId", 
  "clientId", 
  used, 
  "expiresAt",
  CASE 
    WHEN "expiresAt" < NOW() THEN 'expired'
    WHEN used = true THEN 'used'
    ELSE 'valid'
  END as status
FROM "AuthCode"
ORDER BY "createdAt" DESC
LIMIT 10;
```

#### 4. View active refresh tokens

```sql
SELECT 
  id,
  "userId",
  "clientId",
  revoked,
  "expiresAt",
  "replacedById",
  CASE 
    WHEN "expiresAt" < NOW() THEN 'expired'
    WHEN revoked = true THEN 'revoked'
    ELSE 'active'
  END as status
FROM "RefreshToken"
ORDER BY "createdAt" DESC;
```

#### 5. View revoked JTIs (logged out tokens)

```sql
SELECT jti, "expiresAt", "createdAt"
FROM "RevokedJti"
WHERE "expiresAt" > NOW()
ORDER BY "createdAt" DESC;
```

#### 6. Count tokens by user

```sql
SELECT 
  u.username,
  u.email,
  COUNT(rt.id) as refresh_token_count
FROM "User" u
LEFT JOIN "RefreshToken" rt ON u.id = rt."userId" 
  AND rt.revoked = false 
  AND rt."expiresAt" > NOW()
GROUP BY u.id, u.username, u.email;
```

#### 7. Find users with multiple active sessions

```sql
SELECT 
  u.username,
  COUNT(rt.id) as active_sessions
FROM "User" u
JOIN "RefreshToken" rt ON u.id = rt."userId"
WHERE rt.revoked = false 
  AND rt."expiresAt" > NOW()
GROUP BY u.id, u.username
HAVING COUNT(rt.id) > 1;
```

---

## Cleanup Operations

### Clean up expired authorization codes

```sql
DELETE FROM "AuthCode"
WHERE "expiresAt" < NOW();
```

### Clean up expired revoked JTIs

```sql
DELETE FROM "RevokedJti"
WHERE "expiresAt" < NOW();
```

### Clean up expired refresh tokens

```sql
DELETE FROM "RefreshToken"
WHERE "expiresAt" < NOW();
```

### Revoke all tokens for a user (force logout everywhere)

```sql
UPDATE "RefreshToken"
SET revoked = true
WHERE "userId" = '<user-id>';
```

### Revoke all tokens for a client

```sql
UPDATE "RefreshToken"
SET revoked = true
WHERE "clientId" = '<client-id>';
```

---

## Automated Cleanup (Cron Job)

Create a cleanup script to run periodically (e.g., daily at 2 AM).

**File: `scripts/cleanup-expired.ts`**

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function cleanup() {
  console.log('Starting cleanup...');

  // Delete expired auth codes
  const authCodes = await prisma.authCode.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  console.log(`Deleted ${authCodes.count} expired auth codes`);

  // Delete expired revoked JTIs
  const revokedJtis = await prisma.revokedJti.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  console.log(`Deleted ${revokedJtis.count} expired revoked JTIs`);

  // Delete expired refresh tokens
  const refreshTokens = await prisma.refreshToken.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  console.log(`Deleted ${refreshTokens.count} expired refresh tokens`);

  await prisma.$disconnect();
  console.log('Cleanup complete');
}

cleanup().catch(console.error);
```

**Run manually:**
```bash
tsx scripts/cleanup-expired.ts
```

**Schedule with cron (Linux/macOS):**
```bash
crontab -e
```

Add:
```
0 2 * * * cd /path/to/oauth-demo/apps/auth-server && npm exec tsx scripts/cleanup-expired.ts
```

**Schedule with Task Scheduler (Windows):**
- Create a scheduled task that runs daily at 2 AM
- Program: `npm.cmd`
- Arguments: `exec tsx scripts/cleanup-expired.ts`
- Start in: `C:\path\to\oauth-demo\apps\auth-server`

---

## Backup and Restore

### Backup Database

```bash
pg_dump -U oauthdev -d oauthdev -F c -b -v -f backup_$(date +%Y%m%d_%H%M%S).dump
```

### Restore Database

```bash
pg_restore -U oauthdev -d oauthdev -v backup_20260615_120000.dump
```

### Export specific table to CSV

```bash
psql -U oauthdev -d oauthdev -c "COPY \"User\" TO STDOUT CSV HEADER" > users.csv
```

---

## Database Monitoring

### Check table sizes

```sql
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### Check index usage

```sql
SELECT 
  schemaname,
  tablename,
  indexname,
  idx_scan,
  pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan ASC;
```

### Check connection count

```sql
SELECT count(*) as connections
FROM pg_stat_activity
WHERE datname = 'oauthdev';
```

---

## Troubleshooting

### Error: "relation does not exist"

**Solution:** Run migrations:
```bash
npm run db:migrate
```

### Error: "too many connections"

**Solution:** Check for connection leaks. Ensure `prisma.$disconnect()` is called on shutdown.

### Slow queries

**Solution:** 
1. Add indexes on frequently queried columns
2. Check query plans: `EXPLAIN ANALYZE <query>`
3. Monitor with Prisma query logging (enabled in dev mode)

### Database locked

**Solution:**
```sql
SELECT pg_terminate_backend(pid) 
FROM pg_stat_activity 
WHERE datname = 'oauthdev' 
  AND pid <> pg_backend_pid();
```

---

## Next Steps

Proceed to [04_SECURITY.md](./04_SECURITY.md) for security best practices and hardening.

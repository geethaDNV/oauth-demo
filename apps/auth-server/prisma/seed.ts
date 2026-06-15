/**
 * Database Seed Script
 * 
 * Creates initial data:
 * - OAuth client for Angular UI
 * - Test user account
 */

import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('🌱 Starting database seed...');

  // ============================================================================
  // Create OAuth Client for Angular UI
  // ============================================================================

  console.log('📦 Creating OAuth client...');
  
  const oauthClient = await prisma.oAuthClient.upsert({
    where: { clientId: 'angular-ui' },
    update: {},
    create: {
      clientId: 'angular-ui',
      clientName: 'Angular UI Application',
      allowedRedirectUris: [
        'http://localhost:4200/auth/callback',
        'https://portal.dnv.com/auth/callback',
      ],
    },
  });

  console.log(`✅ OAuth client created: ${oauthClient.clientId}`);

  // ============================================================================
  // Create Test User
  // ============================================================================

  console.log('👤 Creating test user...');

  const testUserPassword = 'Password123!';
  const passwordHash = await argon2.hash(testUserPassword, {
    type: argon2.argon2id,
    memoryCost: 65536, // 64 MB
    timeCost: 3,
    parallelism: 4,
  });

  const testUser = await prisma.user.upsert({
    where: { username: 'testuser' },
    update: {},
    create: {
      username: 'testuser',
      email: 'test@dnv.com',
      passwordHash,
    },
  });

  console.log(`✅ Test user created: ${testUser.username} (${testUser.email})`);
  console.log(`   Password: ${testUserPassword}`);

  // ============================================================================
  // Summary
  // ============================================================================

  console.log('\n✨ Seed completed successfully!\n');
  console.log('📋 Summary:');
  console.log(`   • OAuth Clients: 1`);
  console.log(`   • Users: 1`);
  console.log('\n🔐 Test Credentials:');
  console.log(`   Username: testuser`);
  console.log(`   Email: test@dnv.com`);
  console.log(`   Password: ${testUserPassword}`);
  console.log('\n');
}

main()
  .catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

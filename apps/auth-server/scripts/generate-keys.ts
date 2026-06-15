/**
 * RSA Key Pair Generator
 * 
 * Generates RS256 key pair for JWT signing:
 * - Private key: Used by auth-server to sign tokens
 * - Public key: Used by api-server to verify tokens
 */

import { generateKeyPair } from 'crypto';
import { writeFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const KEYS_DIR = join(__dirname, '..', 'keys');
const PRIVATE_KEY_PATH = join(KEYS_DIR, 'private.pem');
const PUBLIC_KEY_PATH = join(KEYS_DIR, 'public.pem');

async function generateKeys(): Promise<void> {
  console.log('🔐 Generating RSA key pair for JWT signing...\n');

  try {
    // Ensure keys directory exists
    await mkdir(KEYS_DIR, { recursive: true });

    // Generate RSA key pair
    const { publicKey, privateKey } = await new Promise<{
      publicKey: string;
      privateKey: string;
    }>((resolve, reject) => {
      generateKeyPair(
        'rsa',
        {
          modulusLength: 2048,
          publicKeyEncoding: {
            type: 'spki',
            format: 'pem',
          },
          privateKeyEncoding: {
            type: 'pkcs8',
            format: 'pem',
          },
        },
        (err, publicKey, privateKey) => {
          if (err) reject(err);
          else resolve({ publicKey, privateKey });
        }
      );
    });

    // Save private key
    await writeFile(PRIVATE_KEY_PATH, privateKey, { mode: 0o600 });
    console.log(`✅ Private key saved: ${PRIVATE_KEY_PATH}`);
    console.log('   (Permissions: 600 - owner read/write only)');

    // Save public key
    await writeFile(PUBLIC_KEY_PATH, publicKey, { mode: 0o644 });
    console.log(`✅ Public key saved: ${PUBLIC_KEY_PATH}`);
    console.log('   (Permissions: 644 - world readable)');

    console.log('\n🎉 RSA key pair generated successfully!\n');
    console.log('⚠️  IMPORTANT:');
    console.log('   • Keep private.pem secure and never commit to git');
    console.log('   • Share public.pem with API server for token verification');
    console.log('   • Keys are already in .gitignore');
    console.log('');
  } catch (error) {
    console.error('❌ Failed to generate keys:', error);
    process.exit(1);
  }
}

generateKeys();

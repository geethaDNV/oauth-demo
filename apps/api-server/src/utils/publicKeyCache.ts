import { importSPKI, KeyLike } from 'jose';
import { config } from '../config/index.js';
import { logger } from './logger.js';

/**
 * In-memory cache for the auth server's public key
 */
class PublicKeyCache {
  private publicKey: KeyLike | null = null;
  private lastFetchTime: number = 0;
  private readonly CACHE_TTL_MS = 3600000; // 1 hour

  /**
   * Fetch public key from auth server
   */
  async fetchPublicKey(): Promise<KeyLike> {
    try {
      logger.debug({ url: config.authServerPublicKeyUrl }, 'Fetching public key from auth server');
      
      const response = await fetch(config.authServerPublicKeyUrl);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch public key: ${response.status} ${response.statusText}`);
      }

      // Parse JSON response
      const data = await response.json() as { publicKey: string; algorithm: string };
      const publicKeyPem = data.publicKey;
      
      if (!publicKeyPem || publicKeyPem.trim().length === 0) {
        throw new Error('Received empty public key from auth server');
      }
      
      const key = await importSPKI(publicKeyPem, 'RS256');
      
      this.publicKey = key;
      this.lastFetchTime = Date.now();
      
      logger.info('Public key fetched and cached successfully');
      return key;
    } catch (error) {
      const errorDetails = {
        message: error instanceof Error ? error.message : 'Unknown error',
        cause: error instanceof Error ? error.cause : undefined,
        stack: error instanceof Error ? error.stack : undefined,
        url: config.authServerPublicKeyUrl,
      };
      logger.error(errorDetails, 'Failed to fetch public key from auth server');
      throw error;
    }
  }

  /**
   * Get public key from cache or fetch if expired/missing
   */
  async getPublicKey(): Promise<KeyLike> {
    const now = Date.now();
    const isCacheExpired = now - this.lastFetchTime > this.CACHE_TTL_MS;

    if (!this.publicKey || isCacheExpired) {
      return await this.fetchPublicKey();
    }

    return this.publicKey;
  }

  /**
   * Force refresh the cached public key
   */
  async refresh(): Promise<KeyLike> {
    return await this.fetchPublicKey();
  }

  /**
   * Clear the cached public key
   */
  clear(): void {
    this.publicKey = null;
    this.lastFetchTime = 0;
  }
}

export const publicKeyCache = new PublicKeyCache();

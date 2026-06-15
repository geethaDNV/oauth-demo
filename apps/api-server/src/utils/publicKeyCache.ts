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
      const response = await fetch(config.authServerPublicKeyUrl);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch public key: ${response.status} ${response.statusText}`);
      }

      const publicKeyPem = await response.text();
      const key = await importSPKI(publicKeyPem, 'RS256');
      
      this.publicKey = key;
      this.lastFetchTime = Date.now();
      
      logger.info('Public key fetched and cached successfully');
      return key;
    } catch (error) {
      logger.error({ error }, 'Failed to fetch public key from auth server');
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

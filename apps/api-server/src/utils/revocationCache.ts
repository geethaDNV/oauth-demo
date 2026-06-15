import { logger } from './logger.js';

/**
 * In-memory cache for revoked JWT IDs (jti)
 * Used to quickly check if an access token has been revoked (logged out)
 * without hitting the introspect endpoint every time
 */
class RevocationCache {
  private revokedJtis: Map<string, number> = new Map(); // jti -> expiresAt timestamp
  private readonly CLEANUP_INTERVAL_MS = 300000; // 5 minutes
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.startCleanup();
  }

  /**
   * Add a JWT ID to the revocation cache
   * @param jti - Unique token identifier
   * @param expiresAt - Unix timestamp (ms) when the token expires
   */
  add(jti: string, expiresAt: number): void {
    this.revokedJtis.set(jti, expiresAt);
    logger.debug({ jti, expiresAt }, 'Added JTI to revocation cache');
  }

  /**
   * Check if a JWT ID is in the revocation cache
   * @param jti - Unique token identifier
   * @returns true if the token is revoked
   */
  isRevoked(jti: string): boolean {
    const expiresAt = this.revokedJtis.get(jti);
    
    if (!expiresAt) {
      return false;
    }

    // If the token has expired, remove it from cache and return false
    // (expired tokens are already invalid, no need to track them)
    if (Date.now() > expiresAt) {
      this.revokedJtis.delete(jti);
      return false;
    }

    return true;
  }

  /**
   * Remove a JWT ID from the revocation cache
   * @param jti - Unique token identifier
   */
  remove(jti: string): void {
    this.revokedJtis.delete(jti);
  }

  /**
   * Clear all revoked JTIs from cache
   */
  clear(): void {
    this.revokedJtis.clear();
    logger.info('Revocation cache cleared');
  }

  /**
   * Get the number of revoked JTIs in cache
   */
  size(): number {
    return this.revokedJtis.size;
  }

  /**
   * Periodically clean up expired JTIs from cache
   */
  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      let removedCount = 0;

      for (const [jti, expiresAt] of this.revokedJtis.entries()) {
        if (now > expiresAt) {
          this.revokedJtis.delete(jti);
          removedCount++;
        }
      }

      if (removedCount > 0) {
        logger.debug({ removedCount, remainingCount: this.revokedJtis.size }, 'Cleaned up expired JTIs from revocation cache');
      }
    }, this.CLEANUP_INTERVAL_MS);

    // Don't keep the process alive just for this timer
    this.cleanupTimer.unref();
  }

  /**
   * Stop the cleanup timer
   */
  stopCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }
}

export const revocationCache = new RevocationCache();

import { Router } from 'express';
import 'express-async-errors';
import { authorizeHandler } from '../controllers/authorize.controller.js';
import { loginHandler } from '../controllers/login.controller.js';
import { tokenHandler } from '../controllers/token.controller.js';
import { introspectHandler } from '../controllers/introspect.controller.js';
import { revokeHandler } from '../controllers/revoke.controller.js';
import { healthHandler } from '../controllers/health.controller.js';
import { publicKeyHandler } from '../controllers/publicKey.controller.js';
import { loginRateLimiter, tokenRateLimiter } from '../middleware/rateLimiter.js';

export const router = Router();

// Health check (no rate limiting)
router.get('/health', healthHandler);

// Public key endpoint (for API server to cache)
router.get('/public-key', publicKeyHandler);

// OAuth endpoints
router.get('/authorize', authorizeHandler);
router.post('/login', loginRateLimiter, loginHandler);
router.post('/token', tokenRateLimiter, tokenHandler);
router.post('/introspect', introspectHandler);
router.post('/revoke', revokeHandler);

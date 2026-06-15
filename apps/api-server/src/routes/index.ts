import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { apiRouter, healthRouter } from './api.routes.js';

const router = Router();

// Health check (not protected)
router.use(healthRouter);

// Auth routes
router.use('/auth', authRouter);

// Protected API routes
router.use('/api', apiRouter);

export { router };

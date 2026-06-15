import rateLimit from 'express-rate-limit';

// Login endpoint rate limiter: 5 requests per 15 minutes per IP
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: {
    error: 'too_many_requests',
    message: 'Too many login attempts from this IP, please try again after 15 minutes',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
});

// Token endpoint rate limiter: 10 requests per minute
export const tokenRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: {
    error: 'too_many_requests',
    message: 'Too many token requests, please try again later',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// General API rate limiter: 100 requests per minute
export const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  message: {
    error: 'too_many_requests',
    message: 'Too many requests, please try again later',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

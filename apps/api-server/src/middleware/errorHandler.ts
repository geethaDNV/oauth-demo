import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';
import { config } from '../config/index.js';
import { ZodError } from 'zod';

/**
 * Standard error response shape
 */
interface ErrorResponse {
  error: string;
  message: string;
  statusCode: number;
  details?: unknown;
}

/**
 * Custom error class with status code
 */
export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Global error handler middleware
 * Must be registered last in the middleware chain
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Prevent sending response if already sent
  if (res.headersSent) {
    logger.warn('Headers already sent, skipping error handler');
    return;
  }

  // Log error with context
  logger.error(
    {
      err,
      method: req.method,
      url: req.url,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    },
    'Request error'
  );

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const response: ErrorResponse = {
      error: 'Validation Error',
      message: 'Invalid request data',
      statusCode: 400,
      details: err.errors,
    };
    res.status(400).json(response);
    return;
  }

  // Handle custom app errors
  if (err instanceof AppError) {
    const response: ErrorResponse = {
      error: err.name,
      message: err.message,
      statusCode: err.statusCode,
      details: err.details,
    };
    res.status(err.statusCode).json(response);
    return;
  }

  // Handle CORS errors
  if (err.message === 'Not allowed by CORS') {
    const response: ErrorResponse = {
      error: 'CORS Error',
      message: 'Origin not allowed',
      statusCode: 403,
    };
    res.status(403).json(response);
    return;
  }

  // Default to 500 Internal Server Error
  const response: ErrorResponse = {
    error: 'Internal Server Error',
    message: config.nodeEnv === 'production' 
      ? 'An unexpected error occurred' 
      : err.message,
    statusCode: 500,
  };

  res.status(500).json(response);
}

// Helper function to create common errors
export const createError = {
  unauthorized: (message = 'Unauthorized') => new AppError(401, message),
  forbidden: (message = 'Forbidden') => new AppError(403, message),
  notFound: (message = 'Not found') => new AppError(404, message),
  badRequest: (message = 'Bad request', details?: unknown) => new AppError(400, message, details),
  internal: (message = 'Internal server error') => new AppError(500, message),
};

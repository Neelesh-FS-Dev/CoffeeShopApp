import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ValidationError as SequelizeValidationError, UniqueConstraintError } from 'sequelize';
import { ApiError } from '../utils/ApiError';
import { logger } from '../config/logger';
import { config } from '../config';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: unknown;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err instanceof UniqueConstraintError) {
    statusCode = 409;
    message = 'Resource already exists';
    details = err.errors.map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof SequelizeValidationError) {
    statusCode = 400;
    message = 'Validation failed';
    details = err.errors.map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof Error) {
    message = err.message || message;
  }

  if (statusCode >= 500) {
    logger.error('Unhandled error:', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    details,
    ...(config.isProd ? {} : { stack: err instanceof Error ? err.stack : undefined }),
  });
}

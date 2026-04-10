import { Request, Response, NextFunction } from 'express';
import { UniqueConstraintError, ValidationError, ForeignKeyConstraintError } from 'sequelize';
import { AppError } from '../utils/response';
import { logger } from '../utils/logger';
import { config } from '../config/env';

interface ErrorResponse {
  success: false;
  message: string;
  errors?: unknown;
  stack?: string;
}

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  logger.error({
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userId: (req as any).user?.id,
  });

  let statusCode = 500;
  let message = 'Internal server error';
  let errors: unknown;

  // Operational errors (known, expected)
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  }

  // Sequelize unique constraint
  else if (err instanceof UniqueConstraintError) {
    statusCode = 409;
    message = 'Resource already exists';
    errors = err.errors.map((e) => ({ field: e.path, message: e.message }));
  }

  // Sequelize validation error
  else if (err instanceof ValidationError) {
    statusCode = 422;
    message = 'Validation error';
    errors = err.errors.map((e) => ({ field: e.path, message: e.message }));
  }

  // Sequelize foreign key error
  else if (err instanceof ForeignKeyConstraintError) {
    statusCode = 422;
    message = 'Referenced resource does not exist';
  }

  // JWT errors (handled in auth middleware, but just in case)
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  const response: ErrorResponse = {
    success: false,
    message,
    ...(errors && { errors }),
    ...(config.env === 'development' && { stack: err.stack }),
  };

  res.status(statusCode).json(response);
};

export const notFound = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
};

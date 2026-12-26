import { logger } from '../utils/logger.js';

export class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || err.code || 500;
  const httpStatus = Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 600
    ? statusCode
    : 500;

  logger.error(`${req.method} ${req.originalUrl} -> ${httpStatus}: ${err.message}`, {
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    details: err.details || err.response?.data,
  });

  const payload = {
    error: err.message || 'Internal Server Error',
  };

  if (err.details) {
    payload.details = err.details;
  } else if (err.response?.data?.error?.message) {
    payload.details = err.response.data.error.message;
  }

  res.status(httpStatus).json(payload);
}

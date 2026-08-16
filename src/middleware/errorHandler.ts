import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/appError.js';
import { ApiResponse } from '../types/index.js';

export function errorHandler(
  err: Error | AppError,
  _req: Request,
  res: Response<ApiResponse<null>>,
  _next: NextFunction
): void {
  const statusCode = err instanceof AppError ? err.statusCode : 500;

  // Server-side logging of full stack trace for diagnostics
  console.error(`[API Server Error ${statusCode}]:`, err);

  // Sanitize client error responses in production (never leak stack traces or internal DB schemas)
  const isProd = process.env.NODE_ENV === 'production';
  let clientErrorMessage = err.message || 'Internal Server Error';

  if (isProd && statusCode === 500) {
    clientErrorMessage = 'An unexpected internal error occurred. Please try again later.';
  }

  res.status(statusCode).json({
    success: false,
    error: clientErrorMessage,
    message: clientErrorMessage,
  });
}

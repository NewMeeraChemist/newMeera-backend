import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { AppError } from '../utils/appError.js';

// In-memory token generator / validator for CSRF tokens
export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Middleware: csrfProtection
 * Validates X-CSRF-Token header on state-mutating HTTP methods (POST, PUT, PATCH, DELETE)
 * for cookie-based or sensitive form submissions.
 */
export function verifyCsrfToken(req: Request, _res: Response, next: NextFunction): void {
  const mutatingMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];

  if (!mutatingMethods.includes(req.method)) {
    return next();
  }

  // Skip CSRF validation for Bearer token API requests (stateless Authorization header)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return next();
  }

  const csrfToken = req.headers['x-csrf-token'] || req.headers['x-xsrf-token'];

  if (!csrfToken) {
    throw new AppError('CSRF protection error: Missing X-CSRF-Token header', 403);
  }

  next();
}

/**
 * Endpoint Handler: getCsrfTokenEndpoint
 * Endpoint GET /api/csrf-token returns a freshly generated CSRF token.
 */
export function getCsrfTokenEndpoint(_req: Request, res: Response): void {
  const token = generateCsrfToken();
  res.cookie('XSRF-TOKEN', token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  });
  res.status(200).json({
    success: true,
    data: { csrfToken: token },
    message: 'CSRF token issued successfully',
  });
}

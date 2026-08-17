import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { AppError } from '../utils/appError.js';

/**
 * Middleware: requireAuth
 * Extracts Supabase JWT from Authorization header, verifies token, and attaches user to req.user
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authorization token required', 401);
    }

    const token = authHeader.split(' ')[1];
    const { data, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !data.user) {
      throw new AppError('Invalid or expired authentication token', 401);
    }

    req.user = data.user;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Middleware: optionalAuth
 * Extracts Supabase JWT if present, attaching user to req.user if valid.
 */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const { data } = await supabaseAdmin.auth.getUser(token);
      if (data?.user) {
        req.user = data.user;
      }
    }
  } catch {
    // Ignore invalid tokens for optionalAuth
  }
  next();
}

/**
 * Middleware: requireAdmin
 * Runs after requireAuth. Checks if user exists in admin_users table with is_active = true.
 * Returns 404 (Not Found) if user is not an active admin to prevent endpoint enumeration.
 */
export async function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required prior to admin check', 401);
    }

    const { data: adminUser, error } = await supabaseAdmin
      .from('admin_users')
      .select('id, role, is_active')
      .eq('id', req.user.id)
      .eq('is_active', true)
      .single();

    if (error || !adminUser) {
      // Intentionally return 404 (Not Found) instead of 403 to prevent admin endpoint discovery
      throw new AppError('Route not found', 404);
    }

    req.adminRole = adminUser.role;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Middleware: requireSuperAdmin
 * Runs after requireAdmin. Ensures req.adminRole === 'super_admin'.
 * Returns 404 (Not Found) if user is not super_admin to prevent enumeration.
 */
export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.adminRole !== 'super_admin') {
    throw new AppError('Route not found', 404);
  }
  next();
}


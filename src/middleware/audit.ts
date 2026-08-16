import { Request, Response, NextFunction } from 'express';
import { createAuditLog } from '../services/auditService.js';

export function auditLog(actionName: string, entityType: string = 'system') {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    // Continue route execution first
    next();

    // Log action asynchronously after response is initiated
    try {
      const clientIp =
        (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
      const entityId = req.params?.id || req.body?.id || undefined;

      await createAuditLog({
        adminId: req.user?.id,
        action: actionName,
        entityType: entityType,
        entityId: entityId,
        meta: {
          method: req.method,
          path: req.originalUrl,
          params: req.params,
          query: req.query,
        },
        ipAddress: clientIp,
      });
    } catch (err) {
      console.error('[Audit Middleware Warning] Failed to log audit action:', err);
    }
  };
}

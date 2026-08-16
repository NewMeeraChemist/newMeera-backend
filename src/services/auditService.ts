import { supabaseAdmin } from '../lib/supabaseAdmin.js';

export interface AuditLogPayload {
  adminId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  meta?: Record<string, unknown>;
  ipAddress?: string;
}

export async function createAuditLog(payload: AuditLogPayload): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from('audit_logs').insert({
      admin_id: payload.adminId || null,
      action: payload.action,
      entity_type: payload.entityType,
      entity_id: payload.entityId || null,
      meta: payload.meta || {},
      ip_address: payload.ipAddress || null,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error('[Audit Log Error] Failed to insert audit log record:', error.message);
    }
  } catch (err) {
    console.error('[Audit Log Exception]:', err);
  }
}

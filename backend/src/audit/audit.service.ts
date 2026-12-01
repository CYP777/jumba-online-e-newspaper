import type { Request } from "express";
import { logger } from "../common/logger";
import { AuditLog } from "./audit-log.model";

/**
 * Records an audit trail entry. Failures are logged but never break the request:
 * the audited action has already succeeded.
 */
export const audit = async (
  req: Request,
  action: string,
  resourceType: string,
  resourceId?: string,
  meta?: Record<string, unknown>,
) => {
  try {
    await AuditLog.create({ actorId: req.user?.id, action, resourceType, resourceId, meta, ip: req.ip });
  } catch (error) {
    logger.error("audit log write failed", { action, resourceType, resourceId, error: String(error) });
  }
};

import type { Request } from "express";
import prisma from "./client.js";
import { withTenantContext } from "./tenantContext.js";

type AuditInput = {
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
};

export const writeAuditLog = async (req: Request, input: AuditInput) => {
  const tenantId = (req as any).tenantId as string | undefined;
  if (!tenantId) return;

  await withTenantContext(prisma, tenantId, (tx) =>
    tx.auditLog.create({
      data: {
        tenantId,
        actorId: (req as any).employeeId ?? tenantId,
        actorRole: (req as any).userRole ?? "UNKNOWN",
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: input.metadata ? JSON.parse(JSON.stringify(input.metadata)) : undefined,
        ipAddress: req.ip,
        userAgent: req.get("user-agent")?.slice(0, 500),
      },
    })
  );
};

import cron from 'node-cron';
import prisma, { systemPrisma } from '../utils/client.js';
import { withTenantContext } from '../utils/tenantContext.js';
import type { Prisma } from '@prisma/client';
import { emitEvent } from './engine.js';

const EVENT_LOG_RETENTION_DAYS = 90;

type TenantEvent = { type: string; payload: any; tenantId: string };

async function collectTenantEvents(
  tenantId: string,
  collect: (tx: Prisma.TransactionClient) => Promise<TenantEvent[]>,
) {
  return withTenantContext(prisma, tenantId, collect);
}

async function processTenantBatch(
  tenantId: string,
  collect: (tx: Prisma.TransactionClient) => Promise<TenantEvent[]>,
) {
  try {
    // Claim records atomically inside the tenant transaction. Emit only after
    // commit so downstream work never observes an uncommitted claim.
    const events = await collectTenantEvents(tenantId, collect);
    for (const event of events) {
      await emitEvent(event.type, event.payload, event.tenantId);
    }
  } catch (err) {
    console.error(`Cron Error (tenant ${tenantId}):`, err);
  }
}

async function forEachTenant(
  collect: (tx: Prisma.TransactionClient, tenantId: string) => Promise<TenantEvent[]>,
) {
  // Tenant is the tenant registry, not tenant-owned application data. This
  // system-level enumeration must remain available to the scheduler.
  const tenants = await systemPrisma.tenant.findMany({ select: { id: true } });
  for (const tenant of tenants) {
    await processTenantBatch(tenant.id, (tx) => collect(tx, tenant.id));
  }
}

export const startCronJobs = () => {
  console.log("🚀 Starting Automation Cron Jobs");

  cron.schedule("*/10 * * * *", async () => {
    try {
      const now = new Date();
      await forEachTenant(async (tx, tenantId) => {
        const overdueTasks = await tx.task.findMany({
          where: {
            tenantId,
            dueDate: { lt: now },
            status: { not: "COMPLETED" },
            notifiedAt: null,
          },
        });

        const events: TenantEvent[] = [];
        for (const task of overdueTasks) {
          const claim = await tx.task.updateMany({
            where: {
              id: task.id,
              tenantId,
              notifiedAt: null,
              status: { not: "COMPLETED" },
            },
            data: { notifiedAt: now },
          });
          if (claim.count === 1) {
            events.push({ type: "TASK_OVERDUE", payload: task, tenantId });
          }
        }
        return events;
      });
    } catch (err) {
      console.error("Cron Error (Task Overdue):", err);
    }
  });

  cron.schedule("0 * * * *", async () => {
    try {
      const now = new Date();
      await forEachTenant(async (tx, tenantId) => {
        const leaves = await tx.leave.findMany({
          where: { tenantId, status: "PENDING", escalatedAt: null },
        });

        const events: TenantEvent[] = [];
        for (const leave of leaves) {
          const days = (leave.endDate.getTime() - leave.startDate.getTime()) / (1000 * 3600 * 24);
          if (days <= 3) continue;

          const claim = await tx.leave.updateMany({
            where: { id: leave.id, tenantId, escalatedAt: null, status: "PENDING" },
            data: { escalatedAt: now },
          });
          if (claim.count === 1) {
            events.push({ type: "LEAVE_LONG_DURATION", payload: leave, tenantId });
          }
        }
        return events;
      });
    } catch (err) {
      console.error("Cron Error (Leave Escalation):", err);
    }
  });

  cron.schedule("0 * * * *", async () => {
    try {
      const now = new Date();
      await forEachTenant(async (tx, tenantId) => {
        const projects = await tx.project.findMany({
          where: {
            tenantId,
            deadline: { lt: now },
            status: { not: "COMPLETED" },
            delayHandledAt: null,
          },
        });

        const events: TenantEvent[] = [];
        for (const project of projects) {
          const claim = await tx.project.updateMany({
            where: {
              id: project.id,
              tenantId,
              delayHandledAt: null,
              status: { not: "COMPLETED" },
            },
            data: { delayHandledAt: now },
          });
          if (claim.count === 1) {
            events.push({ type: "PROJECT_DELAYED", payload: project, tenantId });
          }
        }
        return events;
      });
    } catch (err) {
      console.error("Cron Error (Project Delay):", err);
    }
  });

  // EventLog is an explicitly system-scoped table; this retention task is not
  // run under a tenant context and needs a narrowly privileged service role.
  cron.schedule("17 3 * * *", async () => {
    try {
      const cutoff = new Date(Date.now() - EVENT_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
      const result = await systemPrisma.eventLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
      console.log(`🧹 Purged ${result.count} EventLog records older than ${EVENT_LOG_RETENTION_DAYS} days`);
    } catch (err) {
      console.error("Cron Error (EventLog Retention):", err);
    }
  });
};

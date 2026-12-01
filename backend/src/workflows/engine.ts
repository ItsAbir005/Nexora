import prisma, { systemPrisma } from '../utils/client.js';
import { withTenantContext } from '../utils/tenantContext.js';
import type { Prisma } from '@prisma/client';
import { Server } from 'socket.io';
import { NotificationType } from '@prisma/client';

let io: Server | null = null;

export const initWorkflowEngine = (socketServer: Server) => {
  io = socketServer;
};

type OutboundNotification = {
  userId: string;
  payload: {
    type: string;
    title: string;
    message: string;
  };
};

async function processRules(
  tx: Prisma.TransactionClient,
  eventType: string,
  payload: any,
  tenantId: string,
  outbound: OutboundNotification[],
) {
  const rules = await tx.automationRule.findMany({
    where: { trigger: eventType, isActive: true, tenantId },
  });

  for (const rule of rules) {
    switch (rule.action) {
      case "NOTIFY_MANAGER": {
        if (!payload.creatorId) break;
        const notification = {
          type: "TASK_OVERDUE",
          title: "Task Overdue",
          message: `Task "${payload.title}" is overdue.`,
        };
        await tx.notification.create({
          data: {
            tenantId,
            userId: payload.creatorId,
            type: NotificationType.TASK_OVERDUE,
            title: notification.title,
            message: notification.message,
          },
        });
        outbound.push({ userId: payload.creatorId, payload: notification });
        break;
      }
      case "ESCALATE_HR": {
        const hrUsers = await tx.employee.findMany({
          where: { tenantId, role: "HR" },
          select: { id: true },
        });
        for (const hr of hrUsers) {
          const notification = {
            type: "LEAVE_ESCALATION",
            title: "Leave Escalation",
            message: "A leave request exceeds 3 days and requires immediate HR approval.",
          };
          await tx.notification.create({
            data: {
              tenantId,
              userId: hr.id,
              type: NotificationType.LEAVE_ESCALATION,
              title: notification.title,
              message: notification.message,
            },
          });
          outbound.push({ userId: hr.id, payload: notification });
        }
        break;
      }
      case "CREATE_MEETING": {
        const room = await tx.room.create({
          data: {
            projectId: payload.id,
            name: `${payload.name} - Emergency Sync`,
          },
        });
        const notification = {
          type: "MEETING_CREATED",
          title: "Urgent Meeting Room Created",
          message: `Project delayed. Join meeting room now. Room: ${room.name}`,
        };
        await tx.notification.create({
          data: {
            tenantId,
            userId: payload.managerId,
            type: NotificationType.MEETING_CREATED,
            title: notification.title,
            message: notification.message,
          },
        });
        outbound.push({ userId: payload.managerId, payload: notification });
        break;
      }
      default:
        console.warn(`[Workflow Engine] Unknown action: ${rule.action}`);
    }
  }
}

export async function emitEvent(type: string, payload: any, tenantId: string) {
  try {
    // EventLog is intentionally system-scoped; all tenant-owned rule,
    // notification, employee, and room access happens in the scoped tx below.
    await systemPrisma.eventLog.create({ data: { type, payload } });

    const outbound: OutboundNotification[] = [];
    await withTenantContext(prisma, tenantId, async (tx) => {
      await processRules(tx, type, payload, tenantId, outbound);
    });

    // Publish only after the database transaction commits.
    for (const notification of outbound) {
      io?.to(notification.userId).emit("notification", notification.payload);
    }
  } catch (error) {
    console.error(`Workflow Engine Error [emitEvent:${type}]:`, error);
  }
}

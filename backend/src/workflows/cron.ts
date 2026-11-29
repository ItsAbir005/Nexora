import cron from 'node-cron';
import prisma from '../utils/client.js';
import { emitEvent } from './engine.js';

const EVENT_LOG_RETENTION_DAYS = 90;

export const startCronJobs = () => {
  console.log("🚀 Starting Automation Cron Jobs");

  // Claim each record atomically before emitting, so overlapping cron runs
  // cannot produce duplicate notifications for the same lifecycle event.
  cron.schedule("*/10 * * * *", async () => {
    try {
      const now = new Date();
      const overdueTasks = await prisma.task.findMany({
        where: {
          dueDate: { lt: now },
          status: { not: "COMPLETED" },
          notifiedAt: null,
        }
      });

      for (const task of overdueTasks) {
        const claim = await prisma.task.updateMany({
          where: { id: task.id, notifiedAt: null, status: { not: "COMPLETED" } },
          data: { notifiedAt: now },
        });
        if (claim.count === 1) {
          await emitEvent("TASK_OVERDUE", task, task.tenantId);
        }
      }
    } catch (err) {
      console.error("Cron Error (Task Overdue):", err);
    }
  });

  cron.schedule("0 * * * *", async () => {
    try {
      const now = new Date();
      const leaves = await prisma.leave.findMany({
        where: {
          status: "PENDING",
          escalatedAt: null,
        }
      });

      for (const leave of leaves) {
        const days = (leave.endDate.getTime() - leave.startDate.getTime()) / (1000 * 3600 * 24);
        if (days > 3) {
          const claim = await prisma.leave.updateMany({
            where: { id: leave.id, escalatedAt: null, status: "PENDING" },
            data: { escalatedAt: now },
          });
          if (claim.count === 1) {
            await emitEvent("LEAVE_LONG_DURATION", leave, leave.tenantId);
          }
        }
      }
    } catch (err) {
      console.error("Cron Error (Leave Escalation):", err);
    }
  });

  cron.schedule("0 * * * *", async () => {
    try {
      const now = new Date();
      const projects = await prisma.project.findMany({
        where: {
          deadline: { lt: now },
          status: { not: "COMPLETED" },
          delayHandledAt: null,
        }
      });

      for (const project of projects) {
        const claim = await prisma.project.updateMany({
          where: { id: project.id, delayHandledAt: null, status: { not: "COMPLETED" } },
          data: { delayHandledAt: now },
        });
        if (claim.count === 1) {
          await emitEvent("PROJECT_DELAYED", project, project.tenantId);
        }
      }
    } catch (err) {
      console.error("Cron Error (Project Delay):", err);
    }
  });

  // Keep workflow history bounded; retain the most recent 90 days.
  cron.schedule("17 3 * * *", async () => {
    try {
      const cutoff = new Date(Date.now() - EVENT_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
      const result = await prisma.eventLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
      console.log(`🧹 Purged ${result.count} EventLog records older than ${EVENT_LOG_RETENTION_DAYS} days`);
    } catch (err) {
      console.error("Cron Error (EventLog Retention):", err);
    }
  });
};

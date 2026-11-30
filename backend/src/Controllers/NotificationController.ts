import { Request, Response } from 'express';
import asyncHandler from 'express-async-handler';
import prisma from '../utils/client.js';
import ApiError from '../utils/ApiError.js';
import { withTenantContext } from '../utils/tenantContext.js';

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
export const getNotifications = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = (req as any).employeeId;
  const tenantId = (req as any).tenantId;
  if (!tenantId) throw new ApiError(401, "Tenant context missing");

  const notifications = await withTenantContext(prisma, tenantId, (tx) =>
    tx.notification.findMany({
      where: employeeId ? { userId: employeeId, tenantId } : { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
  );

  res.status(200).json(notifications);
});

// @desc    Mark all notifications as read
// @route   PATCH /api/notifications/read-all
// @access  Private
export const markAllAsRead = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = (req as any).employeeId;
  const tenantId = (req as any).tenantId;
  if (!tenantId) throw new ApiError(401, "Tenant context missing");

  await withTenantContext(prisma, tenantId, (tx) =>
    tx.notification.updateMany({
      where: employeeId ? { userId: employeeId, tenantId, read: false } : { tenantId, read: false },
      data: { read: true }
    }),
  );

  res.status(200).json({ message: "All notifications marked as read" });
});

// @desc    Mark a notification as read
// @route   PATCH /api/notifications/:id/read
// @access  Private
export const markAsRead = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const employeeId = (req as any).employeeId;
  const tenantId = (req as any).tenantId;
  if (!tenantId) throw new ApiError(401, "Tenant context missing");

  const updated = await withTenantContext(prisma, tenantId, async (tx) => {
    const notification = await tx.notification.findFirst({
      where: employeeId
        ? { id: id as string, userId: employeeId, tenantId }
        : { id: id as string, tenantId }
    });

    if (!notification) {
      throw new ApiError(404, "Notification not found");
    }

    return tx.notification.update({
      where: { id: id as string },
      data: { read: true }
    });
  });

  res.status(200).json(updated);
});

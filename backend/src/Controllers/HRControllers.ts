import { asyncHandler } from "../utils/AsyncHandler.js";
import prisma from "../utils/client.js";
import { writeAuditLog } from "../utils/auditLog.js";
import { getPagination, paginationMeta } from "../utils/pagination.js";
import { claimHrLeaveDecision } from "../Services/LeaveApprovalService.js";
import { withTenantContext } from "../utils/tenantContext.js";

//-----------------------------------------------------get Leave Requeste-----------------------------------------------------//

export const getHRLeaves = asyncHandler(async (req, res) => {
    const { tenantId } = req;

    if (!tenantId) return res.status(401).json({ message: "Unauthorized" });
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { tenantId };

    const [leave, total] = await withTenantContext(prisma, tenantId, (tx) =>
        Promise.all([
            tx.leave.findMany({
                where, skip, take: limit,
                orderBy: [{ appliedAt: "desc" }, { id: "asc" }],
                include: {
                    employee: {
                        select: {
                            firstName: true, lastName: true, email: true, role: true,
                            department: { select: { name: true } },
                        },
                    },
                    manager: { select: { firstName: true, lastName: true } },
                },
            }),
            tx.leave.count({ where }),
        ])
    );

    res.status(200).json({
        success: true,
        leave,
        pagination: paginationMeta(page, limit, total),
    });
});

//-----------------------------------------------------Update Leave Status-----------------------------------------------------//

export const updateLeaveStatus = asyncHandler(async (req, res) => {
  const { leaveId, hrStatus } = req.body;
  const { tenantId, employeeId } = req;

  if (!tenantId || !leaveId || !hrStatus) {
    return res.status(400).json({ message: "leaveId and hrStatus required" });
  }
  if (hrStatus !== "APPROVED" && hrStatus !== "REJECTED") {
    return res.status(400).json({ message: "hrStatus must be APPROVED or REJECTED" });
  }

  const result = await withTenantContext(prisma, tenantId, async (tx) => {
    const existingLeave = await tx.leave.findFirst({
      where: { id: leaveId, tenantId, status: "PENDING", managerStatus: "APPROVED" },
      select: { id: true, employeeId: true },
    });
    if (!existingLeave) return { kind: "conflict" } as const;

    const claim = await claimHrLeaveDecision(tx.leave, {
      leaveId,
      tenantId,
      employeeId,
      decision: hrStatus,
    });
    if (claim.count !== 1) return { kind: "conflict" } as const;

    const leave = await tx.leave.findFirst({
      where: { id: leaveId, tenantId },
      include: { employee: true },
    });
    if (!leave) return { kind: "not-found" } as const;

    const notification = await tx.notification.create({
      data: {
        userId: leave.employeeId,
        tenantId,
        title: "Leave Decision Finalized",
        message: `Your leave has been ${hrStatus === "APPROVED" ? "fully APPROVED by HR." : "REJECTED by HR."}`,
        type: "LEAVE",
      },
    });

    return { kind: "success", leave, notification } as const;
  });

  if (result.kind === "conflict") {
    return res.status(409).json({ message: "Leave was already processed or must be approved by its manager before HR can finalize it" });
  }
  if (result.kind === "not-found") {
    return res.status(404).json({ message: "Leave not found" });
  }

  await writeAuditLog(req, {
    action: `LEAVE_HR_${hrStatus}`,
    entityType: "Leave",
    entityId: leaveId,
    metadata: { employeeId: result.leave.employeeId },
  });

  if (req.io) req.io.to(result.leave.employeeId).emit("leave-updated", { leave: result.leave, notification: result.notification });
  res.json({ success: true, message: `Leave ${hrStatus} by HR`, leave: result.leave });
});


//-----------------------------------------------------HR Dashboard Stats-----------------------------------------------------//

export const getHrDashboardStats = asyncHandler(async (req, res) => {
  const tenantId = req.tenantId;
  if (!tenantId) return res.status(401).json({ message: "Unauthorized" });

  const dashboard = await withTenantContext(prisma, tenantId, async (tx) => {
    const [
      employeeCount,
      departmentCount,
      pendingLeaveCount,
      approvedLeaveCount,
      leavesStatusCounts,
      recentLeaves,
    ] = await Promise.all([
      tx.employee.count({ where: { tenantId, status: { not: "TERMINATED" } } }),
      tx.department.count({ where: { tenantId } }),
      tx.leave.count({
        where: {
          tenantId,
          status: "PENDING",
          employee: { status: { not: "TERMINATED" } }
        }
      }),
      tx.leave.count({
        where: {
          tenantId,
          status: "APPROVED",
          employee: { status: { not: "TERMINATED" } }
        }
      }),
      tx.leave.groupBy({
        by: ["status"],
        where: { tenantId },
        _count: { status: true }
      }),
      tx.leave.findMany({
        where: { tenantId, employee: { status: { not: "TERMINATED" } } },
        take: 5,
        orderBy: { appliedAt: "desc" },
        include: {
          employee: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
              role: true
            }
          }
        }
      })
    ]);

    return {
      employeeCount,
      departmentCount,
      pendingLeaveCount,
      approvedLeaveCount,
      leavesStatusCounts,
      recentLeaves,
    };
  });

  const chartData = dashboard.leavesStatusCounts.length > 0
    ? dashboard.leavesStatusCounts.map(item => ({
        name: item.status,
        value: item._count.status
      }))
    : [
        { name: "PENDING", value: 0 },
        { name: "APPROVED", value: 0 },
        { name: "REJECTED", value: 0 },
      ];

  const recentActivity = dashboard.recentLeaves.map(leave => ({
    id: leave.id,
    firstName: leave.employee.firstName,
    lastName: leave.employee.lastName,
    email: leave.employee.email,
    role: leave.employee.role,
    createdAt: leave.appliedAt,
    type: leave.type,
    status: leave.status,
  }));

  res.status(200).json({
    success: true,
    stats: {
      totalEmployees: dashboard.employeeCount,
      totalDepartments: dashboard.departmentCount,
      pendingLeaves: dashboard.pendingLeaveCount,
      approvedLeaves: dashboard.approvedLeaveCount
    },
    chartData,
    recentActivity
  });
});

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
        ]),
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

  const existingLeave = await withTenantContext(prisma, tenantId, (tx) => tx.leave.findFirst({
    where: { id: leaveId, tenantId, status: "PENDING", managerStatus: "APPROVED" },
    select: { id: true, employeeId: true },
  }));
  if (!existingLeave) {
    return res.status(409).json({ message: "Leave must be approved by its manager before HR can finalize it" });
  }

  const globalStatus = hrStatus === "APPROVED" ? "APPROVED" : "REJECTED";
  const claim = await withTenantContext(prisma, tenantId, (tx) => claimHrLeaveDecision(tx.leave, {
    leaveId,
    tenantId,
    employeeId,
    decision: hrStatus,
  }));
  if (claim.count !== 1) {
    return res.status(409).json({ message: "Leave was already processed. Refresh and try again." });
  }

  const leave = await withTenantContext(prisma, tenantId, (tx) => tx.leave.findFirst({
    where: { id: leaveId, tenantId },
    include: { employee: true },
  }));
  if (!leave) return res.status(404).json({ message: "Leave not found" });

  const notification = await withTenantContext(prisma, tenantId, (tx) => tx.notification.create({
    data: {
      userId: leave.employeeId,
      tenantId,
      title: "Leave Decision Finalized",
      message: `Your leave has been ${globalStatus === "APPROVED" ? "fully APPROVED by HR." : "REJECTED by HR."}`,
      type: "LEAVE",
    },
  }));

  await writeAuditLog(req, {
    action: `LEAVE_HR_${globalStatus}`,
    entityType: "Leave",
    entityId: leaveId,
    metadata: { employeeId: leave.employeeId },
  });

  if (req.io) req.io.to(leave.employeeId).emit("leave-updated", { leave, notification });
  res.json({ success: true, message: `Leave ${globalStatus} by HR`, leave });
});


//-----------------------------------------------------HR Dashboard Stats-----------------------------------------------------//

export const getHrDashboardStats = asyncHandler(async (req, res, next) => {
  const tenantId = req.tenantId;
  if (!tenantId) return res.status(401).json({ message: "Unauthorized" });

  // Counts
  const employeeCount = await withTenantContext(prisma, tenantId, (tx) => tx.employee.count({ where: { tenantId, status: { not: "TERMINATED" } } }));
  const departmentCount = await withTenantContext(prisma, tenantId, (tx) => tx.department.count({ where: { tenantId } }));
  const pendingLeaveCount = await withTenantContext(prisma, tenantId, (tx) => tx.leave.count({
    where: {
      tenantId,
      status: 'PENDING',
      employee: { status: { not: "TERMINATED" } }
    }
  }));
  const approvedLeaveCount = await withTenantContext(prisma, tenantId, (tx) => tx.leave.count({
    where: {
      tenantId,
      status: 'APPROVED',
      employee: { status: { not: "TERMINATED" } }
    }
  }));

  // Chart Data (Leaves grouped by status)
  const leavesStatusCounts = await withTenantContext(prisma, tenantId, (tx) => tx.leave.groupBy({
    by: ['status'],
    where: { tenantId },
    _count: {
      status: true
    }
  }));

  let chartData = [];
  if (leavesStatusCounts.length > 0) {
    chartData = leavesStatusCounts.map(item => ({
      name: item.status,
      value: item._count.status
    }));
  } else {
    chartData = [
      { name: "PENDING", value: 0 },
      { name: "APPROVED", value: 0 },
      { name: "REJECTED", value: 0 },
    ];
  }

  // Recent Leave Requests
  const recentLeaves = await withTenantContext(prisma, tenantId, (tx) => tx.leave.findMany({
    where: { tenantId, employee: { status: { not: "TERMINATED" } } },
    take: 5,
    orderBy: { appliedAt: 'desc' },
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
  }));

  const recentActivity = recentLeaves.map(leave => ({
    id: leave.id,
    firstName: leave.employee.firstName,
    lastName: leave.employee.lastName,
    email: leave.employee.email,
    role: leave.employee.role,
    createdAt: leave.appliedAt, // use appliedAt as createdAt for standard interface
    type: leave.type,
    status: leave.status,
  }));

  res.status(200).json({
    success: true,
    stats: {
      totalEmployees: employeeCount,
      totalDepartments: departmentCount,
      pendingLeaves: pendingLeaveCount,
      approvedLeaves: approvedLeaveCount
    },
    chartData,
    recentActivity
  });
});


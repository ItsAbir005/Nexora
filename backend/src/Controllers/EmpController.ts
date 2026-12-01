import { asyncHandler } from "../utils/AsyncHandler.js";
import prisma from "../utils/client.js";
import { writeAuditLog } from "../utils/auditLog.js";
import { getPagination, paginationMeta } from "../utils/pagination.js";
import { withTenantContext } from "../utils/tenantContext.js";

export const getEmpProjects = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const employee = await withTenantContext(prisma, tenantId, (tx) =>
        tx.employee.findFirst({
            where: { id: employeeId, tenantId },
            select: {
                projects: {
                    select: {
                        id: true,
                        name: true,
                        client: true,
                        description: true,
                        status: true,
                        deadline: true,
                        createdAt: true,
                        updatedAt: true,
                        manager: {
                            select: {
                                firstName: true,
                                lastName: true,
                                email: true
                            }
                        },
                        members: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                email: true
                            }
                        }
                    }
                }
            }
        })
    );

    res.status(200).json({ projects: employee?.projects || [] });
});

//---------------------------------------Leave Added---------------------------------------//

export const applyLeave = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const { type, startDate, endDate, reason } = req.body;
    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const leaveStart = new Date(startDate);
    const leaveEnd = new Date(endDate);
    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const employee = await tx.employee.findFirst({
            where: { id: employeeId, tenantId, status: "ACTIVE" },
            select: { id: true, departmentId: true },
        });
        if (!employee) {
            return { kind: "error", status: 404, message: "Active employee not found" } as const;
        }

        const overlap = await tx.leave.findFirst({
            where: {
                tenantId,
                employeeId,
                status: { in: ["PENDING", "APPROVED"] },
                startDate: { lte: leaveEnd },
                endDate: { gte: leaveStart },
            },
            select: { id: true },
        });
        if (overlap) {
            return { kind: "error", status: 409, message: "This leave request overlaps an existing pending or approved leave" } as const;
        }

        const departmentManager = employee.departmentId
            ? await tx.employee.findFirst({
                where: {
                    tenantId,
                    departmentId: employee.departmentId,
                    role: "MANAGER",
                    status: "ACTIVE",
                },
                select: { id: true },
            })
            : null;

        const project = departmentManager ? null : await tx.project.findFirst({
            where: { tenantId, members: { some: { id: employeeId } } },
            select: { managerId: true },
        });

        const resolvedManagerId = departmentManager?.id || project?.managerId || null;
        if (!resolvedManagerId) {
            return { kind: "error", status: 409, message: "No active manager is assigned to review your leave request" } as const;
        }

        const leave = await tx.leave.create({
            data: {
                tenantId,
                employeeId,
                managerId: resolvedManagerId,
                type,
                startDate: leaveStart,
                endDate: leaveEnd,
                reason,
                appliedAt: new Date()
            }
        });

        return { kind: "success", leave } as const;
    });

    if (result.kind === "error") {
        return res.status(result.status).json({ message: result.message });
    }

    await writeAuditLog(req, {
        action: "LEAVE_APPLIED",
        entityType: "Leave",
        entityId: result.leave.id,
        metadata: { type, startDate: leaveStart.toISOString(), endDate: leaveEnd.toISOString() }
    });
    res.status(201).json({ message: "Leave applied successfully", leave: result.leave });
});


//---------------------------------------Get Leave---------------------------------------//

export const getLeaves = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { tenantId, employeeId };
    const [leaves, total] = await withTenantContext(prisma, tenantId, (tx) =>
        Promise.all([
            tx.leave.findMany({
                where,
                skip,
                take: limit,
                orderBy: [{ appliedAt: "desc" }, { id: "asc" }],
                select: {
                    id: true, type: true, startDate: true, endDate: true, reason: true,
                    appliedAt: true, managerStatus: true, hrStatus: true, status: true,
                    hr: { select: { firstName: true, lastName: true } },
                    manager: { select: { firstName: true, lastName: true } },
                },
            }),
            tx.leave.count({ where }),
        ])
    );

    return res.status(200).json({ leaves, pagination: paginationMeta(page, limit, total) });
});

//---------------------------------------Get Employee Tasks---------------------------------------//

export const getEmpTasks = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const tasks = await withTenantContext(prisma, tenantId, (tx) =>
        tx.task.findMany({
            where: { tenantId, assigneeId: employeeId },
            include: {
                creator: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        role: true
                    }
                },
                project: {
                    select: {
                        id: true,
                        name: true,
                        client: true
                    }
                },
                _count: {
                    select: { comments: true }
                }
            },
            orderBy: { createdAt: "desc" }
        })
    );

    res.status(200).json({ success: true, tasks });
});

//---------------------------------------Update Task Status (Employee)---------------------------------------//

export const updateEmpTaskStatus = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const taskId = req.params.taskId as string;
    const { status } = req.body;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }
    if (!status) {
        return res.status(400).json({ message: "Status is required" });
    }

    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const claim = await tx.task.updateMany({
            where: { id: taskId, tenantId, assigneeId: employeeId },
            data: { status },
        });
        if (claim.count !== 1) return null;

        const updatedTask = await tx.task.findFirst({
            where: { id: taskId, tenantId },
            include: {
                creator: {
                    select: { id: true, firstName: true, lastName: true, email: true }
                }
            }
        });
        if (!updatedTask) return null;

        const assignee = await tx.employee.findFirst({
            where: { id: employeeId, tenantId },
            select: { firstName: true, lastName: true }
        });

        const notification = await tx.notification.create({
            data: {
                tenantId,
                userId: updatedTask.creatorId,
                title: "Task Status Updated",
                message: `${assignee?.firstName} ${assignee?.lastName || ''} updated the status of task: ${updatedTask.title} to ${status}`,
                type: "TASK"
            }
        });

        return { updatedTask, notification };
    });

    if (!result) {
        return res.status(404).json({ message: "Task not found or unauthorized" });
    }

    if (req.io) {
        req.io.to(result.updatedTask.creatorId).emit("task-updated", { task: result.updatedTask });
    }

    res.status(200).json({ success: true, message: "Task status updated successfully", task: result.updatedTask });
});

//---------------------------------------Get Employee Dashboard Stats---------------------------------------//

export const getEmpDashboardStats = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const stats = await withTenantContext(prisma, tenantId, async (tx) => {
        const [
            projectsCount,
            totalTasksCount,
            pendingTasksCount,
            inProgressTasksCount,
            completedTasksCount,
            pendingLeavesCount,
            approvedLeavesCount,
            recentTasks,
        ] = await Promise.all([
            tx.project.count({
                where: { tenantId, members: { some: { id: employeeId } } }
            }),
            tx.task.count({ where: { tenantId, assigneeId: employeeId } }),
            tx.task.count({ where: { tenantId, assigneeId: employeeId, status: "TODO" } }),
            tx.task.count({ where: { tenantId, assigneeId: employeeId, status: "IN_PROGRESS" } }),
            tx.task.count({ where: { tenantId, assigneeId: employeeId, status: "COMPLETED" } }),
            tx.leave.count({ where: { tenantId, employeeId, status: "PENDING" } }),
            tx.leave.count({ where: { tenantId, employeeId, status: "APPROVED" } }),
            tx.task.findMany({
                where: { tenantId, assigneeId: employeeId },
                orderBy: { createdAt: "desc" },
                take: 5,
                include: {
                    creator: { select: { firstName: true, lastName: true, role: true } },
                    project: { select: { id: true, name: true } },
                    _count: { select: { comments: true } }
                }
            })
        ]);

        return {
            projectsCount,
            totalTasksCount,
            pendingTasksCount,
            inProgressTasksCount,
            completedTasksCount,
            pendingLeavesCount,
            approvedLeavesCount,
            recentTasks,
        };
    });

    res.status(200).json({
        stats: {
            totalProjects: stats.projectsCount,
            totalTasks: stats.totalTasksCount,
            pendingTasks: stats.pendingTasksCount,
            inProgressTasks: stats.inProgressTasksCount,
            completedTasks: stats.completedTasksCount,
            pendingLeaves: stats.pendingLeavesCount,
            approvedLeaves: stats.approvedLeavesCount
        },
        recentActivity: stats.recentTasks.map((task) => ({
            id: task.id,
            title: task.title,
            action: `Assigned task: ${task.title}`,
            date: task.createdAt,
            status: task.status,
            priority: task.priority,
            project: task.project ? { id: task.project.id, name: task.project.name } : null,
            user: `${task.creator.firstName} ${task.creator.lastName || ''}`.trim(),
            creatorRole: task.creator.role,
            commentCount: task._count.comments
        }))
    });
});

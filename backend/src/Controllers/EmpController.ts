import { asyncHandler } from "../utils/AsyncHandler.js";
import prisma from "../utils/client.js";
import { writeAuditLog } from "../utils/auditLog.js";

export const getEmpProjects = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const projects = await prisma.employee.findFirst({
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
    });

    res.status(200).json({ projects: projects?.projects || [] });
});

//---------------------------------------Leave Added---------------------------------------//

export const applyLeave = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    const { type, startDate, endDate, reason } = req.body;
    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const employee = await prisma.employee.findFirst({
        where: { id: employeeId, tenantId, status: "ACTIVE" },
        select: { id: true, departmentId: true },
    });
    if (!employee) return res.status(404).json({ message: "Active employee not found" });

    const leaveStart = new Date(startDate);
    const leaveEnd = new Date(endDate);
    const overlap = await prisma.leave.findFirst({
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
        return res.status(409).json({ message: "This leave request overlaps an existing pending or approved leave" });
    }

    const departmentManager = employee?.departmentId
        ? await prisma.employee.findFirst({
            where: {
                tenantId,
                departmentId: employee.departmentId,
                role: "MANAGER",
                status: "ACTIVE",
            },
            select: { id: true },
        })
        : null;

    const project = departmentManager ? null : await prisma.project.findFirst({
        where: { tenantId, members: { some: { id: employeeId } } },
        select: { managerId: true },
    });

    const resolvedManagerId = departmentManager?.id || project?.managerId || null;
    if (!resolvedManagerId) {
        return res.status(409).json({ message: "No active manager is assigned to review your leave request" });
    }

    const newLeave = await prisma.leave.create({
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
    await writeAuditLog(req, { action: "LEAVE_APPLIED", entityType: "Leave", entityId: newLeave.id, metadata: { type, startDate: leaveStart.toISOString(), endDate: leaveEnd.toISOString() } });
    res.status(201).json({ message: "Leave applied successfully", leave: newLeave });
});


//---------------------------------------Get Leave---------------------------------------//

export const getLeaves = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const leave = await prisma.employee.findFirst({
        where: { id: employeeId, tenantId },
        select: {
            leaves:{
                select: {
                    id: true,
                    type: true,
                    startDate: true,
                    endDate: true,
                    reason: true,
                    appliedAt: true,
                    managerStatus: true,
                    hrStatus: true,
                    status: true,
                        hr: {
                            select: {
                                firstName: true,
                                lastName: true
                            }
                        },
                        manager: {
                            select: {
                                firstName: true,
                                lastName: true
                            }
                        }
                }
            }
        }
    })

    return res.status(200).json({ leaves: leave?.leaves || [] });
});

//---------------------------------------Get Employee Tasks---------------------------------------//

export const getEmpTasks = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const tasks = await (prisma as any).task.findMany({
        where: {
            tenantId,
            assigneeId: employeeId
        },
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
        orderBy: {
            createdAt: 'desc'
        }
    } as any);

    res.status(200).json({ success: true, tasks });
});

//---------------------------------------Update Task Status (Employee)---------------------------------------//

export const updateEmpTaskStatus = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    const taskId = req.params.taskId as string;
    const { status } = req.body;

    if (!status) {
        return res.status(400).json({ message: "Status is required" });
    }

    const task = await prisma.task.findFirst({
        where: { id: taskId, tenantId, assigneeId: employeeId }
    });

    if (!task) {
        return res.status(404).json({ message: "Task not found or unauthorized" });
    }

    const updatedTask = await prisma.task.update({
        where: { id: taskId },
        data: { status },
        include: {
            creator: {
                select: { id: true, firstName: true, lastName: true, email: true }
            }
        }
    });

    const assignee = await prisma.employee.findUnique({
        where: { id: employeeId },
        select: { firstName: true, lastName: true }
    });

    // Notify the creator (e.g. Manager/Admin) about the status update
    await prisma.notification.create({
        data: {
            userId: updatedTask.creatorId,
            title: "Task Status Updated",
            message: `${assignee?.firstName} ${assignee?.lastName || ''} updated the status of task: ${updatedTask.title} to ${status}`,
            type: "TASK"
        }
    });

    if (req.io) {
        req.io.to(updatedTask.creatorId).emit("task-updated", { task: updatedTask });
    }

    res.status(200).json({ success: true, message: "Task status updated successfully", task: updatedTask });
});

//---------------------------------------Get Employee Dashboard Stats---------------------------------------//

export const getEmpDashboardStats = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const projectsCount = await prisma.project.count({
        where: {
            tenantId,
            members: { some: { id: employeeId } }
        }
    });

    const totalTasksCount = await prisma.task.count({
        where: { tenantId, assigneeId: employeeId }
    });

    const pendingTasksCount = await prisma.task.count({
        where: { tenantId, assigneeId: employeeId, status: "TODO" }
    });

    const inProgressTasksCount = await prisma.task.count({
        where: { tenantId, assigneeId: employeeId, status: "IN_PROGRESS" }
    });

    const completedTasksCount = await prisma.task.count({
        where: { tenantId, assigneeId: employeeId, status: "COMPLETED" }
    });

    const pendingLeavesCount = await prisma.leave.count({
        where: { tenantId, employeeId, status: "PENDING" }
    });

    const approvedLeavesCount = await prisma.leave.count({
        where: { tenantId, employeeId, status: "APPROVED" }
    });

    const recentTasks = await (prisma as any).task.findMany({
        where: { tenantId, assigneeId: employeeId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
            creator: { select: { firstName: true, lastName: true, role: true } },
            project: { select: { id: true, name: true } },
            _count: { select: { comments: true } }
        }
    } as any);

    res.status(200).json({
        stats: {
            totalProjects: projectsCount,
            totalTasks: totalTasksCount,
            pendingTasks: pendingTasksCount,
            inProgressTasks: inProgressTasksCount,
            completedTasks: completedTasksCount,
            pendingLeaves: pendingLeavesCount,
            approvedLeaves: approvedLeavesCount
        },
        recentActivity: (recentTasks as any[]).map((task: any) => ({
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

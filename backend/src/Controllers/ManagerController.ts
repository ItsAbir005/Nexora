import type { Prisma } from "@prisma/client";
import { asyncHandler } from "../utils/AsyncHandler.js";
import prisma from "../utils/client.js";
import { writeAuditLog } from "../utils/auditLog.js";
import { getPagination, paginationMeta } from "../utils/pagination.js";
import { claimManagerLeaveDecision } from "../Services/LeaveApprovalService.js";
import { withTenantContext } from "../utils/tenantContext.js";

const getManagerDepartmentId = async (
    tx: Prisma.TransactionClient,
    tenantId: string,
    employeeId: string,
) => {
    const manager = await tx.employee.findFirst({
        where: { id: employeeId, tenantId, role: "MANAGER" },
        select: { departmentId: true },
    });
    return manager?.departmentId || null;
};

//-----------------------------------------------------Get Manager Projects-----------------------------------------------------//

export const getManagerProjects = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { tenantId, managerId: employeeId };
    const [projects, total] = await withTenantContext(prisma, tenantId, (tx) =>
        Promise.all([
            tx.project.findMany({
                where, skip, take: limit,
                include: {
                    members: {
                        select: { id: true, firstName: true, lastName: true, email: true, role: true },
                    },
                },
                orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            }),
            tx.project.count({ where }),
        ])
    );

    res.status(200).json({ success: true, projects, pagination: paginationMeta(page, limit, total) });
});

export const addProjectMember = asyncHandler(async (req, res) => {
    const { tenantId, employeeId: managerId } = req;
    const projectId = req.params.projectId as string;
    const { employeeId } = req.body;

    if (!tenantId || !managerId || !projectId || !employeeId) {
        return res.status(400).json({ message: "Project and employee are required" });
    }

    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const managerDepartmentId = await getManagerDepartmentId(tx, tenantId, managerId);
        const project = await tx.project.findFirst({
            where: { id: projectId, tenantId, managerId },
        });
        if (!project) return { kind: "forbidden" } as const;

        const employee = await tx.employee.findFirst({
            where: {
                id: employeeId,
                tenantId,
                role: "EMPLOYEE",
                status: "ACTIVE",
                ...(managerDepartmentId ? { departmentId: managerDepartmentId } : {}),
            },
        });
        if (!employee) return { kind: "not-found" } as const;

        const updatedProject = await tx.project.update({
            where: { id: projectId },
            data: { members: { connect: { id: employeeId } } },
            include: {
                members: {
                    select: { id: true, firstName: true, lastName: true, email: true, role: true },
                },
            },
        });

        return { kind: "success", project: updatedProject } as const;
    });

    if (result.kind === "forbidden") {
        return res.status(403).json({ message: "Project not found or unauthorized" });
    }
    if (result.kind === "not-found") {
        return res.status(404).json({ message: "Active employee not found" });
    }

    res.status(200).json({ success: true, project: result.project });
});

//-----------------------------------------------------Update Project Status-----------------------------------------------------//

export const updateProjectStatus = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const projectId = req.params.projectId as string;
    const { status } = req.body;

    if (!tenantId || !employeeId || !projectId || !status) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const projectInfo = await tx.project.findFirst({
            where: { id: projectId, tenantId, managerId: employeeId }
        });
        if (!projectInfo) return null;

        const claim = await tx.project.updateMany({
            where: { id: projectId, tenantId, managerId: employeeId },
            data: { status },
        });
        if (claim.count !== 1) return null;

        const updatedProject = await tx.project.findFirst({
            where: { id: projectId, tenantId },
            include: {
                members: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        role: true
                    }
                }
            }
        });
        if (!updatedProject) return null;

        const notification = await tx.notification.create({
            data: {
                tenantId,
                type: "PROJECT",
                title: "Project Status Updated",
                message: `Project '${projectInfo.name}' was marked as ${status}.`
            }
        });

        return { project: updatedProject, notification };
    });

    if (!result) {
        return res.status(403).json({ message: "Project not found or unauthorized to update" });
    }

    if (req.io) req.io.to(tenantId).emit("notification", result.notification);
    res.status(200).json({ success: true, message: "Project status updated", project: result.project });
});

//-----------------------------------------------------Get Manager Dashboard Stats-----------------------------------------------------//

export const getManagerDashboardStats = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const dashboard = await withTenantContext(prisma, tenantId, async (tx) => {
        const managerDepartmentId = await getManagerDepartmentId(tx, tenantId, employeeId);
        const [
            totalProjects,
            completedProjects,
            projectsWithMembers,
            pendingLeaves,
            projectStatusCounts,
            recentLeaves,
        ] = await Promise.all([
            tx.project.count({ where: { tenantId, managerId: employeeId } }),
            tx.project.count({ where: { tenantId, managerId: employeeId, status: "COMPLETED" } }),
            tx.project.findMany({
                where: { tenantId, managerId: employeeId },
                select: {
                    members: {
                        where: { status: { not: "TERMINATED" } },
                        select: { id: true }
                    }
                }
            }),
            tx.leave.count({
                where: {
                    tenantId,
                    OR: [
                        { managerId: employeeId },
                        ...(managerDepartmentId ? [{ employee: { departmentId: managerDepartmentId } }] : []),
                    ],
                    managerStatus: "PENDING",
                    employee: { status: { not: "TERMINATED" } }
                }
            }),
            tx.project.groupBy({
                by: ["status"],
                where: { tenantId, managerId: employeeId },
                _count: { status: true }
            }),
            tx.leave.findMany({
                where: {
                    tenantId,
                    OR: [
                        { managerId: employeeId },
                        ...(managerDepartmentId ? [{ employee: { departmentId: managerDepartmentId } }] : []),
                    ],
                    employee: { status: { not: "TERMINATED" } }
                },
                take: 5,
                orderBy: { appliedAt: "desc" },
                include: {
                    employee: {
                        select: {
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    }
                }
            })
        ]);

        return {
            totalProjects,
            completedProjects,
            projectsWithMembers,
            pendingLeaves,
            projectStatusCounts,
            recentLeaves,
        };
    });

    const uniqueMemberIds = new Set<string>();
    dashboard.projectsWithMembers.forEach(project => {
        project.members.forEach(member => uniqueMemberIds.add(member.id));
    });

    const projectChartData = dashboard.projectStatusCounts.length > 0
        ? dashboard.projectStatusCounts.map(item => ({
            name: item.status,
            value: item._count.status
        }))
        : [
            { name: "ONGOING", value: 0 },
            { name: "COMPLETED", value: 0 },
            { name: "PENDING", value: 0 },
            { name: "CANCELLED", value: 0 }
        ];

    const recentLeavesFormatted = dashboard.recentLeaves.map(leave => ({
        id: leave.id,
        firstName: leave.employee.firstName,
        lastName: leave.employee.lastName,
        email: leave.employee.email,
        type: leave.type,
        startDate: leave.startDate,
        endDate: leave.endDate,
        appliedAt: leave.appliedAt,
        status: leave.managerStatus
    }));

    res.status(200).json({
        success: true,
        stats: {
            totalProjects: dashboard.totalProjects,
            completedProjects: dashboard.completedProjects,
            teamMembersCount: uniqueMemberIds.size,
            pendingLeaves: dashboard.pendingLeaves
        },
        chartData: projectChartData,
        recentActivity: recentLeavesFormatted
    });
});

//-----------------------------------------------------Get Manager Leaves-----------------------------------------------------//

export const getManagerLeaves = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [leaves, total] = await withTenantContext(prisma, tenantId, async (tx) => {
        const managerDepartmentId = await getManagerDepartmentId(tx, tenantId, employeeId);
        const where = {
            tenantId,
            OR: [
                { managerId: employeeId },
                ...(managerDepartmentId ? [{ employee: { departmentId: managerDepartmentId } }] : []),
            ],
        };

        return Promise.all([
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
                },
            }),
            tx.leave.count({ where }),
        ]);
    });

    res.status(200).json({ success: true, leaves, pagination: paginationMeta(page, limit, total) });
});

//-----------------------------------------------------Update Manager Leave Status-----------------------------------------------------//

export const updateManagerLeaveStatus = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const { leaveId, managerStatus } = req.body;

    if (!tenantId || !employeeId || !leaveId || !managerStatus) {
        return res.status(400).json({ message: "leaveId and managerStatus are required" });
    }
    if (managerStatus !== "APPROVED" && managerStatus !== "REJECTED") {
        return res.status(400).json({ message: "managerStatus must be APPROVED or REJECTED" });
    }

    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const managerDepartmentId = await getManagerDepartmentId(tx, tenantId, employeeId);
        const claim = await claimManagerLeaveDecision(tx.leave, {
            leaveId,
            tenantId,
            employeeId,
            departmentId: managerDepartmentId,
            decision: managerStatus,
        });
        if (claim.count !== 1) return { kind: "conflict" } as const;

        const updatedLeave = await tx.leave.findFirst({
            where: { id: leaveId, tenantId },
            include: { employee: { select: { firstName: true, lastName: true, email: true } } },
        });
        if (!updatedLeave) return { kind: "not-found" } as const;

        const notification = await tx.notification.create({
            data: {
                userId: updatedLeave.employeeId,
                tenantId,
                title: "Leave Status Updated",
                message: managerStatus === "APPROVED"
                    ? "Your leave request has been approved by your Manager. Awaiting HR final approval."
                    : "Your leave request has been rejected by your Manager.",
                type: "LEAVE",
            },
        });

        return { kind: "success", leave: updatedLeave, notification } as const;
    });

    if (result.kind === "conflict") {
        return res.status(409).json({ message: "Leave not found, already processed, or unauthorized" });
    }
    if (result.kind === "not-found") {
        return res.status(404).json({ message: "Leave not found" });
    }

    await writeAuditLog(req, {
        action: `LEAVE_MANAGER_${managerStatus}`,
        entityType: "Leave",
        entityId: leaveId,
        metadata: { employeeId: result.leave.employeeId },
    });

    if (req.io) req.io.to(result.leave.employeeId).emit("leave-updated", { leave: result.leave, notification: result.notification });
    res.status(200).json({ success: true, message: `Leave ${managerStatus} by Manager`, leave: result.leave });
});

//-----------------------------------------------------Get Manager Tasks-----------------------------------------------------//

export const getManagerTasks = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { tenantId, creatorId: employeeId };
    const [tasks, total] = await withTenantContext(prisma, tenantId, (tx) =>
        Promise.all([
            tx.task.findMany({
                where, skip, take: limit,
                include: {
                    assignee: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
                    project: { select: { id: true, name: true, client: true } },
                    _count: { select: { comments: true } },
                },
                orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            }),
            tx.task.count({ where }),
        ])
    );

    res.status(200).json({ success: true, tasks, pagination: paginationMeta(page, limit, total) });
});

//-----------------------------------------------------Get Project Members (for task assignee dropdown)-----------------------------------------------------//

export const getProjectMembers = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const projectId = req.params.projectId as string;

    if (!tenantId || !employeeId || !projectId) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const project = await tx.project.findFirst({
            where: { id: projectId, tenantId, managerId: employeeId },
            select: { id: true, name: true },
        });
        if (!project) return null;

        const managerDepartmentId = await getManagerDepartmentId(tx, tenantId, employeeId);
        const members = await tx.employee.findMany({
            where: {
                tenantId,
                role: "EMPLOYEE",
                status: "ACTIVE",
                ...(managerDepartmentId ? { departmentId: managerDepartmentId } : {}),
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
                profilePic: true,
            },
            orderBy: { firstName: "asc" },
        });

        return { members, projectName: project.name };
    });

    if (!result) {
        return res.status(403).json({ message: "Project not found or unauthorized" });
    }

    res.status(200).json({ success: true, members: result.members, projectName: result.projectName });
});

//-----------------------------------------------------Create Task-----------------------------------------------------//

export const createTask = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const { title, description, priority, assigneeId, projectId, dueDate } = req.body;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }
    if (!title || !assigneeId) {
        return res.status(400).json({ message: "Title and Assignee are required" });
    }

    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const managerDepartmentId = await getManagerDepartmentId(tx, tenantId, employeeId);
        const assignee = await tx.employee.findFirst({
            where: {
                id: assigneeId,
                tenantId,
                role: "EMPLOYEE",
                status: "ACTIVE",
                ...(managerDepartmentId ? { departmentId: managerDepartmentId } : {}),
            },
            select: { id: true },
        });
        if (!assignee) return { kind: "forbidden" } as const;

        if (projectId) {
            const project = await tx.project.findFirst({
                where: { id: projectId, tenantId, managerId: employeeId }
            });
            if (!project) return { kind: "project-not-found" } as const;

            await tx.project.update({
                where: { id: projectId },
                data: { members: { connect: { id: assigneeId } } },
            });
        }

        const task = await tx.task.create({
            data: {
                title,
                description,
                priority,
                assigneeId,
                creatorId: employeeId,
                tenantId,
                projectId: projectId || null,
                dueDate: dueDate ? new Date(dueDate) : null
            },
            include: {
                assignee: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true
                    }
                },
                project: {
                    select: { id: true, name: true, client: true }
                }
            }
        });

        const notification = await tx.notification.create({
            data: {
                tenantId,
                userId: assigneeId,
                title: "New Task Assigned",
                message: `You have been assigned a new task: "${title}"${projectId ? " on project" : ""}`,
                type: "TASK"
            }
        });

        return { kind: "success", task, notification } as const;
    });

    if (result.kind === "forbidden") {
        return res.status(403).json({ message: "Employee must be active and in your department" });
    }
    if (result.kind === "project-not-found") {
        return res.status(403).json({ message: "Project not found or unauthorized" });
    }

    if (req.io) req.io.to(assigneeId).emit("task-assigned", { task: result.task, notification: result.notification });
    res.status(201).json({ success: true, message: "Task created successfully", task: result.task });
});

//-----------------------------------------------------Update Task Status-----------------------------------------------------//

export const updateTaskStatus = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const taskId = req.params.taskId as string;
    const { status, priority, title, description } = req.body;

    if (!tenantId || !employeeId || !taskId) {
        return res.status(400).json({ message: "tenantId, employeeId and taskId are required" });
    }

    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const existingTask = await tx.task.findFirst({
            where: { id: taskId, tenantId }
        });
        if (!existingTask) return { kind: "not-found" } as const;

        if (existingTask.creatorId !== employeeId && existingTask.assigneeId !== employeeId) {
            return { kind: "forbidden" } as const;
        }

        const claim = await tx.task.updateMany({
            where: {
                id: taskId,
                tenantId,
                OR: [{ creatorId: employeeId }, { assigneeId: employeeId }],
            },
            data: { status, priority, title, description },
        });
        if (claim.count !== 1) return { kind: "forbidden" } as const;

        const updatedTask = await tx.task.findFirst({
            where: { id: taskId, tenantId },
            include: {
                assignee: {
                    select: { id: true, firstName: true, lastName: true, email: true }
                }
            }
        });
        return updatedTask ? { kind: "success", task: updatedTask } as const : { kind: "not-found" } as const;
    });

    if (result.kind === "not-found") {
        return res.status(404).json({ message: "Task not found" });
    }
    if (result.kind === "forbidden") {
        return res.status(403).json({ message: "Unauthorized to update this task" });
    }

    res.status(200).json({ success: true, message: "Task updated successfully", task: result.task });
});

//-----------------------------------------------------Delete Task-----------------------------------------------------//

export const deleteTask = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const taskId = req.params.taskId as string;

    if (!tenantId || !employeeId || !taskId) {
        return res.status(400).json({ message: "tenantId, employeeId and taskId are required" });
    }

    const deleted = await withTenantContext(prisma, tenantId, (tx) =>
        tx.task.deleteMany({
            where: { id: taskId, tenantId, creatorId: employeeId }
        })
    );

    if (deleted.count !== 1) {
        return res.status(404).json({ message: "Task not found or unauthorized to delete" });
    }

    res.status(200).json({ success: true, message: "Task deleted successfully" });
});

import { asyncHandler } from "../utils/AsyncHandler.js";
import prisma from "../utils/client.js";
import { writeAuditLog } from "../utils/auditLog.js";
import { getPagination, paginationMeta } from "../utils/pagination.js";
import { claimManagerLeaveDecision } from "../Services/LeaveApprovalService.js";
import { withTenantContext } from "../utils/tenantContext.js";

const getManagerDepartmentId = async (tenantId: string, employeeId: string) => {
    const manager = await withTenantContext(prisma, tenantId, (tx) => tx.employee.findFirst({
        where: { id: employeeId, tenantId, role: "MANAGER" },
        select: { departmentId: true },
    }));
    return manager?.departmentId || null;
};

//-----------------------------------------------------Get Manager Projects-----------------------------------------------------//

export const getManagerProjects = asyncHandler(async (req, res, next) => {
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
        ]),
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

    const managerDepartmentId = await getManagerDepartmentId(tenantId, managerId);

    const project = await withTenantContext(prisma, tenantId, (tx) => tx.project.findFirst({
        where: { id: projectId, tenantId, managerId },
    }));
    if (!project) {
        return res.status(403).json({ message: "Project not found or unauthorized" });
    }

    const employee = await withTenantContext(prisma, tenantId, (tx) => tx.employee.findFirst({
        where: {
            id: employeeId,
            tenantId,
            role: "EMPLOYEE",
            status: "ACTIVE",
            ...(managerDepartmentId ? { departmentId: managerDepartmentId } : {}),
        },
    }));
    if (!employee) {
        return res.status(404).json({ message: "Active employee not found" });
    }

    const updatedProject = await withTenantContext(prisma, tenantId, (tx) => tx.project.update({
        where: { id: projectId },
        data: { members: { connect: { id: employeeId } } },
        include: {
            members: {
                select: { id: true, firstName: true, lastName: true, email: true, role: true },
            },
        },
    }));

    res.status(200).json({ success: true, project: updatedProject });
});

//-----------------------------------------------------Update Project Status-----------------------------------------------------//

export const updateProjectStatus = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    const projectId = req.params.projectId as string;
    const { status } = req.body;

    if (!tenantId || !employeeId || !projectId || !status) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    // Ensure the project belongs to this manager
    const projectInfo = await withTenantContext(prisma, tenantId, (tx) => tx.project.findFirst({
        where: { id: projectId, tenantId, managerId: employeeId }
    }));

    if (!projectInfo) {
        return res.status(403).json({ message: "Project not found or unauthorized to update" });
    }

    const updatedProject = await withTenantContext(prisma, tenantId, (tx) => tx.project.update({
        where: { id: projectId },
        data: { status },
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
    }));

    // Notify the Tenant/Admin directly about the status change
    const notif = await withTenantContext(prisma, tenantId, (tx) => tx.notification.create({
        data: {
            tenantId: tenantId,
            type: "PROJECT",
            title: "Project Status Updated",
            message: `Project '${projectInfo.name}' was marked as ${status}.`
        }
    }));

    if ((req as any).io) {
        // Emit into the tenant's socket room directly
        (req as any).io.to(tenantId).emit("notification", notif);
    }

    res.status(200).json({ success: true, message: "Project status updated", project: updatedProject });
});

//-----------------------------------------------------Get Manager Dashboard Stats-----------------------------------------------------//

export const getManagerDashboardStats = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const managerDepartmentId = await getManagerDepartmentId(tenantId, employeeId);

    // 1. Total Projects Managed
    const totalProjects = await withTenantContext(prisma, tenantId, (tx) => tx.project.count({
        where: { tenantId, managerId: employeeId }
    }));

    // 2. Completed Projects
    const completedProjects = await withTenantContext(prisma, tenantId, (tx) => tx.project.count({
        where: { tenantId, managerId: employeeId, status: 'COMPLETED' }
    }));

    // 3. Unique Team Members
    const projectsWithMembers = await withTenantContext(prisma, tenantId, (tx) => tx.project.findMany({
        where: { tenantId, managerId: employeeId },
        select: {
            members: {
                where: { status: { not: "TERMINATED" } },
                select: { id: true }
            }
        }
    }));
    const uniqueMemberIds = new Set();
    projectsWithMembers.forEach(proj => {
        proj.members.forEach(member => uniqueMemberIds.add(member.id));
    });
    const teamMembersCount = uniqueMemberIds.size;

    // 4. Pending Leave Requests (where managerStatus is PENDING)
    const pendingLeaves = await withTenantContext(prisma, tenantId, (tx) => tx.leave.count({
        where: {
            tenantId,
            OR: [
                { managerId: employeeId },
                ...(managerDepartmentId ? [{ employee: { departmentId: managerDepartmentId } }] : []),
            ],
            managerStatus: 'PENDING',
            employee: { status: { not: "TERMINATED" } }
        }
    }));

    // 5. Chart Data (Projects grouped by Status)
    const projectStatusCounts = await withTenantContext(prisma, tenantId, (tx) => tx.project.groupBy({
        by: ['status'],
        where: { tenantId, managerId: employeeId },
        _count: { status: true }
    }));

    let projectChartData = [];
    if (projectStatusCounts.length > 0) {
        projectChartData = projectStatusCounts.map(item => ({
            name: item.status,
            value: item._count.status
        }));
    } else {
        projectChartData = [
            { name: "ONGOING", value: 0 },
            { name: "COMPLETED", value: 0 },
            { name: "PENDING", value: 0 },
            { name: "CANCELLED", value: 0 }
        ];
    }

    // 6. Recent Leave Requests Feed
    const recentLeaves = await withTenantContext(prisma, tenantId, (tx) => tx.leave.findMany({
        where: {
            tenantId,
            OR: [
                { managerId: employeeId },
                ...(managerDepartmentId ? [{ employee: { departmentId: managerDepartmentId } }] : []),
            ],
            employee: { status: { not: "TERMINATED" } }
        },
        take: 5,
        orderBy: { appliedAt: 'desc' },
        include: {
            employee: {
                select: {
                    firstName: true,
                    lastName: true,
                    email: true
                }
            }
        }
    }));

    const recentLeavesFormatted = recentLeaves.map(leave => ({
        id: leave.id,
        firstName: leave.employee.firstName,
        lastName: leave.employee.lastName,
        email: leave.employee.email,
        type: leave.type,
        startDate: leave.startDate,
        endDate: leave.endDate,
        appliedAt: leave.appliedAt,
        status: leave.managerStatus // showing manager's decision status
    }));

    res.status(200).json({
        success: true,
        stats: {
            totalProjects,
            completedProjects,
            teamMembersCount,
            pendingLeaves
        },
        chartData: projectChartData,
        recentActivity: recentLeavesFormatted
    });
});

//-----------------------------------------------------Get Manager Leaves-----------------------------------------------------//

export const getManagerLeaves = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const managerDepartmentId = await getManagerDepartmentId(tenantId, employeeId);

    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = {
        tenantId,
        OR: [
            { managerId: employeeId },
            ...(managerDepartmentId ? [{ employee: { departmentId: managerDepartmentId } }] : []),
        ],
    };
    const [leaves, total] = await withTenantContext(prisma, tenantId, (tx) =>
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
                },
            }),
            tx.leave.count({ where }),
        ]),
    );

    res.status(200).json({ success: true, leaves, pagination: paginationMeta(page, limit, total) });
});

//-----------------------------------------------------Update Manager Leave Status-----------------------------------------------------//

export const updateManagerLeaveStatus = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const { leaveId, managerStatus } = req.body;

    if (!tenantId || !employeeId || !leaveId || !managerStatus) {
        return res.status(400).json({ message: "leaveId and managerStatus are required" });
    }

    const managerDepartmentId = await getManagerDepartmentId(tenantId, employeeId);
    const accessWhere = {
        id: leaveId,
        tenantId,
        status: "PENDING" as const,
        managerStatus: "PENDING" as const,
        OR: [
            { managerId: employeeId },
            ...(managerDepartmentId ? [{ employee: { departmentId: managerDepartmentId } }] : []),
        ],
    };

    const existingLeave = await withTenantContext(prisma, tenantId, (tx) => tx.leave.findFirst({
        where: accessWhere,
        select: { id: true, employeeId: true },
    }));
    if (!existingLeave) {
        return res.status(409).json({ message: "Leave not found, already processed, or unauthorized" });
    }

    const globalStatus = managerStatus === "REJECTED" ? "REJECTED" : "PENDING";
    const claim = await withTenantContext(prisma, tenantId, (tx) => claimManagerLeaveDecision(tx.leave, {
        leaveId,
        tenantId,
        employeeId,
        departmentId: managerDepartmentId,
        decision: managerStatus,
    }));
    if (claim.count !== 1) {
        return res.status(409).json({ message: "Leave was already processed. Refresh and try again." });
    }

    const updatedLeave = await withTenantContext(prisma, tenantId, (tx) => tx.leave.findFirst({
        where: { id: leaveId, tenantId },
        include: { employee: { select: { firstName: true, lastName: true, email: true } } },
    }));
    if (!updatedLeave) return res.status(404).json({ message: "Leave not found" });

    const notification = await withTenantContext(prisma, tenantId, (tx) => tx.notification.create({
        data: {
            userId: updatedLeave.employeeId,
            tenantId,
            title: "Leave Status Updated",
            message: managerStatus === "APPROVED"
                ? "Your leave request has been approved by your Manager. Awaiting HR final approval."
                : "Your leave request has been rejected by your Manager.",
            type: "LEAVE",
        },
    }));

    await writeAuditLog(req, {
        action: `LEAVE_MANAGER_${managerStatus}`,
        entityType: "Leave",
        entityId: leaveId,
        metadata: { employeeId: updatedLeave.employeeId },
    });

    if (req.io) req.io.to(updatedLeave.employeeId).emit("leave-updated", { leave: updatedLeave, notification });
    res.status(200).json({ success: true, message: `Leave ${managerStatus} by Manager`, leave: updatedLeave });
});

//-----------------------------------------------------Get Manager Tasks-----------------------------------------------------//

export const getManagerTasks = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;

    if (!tenantId || !employeeId) {
        return res.status(400).json({ message: "tenantId and employeeId are required" });
    }

    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { tenantId, creatorId: employeeId };
    const [tasks, total] = await withTenantContext(prisma, tenantId, (tx) =>
        Promise.all([
            (tx as any).task.findMany({
                where, skip, take: limit,
                include: {
                    assignee: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
                    project: { select: { id: true, name: true, client: true } },
                    _count: { select: { comments: true } },
                },
                orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            }),
            (tx as any).task.count({ where }),
        ]),
    );

    res.status(200).json({ success: true, tasks, pagination: paginationMeta(page, limit, total) });
});

//-----------------------------------------------------Get Project Members (for task assignee dropdown)-----------------------------------------------------//

export const getProjectMembers = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    const projectId = req.params.projectId as string;

    if (!tenantId || !employeeId || !projectId) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    const project = await withTenantContext(prisma, tenantId, (tx) => tx.project.findFirst({
        where: { id: projectId, tenantId, managerId: employeeId },
        select: { id: true, name: true },
    }));

    if (!project) {
        return res.status(403).json({ message: "Project not found or unauthorized" });
    }

    const managerDepartmentId = await getManagerDepartmentId(tenantId, employeeId);
    const members = await withTenantContext(prisma, tenantId, (tx) => tx.employee.findMany({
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
    }));

    res.status(200).json({ success: true, members, projectName: project.name });
});

//-----------------------------------------------------Create Task-----------------------------------------------------//

export const createTask = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    const { title, description, priority, assigneeId, projectId, dueDate } = req.body;

    if (!tenantId || !employeeId) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    if (!title || !assigneeId) {
        return res.status(400).json({ message: "Title and Assignee are required" });
    }

    const managerDepartmentId = await getManagerDepartmentId(tenantId, employeeId);
    const assignee = await withTenantContext(prisma, tenantId, (tx) => tx.employee.findFirst({
        where: {
            id: assigneeId,
            tenantId,
            role: "EMPLOYEE",
            status: "ACTIVE",
            ...(managerDepartmentId ? { departmentId: managerDepartmentId } : {}),
        },
        select: { id: true },
    }));
    if (!assignee) {
        return res.status(403).json({ message: "Employee must be active and in your department" });
    }

    if (projectId) {
        const project = await withTenantContext(prisma, tenantId, (tx) => tx.project.findFirst({
            where: {
                id: projectId,
                tenantId,
                managerId: employeeId,
            }
        }));
        if (!project) {
            return res.status(403).json({ message: "Project not found or unauthorized" });
        }

        await withTenantContext(prisma, tenantId, (tx) => tx.project.update({
            where: { id: projectId },
            data: { members: { connect: { id: assigneeId } } },
        }));
    }

    const task = await withTenantContext(prisma, tenantId, (tx) => (tx as any).task.create({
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
    } as any));

    // Notify the assignee
    const notification = await withTenantContext(prisma, tenantId, (tx) => tx.notification.create({
        data: {
            userId: assigneeId,
            tenantId,
            title: "New Task Assigned",
            message: `You have been assigned a new task: "${title}"${projectId ? ` on project` : ''}`,
            type: "TASK"
        }
    }));

    if (req.io) {
        req.io.to(assigneeId).emit("task-assigned", { task, notification });
    }

    res.status(201).json({ success: true, message: "Task created successfully", task });
});

//-----------------------------------------------------Update Task Status-----------------------------------------------------//

export const updateTaskStatus = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    const taskId = req.params.taskId as string;
    const { status, priority, title, description } = req.body;

    if (!tenantId || !employeeId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    // Verify task ownership or authorization (Only creator can update details, but ANYONE (assignee/creator) can update status?)
    // Typically, only the assignee or creator can update status.
    const existingTask = await withTenantContext(prisma, tenantId, (tx) => tx.task.findFirst({
        where: { id: taskId, tenantId }
    }));

    if (!existingTask) {
        return res.status(404).json({ message: "Task not found" });
    }

    // Role check: Only creator or assignee can update
    if (existingTask.creatorId !== employeeId && existingTask.assigneeId !== employeeId) {
        return res.status(403).json({ message: "Unauthorized to update this task" });
    }

    const updatedTask = await withTenantContext(prisma, tenantId, (tx) => tx.task.update({
        where: { id: taskId },
        data: {
            status,
            priority,
            title,
            description
        },
        include: {
            assignee: {
                select: { id: true, firstName: true, lastName: true, email: true }
            }
        }
    }));

    res.status(200).json({ success: true, message: "Task updated successfully", task: updatedTask });
});

//-----------------------------------------------------Delete Task-----------------------------------------------------//

export const deleteTask = asyncHandler(async (req, res, next) => {
    const { tenantId, employeeId } = req;
    const taskId = req.params.taskId as string;

    if (!tenantId || !employeeId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    const existingTask = await withTenantContext(prisma, tenantId, (tx) => tx.task.findFirst({
        where: { id: taskId, tenantId, creatorId: employeeId }
    }));

    if (!existingTask) {
        return res.status(404).json({ message: "Task not found or unauthorized to delete" });
    }

    await withTenantContext(prisma, tenantId, (tx) => tx.task.delete({
        where: { id: taskId }
    }));

    res.status(200).json({ success: true, message: "Task deleted successfully" });
});

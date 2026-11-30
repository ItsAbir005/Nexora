import { asyncHandler } from "../utils/AsyncHandler.js";
import prisma from "../utils/client.js";
import { withTenantContext } from "../utils/tenantContext.js";

//-----------------------------------------------------Get Task Comments-----------------------------------------------------//

export const getTaskComments = asyncHandler(async (req, res) => {
    const { tenantId } = req;
    const taskId = req.params.taskId as string;

    if (!taskId || !tenantId) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    const comments = await withTenantContext(prisma, tenantId, async (tx) => {
        const task = await tx.task.findFirst({ where: { id: taskId, tenantId } });
        if (!task) return null;

        return (tx as any).taskComment.findMany({
            where: { taskId },
            include: {
                author: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        role: true,
                        profilePic: true
                    }
                }
            },
            orderBy: { createdAt: "asc" }
        });
    });

    if (comments === null) {
        return res.status(404).json({ message: "Task not found or unauthorized" });
    }
    res.status(200).json({ success: true, comments });
});

//-----------------------------------------------------Add Comment with @mentions-----------------------------------------------------//

export const addComment = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const taskId = req.params.taskId as string;
    const { content } = req.body;

    if (!tenantId || !employeeId || !taskId || !content?.trim()) {
        return res.status(400).json({ message: "taskId and content are required" });
    }

    const result = await withTenantContext(prisma, tenantId, async (tx) => {
        const task = await tx.task.findFirst({
            where: {
                id: taskId,
                tenantId,
                OR: [{ assigneeId: employeeId }, { creatorId: employeeId }]
            },
            include: {
                assignee: { select: { id: true, firstName: true, lastName: true } },
                creator: { select: { id: true, firstName: true, lastName: true } }
            }
        });

        if (!task) return null;

        const tenantEmployees = await tx.employee.findMany({
            where: { tenantId },
            select: { id: true, firstName: true, lastName: true }
        });

        const mentionedIds: string[] = [];
        const mentionRegex = /@([A-Za-z]+(?:\s[A-Za-z]+)?)/g;
        let match;
        while ((match = mentionRegex.exec(content)) !== null) {
            const mentionedName = match[1].toLowerCase().trim();
            const mentionedEmployee = tenantEmployees.find((emp) => {
                const fullName = `${emp.firstName} ${emp.lastName || ""}`.toLowerCase().trim();
                return fullName === mentionedName || emp.firstName.toLowerCase() === mentionedName;
            });
            if (mentionedEmployee && !mentionedIds.includes(mentionedEmployee.id)) {
                mentionedIds.push(mentionedEmployee.id);
            }
        }

        const comment = await (tx as any).taskComment.create({
            data: { taskId, authorId: employeeId, content: content.trim(), mentions: mentionedIds },
            include: {
                author: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        role: true,
                        profilePic: true
                    }
                }
            }
        });

        const author = await tx.employee.findFirst({
            where: { id: employeeId, tenantId },
            select: { firstName: true, lastName: true }
        });
        const authorName = `${author?.firstName || ""} ${author?.lastName || ""}`.trim();
        const notificationsToCreate = mentionedIds.filter((id) => id !== employeeId);

        if (notificationsToCreate.length > 0) {
            await tx.notification.createMany({
                data: notificationsToCreate.map((mentionedId) => ({
                    userId: mentionedId,
                    tenantId,
                    title: "You were mentioned in a comment",
                    message: `${authorName} mentioned you in task comments: "${content.slice(0, 80)}${content.length > 80 ? "..." : ""}"`,
                    type: "TASK" as const
                }))
            });
        }

        return { comment, authorName, notificationsToCreate };
    });

    if (!result) {
        return res.status(403).json({ message: "Task not found or you are not authorized to comment" });
    }

    // Publish only after the transaction commits.
    if (req.io) {
        result.notificationsToCreate.forEach((mentionedId) => {
            req.io!.to(mentionedId).emit("mention-notification", {
                taskId,
                authorName: result.authorName,
                content,
                comment: result.comment
            });
        });
        req.io.to(`task-${taskId}`).emit("comment-added", { comment: result.comment });
    }

    res.status(201).json({ success: true, comment: result.comment });
});

//-----------------------------------------------------Delete Comment-----------------------------------------------------//

export const deleteComment = asyncHandler(async (req, res) => {
    const { tenantId, employeeId } = req;
    const commentId = req.params.commentId as string;

    if (!tenantId || !employeeId || !commentId) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    const comment = await withTenantContext(prisma, tenantId, async (tx) => {
        const existing = await (tx as any).taskComment.findFirst({
            where: { id: commentId, authorId: employeeId, task: { tenantId } }
        });
        if (!existing) return null;

        await (tx as any).taskComment.delete({ where: { id: commentId } });
        return existing;
    });

    if (!comment) {
        return res.status(403).json({ message: "Comment not found or you are not the author" });
    }

    if (req.io) {
        req.io.to(`task-${comment.taskId}`).emit("comment-deleted", { commentId, taskId: comment.taskId });
    }

    res.status(200).json({ success: true, message: "Comment deleted successfully" });
});

ALTER TABLE "Task" ADD COLUMN "notifiedAt" TIMESTAMP(3);
ALTER TABLE "Leave" ADD COLUMN "escalatedAt" TIMESTAMP(3);
ALTER TABLE "Project" ADD COLUMN "delayHandledAt" TIMESTAMP(3);

CREATE INDEX "Task_notifiedAt_dueDate_idx" ON "Task"("notifiedAt", "dueDate");
CREATE INDEX "Leave_escalatedAt_status_idx" ON "Leave"("escalatedAt", "status");
CREATE INDEX "Project_delayHandledAt_deadline_idx" ON "Project"("delayHandledAt", "deadline");

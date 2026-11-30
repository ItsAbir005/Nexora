-- Store compensation as fixed-precision currency rather than binary floating point.
ALTER TABLE "Employee"
  ALTER COLUMN "salary" TYPE DECIMAL(12,2)
  USING CASE
    WHEN "salary" IS NULL THEN NULL
    ELSE ROUND("salary"::numeric, 2)
  END;

-- Support tenant-scoped, ordered list queries and common status filters.
CREATE INDEX IF NOT EXISTS "Employee_tenantId_status_createdAt_idx"
  ON "Employee"("tenantId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Project_tenantId_createdAt_idx"
  ON "Project"("tenantId", "createdAt");
CREATE INDEX IF NOT EXISTS "Department_tenantId_name_idx"
  ON "Department"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "Leave_tenantId_appliedAt_idx"
  ON "Leave"("tenantId", "appliedAt");
CREATE INDEX IF NOT EXISTS "Leave_tenantId_employeeId_appliedAt_idx"
  ON "Leave"("tenantId", "employeeId", "appliedAt");
CREATE INDEX IF NOT EXISTS "Task_tenantId_createdAt_idx"
  ON "Task"("tenantId", "createdAt");
CREATE INDEX IF NOT EXISTS "Task_tenantId_assigneeId_status_idx"
  ON "Task"("tenantId", "assigneeId", "status");
CREATE INDEX IF NOT EXISTS "Notification_tenantId_userId_read_createdAt_idx"
  ON "Notification"("tenantId", "userId", "read", "createdAt");

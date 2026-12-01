-- Manual PostgreSQL RLS activation script.
-- Intentionally stored outside prisma/migrations so production start.sh's
-- automatic "prisma migrate deploy" cannot enable RLS without approval.
-- Requires a pre-provisioned non-superuser application role and a separate
-- system role with narrowly granted privileges and BYPASSRLS.

BEGIN;

ALTER TABLE "Tenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Tenant" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_row_scope ON "Tenant"
  USING ("id" = current_setting('app.tenant_id', true))
  WITH CHECK ("id" = current_setting('app.tenant_id', true));

ALTER TABLE "Employee" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Employee" FORCE ROW LEVEL SECURITY;
CREATE POLICY employee_tenant_scope ON "Employee"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK (
    "tenantId" = current_setting('app.tenant_id', true)
    AND (
      "departmentId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Department" d
        WHERE d."id" = "Employee"."departmentId"
          AND d."tenantId" = current_setting('app.tenant_id', true)
      )
    )
  );

ALTER TABLE "Department" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Department" FORCE ROW LEVEL SECURITY;
CREATE POLICY department_tenant_scope ON "Department"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

ALTER TABLE "Project" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Project" FORCE ROW LEVEL SECURITY;
CREATE POLICY project_tenant_scope ON "Project"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK (
    "tenantId" = current_setting('app.tenant_id', true)
    AND EXISTS (
      SELECT 1 FROM "Employee" e
      WHERE e."id" = "Project"."managerId"
        AND e."tenantId" = current_setting('app.tenant_id', true)
    )
  );

ALTER TABLE "Leave" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Leave" FORCE ROW LEVEL SECURITY;
CREATE POLICY leave_tenant_scope ON "Leave"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK (
    "tenantId" = current_setting('app.tenant_id', true)
    AND EXISTS (
      SELECT 1 FROM "Employee" e
      WHERE e."id" = "Leave"."employeeId"
        AND e."tenantId" = current_setting('app.tenant_id', true)
    )
    AND (
      "managerId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Employee" m
        WHERE m."id" = "Leave"."managerId"
          AND m."tenantId" = current_setting('app.tenant_id', true)
      )
    )
    AND (
      "hrId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Employee" h
        WHERE h."id" = "Leave"."hrId"
          AND h."tenantId" = current_setting('app.tenant_id', true)
      )
    )
  );

ALTER TABLE "Task" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Task" FORCE ROW LEVEL SECURITY;
CREATE POLICY task_tenant_scope ON "Task"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK (
    "tenantId" = current_setting('app.tenant_id', true)
    AND EXISTS (
      SELECT 1 FROM "Employee" a
      WHERE a."id" = "Task"."assigneeId"
        AND a."tenantId" = current_setting('app.tenant_id', true)
    )
    AND EXISTS (
      SELECT 1 FROM "Employee" c
      WHERE c."id" = "Task"."creatorId"
        AND c."tenantId" = current_setting('app.tenant_id', true)
    )
    AND (
      "projectId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Project" p
        WHERE p."id" = "Task"."projectId"
          AND p."tenantId" = current_setting('app.tenant_id', true)
      )
    )
  );

ALTER TABLE "InviteToken" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InviteToken" FORCE ROW LEVEL SECURITY;
CREATE POLICY invite_token_tenant_scope ON "InviteToken"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK (
    "tenantId" = current_setting('app.tenant_id', true)
    AND (
      "sentById" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Employee" e
        WHERE e."id" = "InviteToken"."sentById"
          AND e."tenantId" = current_setting('app.tenant_id', true)
      )
    )
  );

ALTER TABLE "AutomationRule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AutomationRule" FORCE ROW LEVEL SECURITY;
CREATE POLICY automation_rule_tenant_scope ON "AutomationRule"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" FORCE ROW LEVEL SECURITY;
CREATE POLICY notification_tenant_scope ON "Notification"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK (
    "tenantId" = current_setting('app.tenant_id', true)
    AND (
      "userId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Employee" e
        WHERE e."id" = "Notification"."userId"
          AND e."tenantId" = current_setting('app.tenant_id', true)
      )
    )
  );

ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_log_tenant_scope ON "AuditLog"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK (
    "tenantId" = current_setting('app.tenant_id', true)
    AND (
      "actorId" = current_setting('app.tenant_id', true)
      OR EXISTS (
        SELECT 1 FROM "Employee" e
        WHERE e."id" = "AuditLog"."actorId"
          AND e."tenantId" = current_setting('app.tenant_id', true)
      )
    )
  );

ALTER TABLE "TaskComment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TaskComment" FORCE ROW LEVEL SECURITY;
CREATE POLICY task_comment_tenant_scope ON "TaskComment"
  USING (
    EXISTS (
      SELECT 1 FROM "Task" t
      WHERE t."id" = "TaskComment"."taskId"
        AND t."tenantId" = current_setting('app.tenant_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Task" t
      WHERE t."id" = "TaskComment"."taskId"
        AND t."tenantId" = current_setting('app.tenant_id', true)
    )
    AND EXISTS (
      SELECT 1 FROM "Employee" e
      WHERE e."id" = "TaskComment"."authorId"
        AND e."tenantId" = current_setting('app.tenant_id', true)
    )
  );

ALTER TABLE "Room" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Room" FORCE ROW LEVEL SECURITY;
CREATE POLICY room_tenant_scope ON "Room"
  USING (
    EXISTS (
      SELECT 1 FROM "Project" p
      WHERE p."id" = "Room"."projectId"
        AND p."tenantId" = current_setting('app.tenant_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Project" p
      WHERE p."id" = "Room"."projectId"
        AND p."tenantId" = current_setting('app.tenant_id', true)
    )
  );

ALTER TABLE "_EmployeeToProject" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "_EmployeeToProject" FORCE ROW LEVEL SECURITY;
CREATE POLICY employee_project_link_tenant_scope ON "_EmployeeToProject"
  USING (
    EXISTS (
      SELECT 1 FROM "Employee" e
      WHERE e."id" = "_EmployeeToProject"."A"
        AND e."tenantId" = current_setting('app.tenant_id', true)
    )
    AND EXISTS (
      SELECT 1 FROM "Project" p
      WHERE p."id" = "_EmployeeToProject"."B"
        AND p."tenantId" = current_setting('app.tenant_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Employee" e
      WHERE e."id" = "_EmployeeToProject"."A"
        AND e."tenantId" = current_setting('app.tenant_id', true)
    )
    AND EXISTS (
      SELECT 1 FROM "Project" p
      WHERE p."id" = "_EmployeeToProject"."B"
        AND p."tenantId" = current_setting('app.tenant_id', true)
    )
  );

-- EventLog is system-only. The system role bypasses RLS but is constrained by
-- explicit table grants; the normal application role receives no matching
-- policy and therefore cannot read or mutate workflow event history.
ALTER TABLE "EventLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EventLog" FORCE ROW LEVEL SECURITY;

COMMIT;

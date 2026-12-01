-- CI-only cross-tenant allow/deny checks. Run as the database owner.
SET ROLE nexora_app;

BEGIN;
SELECT set_config('app.tenant_id', 'tenant-a', true);

DO $$
DECLARE
  affected_rows INTEGER;
  row_count INTEGER;
BEGIN
  SELECT count(*) INTO row_count FROM "Tenant";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Tenant isolation failed: expected 1 row, got %', row_count; END IF;

  SELECT count(*) INTO row_count FROM "Employee";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Employee isolation failed: expected 1 row, got %', row_count; END IF;

  SELECT count(*) INTO row_count FROM "Department";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Department isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "Project";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Project isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "Leave";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Leave isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "Task";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Task isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "InviteToken";
  IF row_count <> 1 THEN RAISE EXCEPTION 'InviteToken isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "AutomationRule";
  IF row_count <> 1 THEN RAISE EXCEPTION 'AutomationRule isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "Notification";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Notification isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "AuditLog";
  IF row_count <> 1 THEN RAISE EXCEPTION 'AuditLog isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "TaskComment";
  IF row_count <> 1 THEN RAISE EXCEPTION 'TaskComment isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "Room";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Room isolation failed'; END IF;
  SELECT count(*) INTO row_count FROM "_EmployeeToProject";
  IF row_count <> 1 THEN RAISE EXCEPTION 'Employee/project link isolation failed'; END IF;

  -- EventLog is system-only and has no tenant policy.
  SELECT count(*) INTO row_count FROM "EventLog";
  IF row_count <> 0 THEN RAISE EXCEPTION 'Application role unexpectedly read EventLog'; END IF;

  UPDATE "Employee" SET "firstName" = 'Cross-tenant mutation' WHERE "id" = 'employee-b';
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  IF affected_rows <> 0 THEN RAISE EXCEPTION 'Cross-tenant update unexpectedly changed % rows', affected_rows; END IF;

  BEGIN
    INSERT INTO "Employee" (
      "id", "email", "firstName", "departmentId", "tenantId", "createdAt", "updatedAt"
    ) VALUES (
      'employee-cross', 'employee-cross@example.test', 'Cross', 'department-b', 'tenant-b', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    );
    RAISE EXCEPTION 'Cross-tenant insert unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    INSERT INTO "TaskComment" ("id", "taskId", "authorId", "content", "mentions")
    VALUES ('comment-cross', 'task-b', 'employee-a', 'Cross-tenant comment', ARRAY[]::TEXT[]);
    RAISE EXCEPTION 'Cross-tenant dependent-row insert unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END
$$;

COMMIT;

-- SET LOCAL state must not leak after commit.
DO $$
BEGIN
  IF NULLIF(current_setting('app.tenant_id', true), '') IS NOT NULL THEN
    RAISE EXCEPTION 'Tenant context leaked after commit';
  END IF;
END
$$;

-- Missing context must fail closed.
DO $$
DECLARE
  row_count INTEGER;
BEGIN
  SELECT count(*) INTO row_count FROM "Employee";
  IF row_count <> 0 THEN RAISE EXCEPTION 'Rows were visible without tenant context'; END IF;
END
$$;

-- Rollback must also clear a transaction-local tenant setting.
BEGIN;
SELECT set_config('app.tenant_id', 'tenant-b', true);
ROLLBACK;

DO $$
BEGIN
  IF NULLIF(current_setting('app.tenant_id', true), '') IS NOT NULL THEN
    RAISE EXCEPTION 'Tenant context leaked after rollback';
  END IF;
END
$$;

-- The restricted system role is the only path allowed to bypass tenant RLS.
RESET ROLE;
SET ROLE nexora_system;
DO $$
DECLARE
  row_count INTEGER;
BEGIN
  SELECT count(*) INTO row_count FROM "Employee";
  IF row_count <> 2 THEN RAISE EXCEPTION 'System role expected both tenants, got % employees', row_count; END IF;
  SELECT count(*) INTO row_count FROM "EventLog";
  IF row_count <> 1 THEN RAISE EXCEPTION 'System role could not access EventLog'; END IF;
END
$$;
RESET ROLE;

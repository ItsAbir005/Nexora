-- CI-only role and fixture setup. Run as the disposable database owner
-- after prisma migrate deploy and before enable_tenant_rls.sql.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexora_app') THEN
    CREATE ROLE nexora_app NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexora_system') THEN
    CREATE ROLE nexora_system NOLOGIN BYPASSRLS;
  END IF;
END
$$;

ALTER ROLE nexora_app NOBYPASSRLS;
ALTER ROLE nexora_system BYPASSRLS;
GRANT USAGE ON SCHEMA public TO nexora_app, nexora_system;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO nexora_app;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO nexora_system;

INSERT INTO "Tenant" ("id", "name", "email", "password", "updatedAt")
VALUES
  ('tenant-a', 'Tenant A', 'tenant-a@example.test', 'test-hash', CURRENT_TIMESTAMP),
  ('tenant-b', 'Tenant B', 'tenant-b@example.test', 'test-hash', CURRENT_TIMESTAMP);

INSERT INTO "Department" ("id", "tenantId", "name", "updatedAt")
VALUES
  ('department-a', 'tenant-a', 'Department A', CURRENT_TIMESTAMP),
  ('department-b', 'tenant-b', 'Department B', CURRENT_TIMESTAMP);

INSERT INTO "Employee" (
  "id", "email", "role", "firstName", "departmentId", "tenantId", "createdAt", "updatedAt"
)
VALUES
  ('employee-a', 'employee-a@example.test', 'MANAGER', 'Employee A', 'department-a', 'tenant-a', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('employee-b', 'employee-b@example.test', 'MANAGER', 'Employee B', 'department-b', 'tenant-b', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "Project" ("id", "tenantId", "name", "client", "managerId", "createdAt", "updatedAt")
VALUES
  ('project-a', 'tenant-a', 'Project A', 'Client A', 'employee-a', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('project-b', 'tenant-b', 'Project B', 'Client B', 'employee-b', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "Leave" (
  "id", "tenantId", "employeeId", "managerId", "type", "startDate", "endDate"
)
VALUES
  ('leave-a', 'tenant-a', 'employee-a', 'employee-a', 'SICK', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '1 day'),
  ('leave-b', 'tenant-b', 'employee-b', 'employee-b', 'SICK', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '1 day');

INSERT INTO "Task" (
  "id", "tenantId", "title", "assigneeId", "creatorId", "projectId", "createdAt", "updatedAt"
)
VALUES
  ('task-a', 'tenant-a', 'Task A', 'employee-a', 'employee-a', 'project-a', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('task-b', 'tenant-b', 'Task B', 'employee-b', 'employee-b', 'project-b', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "InviteToken" (
  "id", "tenantId", "email", "role", "token", "expiresAt", "sentById"
)
VALUES
  ('invite-a', 'tenant-a', 'invite-a@example.test', 'EMPLOYEE', 'token-a', CURRENT_TIMESTAMP + INTERVAL '1 day', 'employee-a'),
  ('invite-b', 'tenant-b', 'invite-b@example.test', 'EMPLOYEE', 'token-b', CURRENT_TIMESTAMP + INTERVAL '1 day', 'employee-b');

INSERT INTO "AutomationRule" ("id", "tenantId", "trigger", "action")
VALUES
  ('rule-a', 'tenant-a', 'TASK_OVERDUE', 'NOTIFY_MANAGER'),
  ('rule-b', 'tenant-b', 'TASK_OVERDUE', 'NOTIFY_MANAGER');

INSERT INTO "Notification" ("id", "tenantId", "userId", "message")
VALUES
  ('notification-a', 'tenant-a', 'employee-a', 'Notification A'),
  ('notification-b', 'tenant-b', 'employee-b', 'Notification B');

INSERT INTO "AuditLog" ("id", "tenantId", "actorId", "actorRole", "action", "entityType")
VALUES
  ('audit-a', 'tenant-a', 'employee-a', 'MANAGER', 'TEST', 'Test'),
  ('audit-b', 'tenant-b', 'employee-b', 'MANAGER', 'TEST', 'Test');

INSERT INTO "TaskComment" ("id", "taskId", "authorId", "content", "mentions")
VALUES
  ('comment-a', 'task-a', 'employee-a', 'Comment A', ARRAY[]::TEXT[]),
  ('comment-b', 'task-b', 'employee-b', 'Comment B', ARRAY[]::TEXT[]);

INSERT INTO "Room" ("id", "projectId", "name")
VALUES
  ('room-a', 'project-a', 'Room A'),
  ('room-b', 'project-b', 'Room B');

INSERT INTO "_EmployeeToProject" ("A", "B")
VALUES
  ('employee-a', 'project-a'),
  ('employee-b', 'project-b');

INSERT INTO "EventLog" ("id", "type", "payload")
VALUES
  ('event-a', 'TEST', '{}'::JSONB);

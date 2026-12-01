# PostgreSQL Row-Level Security rollout

## Transaction-scoped tenant context

The backend has `src/utils/tenantContext.ts`, which initializes
`app.tenant_id` with PostgreSQL `set_config(..., true)` inside an interactive
Prisma transaction. The transaction-local flag is essential: a session-level
setting can survive connection reuse and expose one tenant's context to another
request on a pooled connection.

Use the helper as follows:

```ts
const rows = await withTenantContext(prisma, req.tenantId, (tx) =>
  tx.project.findMany({ where: { tenantId: req.tenantId } }),
);
```

All database operations that rely on RLS must use the supplied `tx` client.
Calling the global Prisma client from inside the callback runs outside the
transaction and therefore outside its tenant context.

## Application and system database roles

- `DATABASE_URL` is the normal application connection. When RLS is enabled,
  its role must not own tenant tables, be a superuser, or have `BYPASSRLS`.
- `SYSTEM_DATABASE_URL` is a separate, narrowly granted connection used only
  by `systemPrisma` for tenant registration/login, employee login and
  invite-token lookup, scheduler tenant-registry enumeration, EventLog
  maintenance/writes, and Stripe subscription-ID resolution. Public auth
  lookups select only the fields required by those flows.
- `RLS_ENFORCED=true` makes startup fail unless `SYSTEM_DATABASE_URL` is
  present and differs from `DATABASE_URL`. In local development without RLS,
  the system client may fall back to the application client.
- The system role must be non-superuser and should receive only the required
  table/column grants. If it uses `BYPASSRLS`, limit its privileges to the
  small set of system operations above; never use it for ordinary tenant
  request handling. Prefer reviewed SECURITY DEFINER functions if the hosting
  provider cannot safely provision a restricted role.

Provision both credentials through the deployment secret manager. Do not put
real connection strings in source control or use the system credential as the
normal application URL.

## Tables to protect

Tenant-owned tables include `Employee`, `Department`, `Project`, `Leave`,
`Task`, `InviteToken`, `AutomationRule`, `Notification`, and `AuditLog`.
Dependent tables such as `TaskComment` and `Room` need policies based on
their parent task/project tenant. `Tenant` itself needs a distinct policy for
tenant-admin access. `EventLog` is a system workflow log and needs a deliberate
system-role policy rather than a blanket tenant policy.

## Activation gate

RLS is intentionally not enabled yet. Before enabling policies:

1. Tenant context is applied to employee/project list services, admin CRUD and
   dashboard endpoints, notification endpoints, task comment/mention operations,
   employee JWT verification and socket room authorization, employee
   leave/task/dashboard endpoints, HR leave/dashboard endpoints, manager
   project/leave/task endpoints, authenticated AuthController profile/invite/
   bulk-import paths, post-lookup password updates, authenticated Stripe
   checkout, Stripe subscription mutations after tenant resolution, and audit
   log writes. Public tenant registration/login, employee login, and
   invite-token password setup use the isolated `systemPrisma` path. Stripe
   subscription deletion resolves the tenant through `systemPrisma` and then
   updates within that tenant's context. Scheduler registry enumeration and
   EventLog operations also use `systemPrisma`.
2. Provision the two database roles and secrets described above. Verify the
   application role cannot bypass RLS and the system role has only the required
   grants. Keep `RLS_ENFORCED=false` until the database setup is complete.
3. The scheduled task/leave/project scans and workflow rule actions use
   `withTenantContext` per tenant. Tenant registry enumeration is deliberately
   system-scoped.
4. Run cross-tenant allow/deny tests against PostgreSQL using the same
   non-owner application role used by the deployed service, including scheduler,
   socket, admin, employee, HR, manager, comment, notification, audit-log,
   authentication, and list paths. Also verify transaction-local tenant context
   is cleared after commit and rollback.
5. Apply policies in a separately reviewed migration, test the migration and
   rollback on a disposable PostgreSQL database, then enable `RLS_ENFORCED`
   only after the application/system credentials and policies are deployed.
   Do not apply this migration to production without the required deployment
   approval.

This staged approach avoids shipping policies that look secure but are not
actually enforced, or breaking production traffic by enabling them too early.

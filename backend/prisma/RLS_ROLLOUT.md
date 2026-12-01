# PostgreSQL Row-Level Security rollout

## Transaction-scoped tenant context

The backend now has `src/utils/tenantContext.ts`, which initializes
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

## Tables to protect

Tenant-owned tables include `Employee`, `Department`, `Project`, `Leave`,
`Task`, `InviteToken`, `AutomationRule`, `Notification`, and `AuditLog`.
Dependent tables such as `TaskComment` and `Room` need policies based on
their parent task/project tenant. `Tenant` itself needs a distinct policy for
tenant-admin access. `EventLog` is a system workflow log and needs a deliberate
service-role policy rather than a blanket tenant policy.

## Activation gate

RLS is intentionally not enabled by this change. Existing application queries
currently use the global Prisma client and are not all enclosed in
`withTenantContext`; enabling FORCE ROW LEVEL SECURITY before those call sites
are migrated would cause legitimate application requests and scheduled jobs to
fail. Before enabling policies:

1. Tenant context is now applied to employee/project list services, admin CRUD and
   dashboard endpoints, notification endpoints, task comment/mention operations,
   employee token lookup, socket room authorization, employee leave/task/dashboard
   endpoints, HR leave/dashboard endpoints, manager project/leave/task endpoints,
   authenticated AuthController profile/invite/bulk-import paths, post-lookup
   password updates, authenticated Stripe checkout, Stripe subscription mutations
   after tenant resolution, and audit-log writes. Public tenant registration,
   tenant login, employee login, and invite-token password setup still require a
   deliberately privileged authentication path: registration and login must
   locate/create an identity before a tenant context is available, while password
   setup must locate the employee by a one-time token first. Stripe subscription
   deletion also resolves a tenant from the Stripe subscription ID through a
   system webhook lookup before applying the update in tenant context. Do not
   enable RLS on those lookup paths until a narrowly scoped system-auth role or
   reviewed security-definer functions are in place.
2. The scheduled task/leave/project scans and workflow rule actions now use
   `withTenantContext` per tenant. The scheduler still enumerates the `Tenant`
   registry globally, so that operation needs an explicitly privileged,
   narrowly scoped system path or a dedicated scheduler role.
3. `EventLog` remains system-scoped: workflow event writes and retention cleanup
   run outside tenant context. Keep it inaccessible to ordinary tenant queries.
4. Run cross-tenant allow/deny tests against PostgreSQL using the same
   non-owner role used by the application, including scheduler, socket, admin,
   employee, HR, manager, comment, notification, audit-log, and list paths.
5. Verify the runtime database role does not have BYPASSRLS and is not a
   superuser. Table owners normally bypass RLS unless FORCE ROW LEVEL SECURITY
   is enabled.
6. Apply policies in a separately reviewed migration and verify rollback
   procedures before production rollout.

This staged approach avoids shipping policies that look secure but are not
actually enforced, or breaking production traffic by enabling them too early.

# Manual PostgreSQL RLS activation

These SQL files are deliberately outside `prisma/migrations`. The production
container's `start.sh` automatically runs `prisma migrate deploy`, so putting
RLS activation in the migration directory would enable it on production during
deployment without a separate approval.

## Files

- `enable_tenant_rls.sql` enables and forces tenant policies on all current
  tenant-owned tables, including dependent `TaskComment`, `Room`, and
  `_EmployeeToProject` rows. `EventLog` is system-only and has no application
  policy.
- `test-setup.sql` creates CI-only roles and two-tenant fixtures. It is not a
  production provisioning script.
- `smoke-test.sql` verifies tenant visibility, cross-tenant write denial,
  dependent-row isolation, fail-closed behavior without context, transaction-
  local context cleanup after commit/rollback, and system-role access.

## Disposable PostgreSQL verification

After applying the repository's existing Prisma migrations to an empty test DB:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/rls/test-setup.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/rls/enable_tenant_rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/rls/smoke-test.sql
```

The CI workflow runs this sequence against a disposable PostgreSQL service.

## Production activation checklist

Do not run `enable_tenant_rls.sql` in production until all of the following are
approved and verified:

1. Provision `DATABASE_URL` with a non-superuser, non-owner application role
   that does not have `BYPASSRLS`.
2. Provision a distinct `SYSTEM_DATABASE_URL` role. It must be non-superuser,
   have only the required grants for tenant registration/login, employee
   login/setup-token lookup, scheduler registry enumeration, EventLog, and
   Stripe subscription resolution, and use `BYPASSRLS` only if those operations
   cannot be implemented with reviewed SECURITY DEFINER functions.
3. Set `RLS_ENFORCED=true`; the application fails at startup if the system URL
   is missing or identical to the application URL.
4. Take a backup, rehearse the SQL and rollback on a production-like copy, and
   confirm all deployed services use the correct credentials.
5. Obtain explicit approval before executing the SQL against production.
6. Only after successful activation, verify cross-tenant API behavior and
   monitor authorization/database errors.

This script is not run by `prisma migrate deploy` or by application startup.

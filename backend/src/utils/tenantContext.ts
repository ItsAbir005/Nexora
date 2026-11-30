import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Run tenant-owned database work with a transaction-local PostgreSQL tenant
 * setting. The third argument to set_config is true, so the value is cleared
 * automatically when the transaction ends and cannot leak through a pooled
 * connection to the next request.
 *
 * RLS policies should read current_setting('app.tenant_id', true).
 * Keep all tenant-scoped queries inside the supplied transaction client.
 */
export async function withTenantContext<T>(
  prisma: Pick<PrismaClient, "$transaction">,
  tenantId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (typeof tenantId !== "string" || tenantId.trim().length === 0) {
    throw new Error("A non-empty tenantId is required for tenant-scoped work");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return work(tx);
  });
}

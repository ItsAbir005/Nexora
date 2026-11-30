import prisma from "../utils/client.js";
import { withTenantContext } from "../utils/tenantContext.js";

export const listActiveTenantEmployees = async (
  tenantId: string,
  skip: number,
  take: number,
) => withTenantContext(prisma, tenantId, async (tx) => {
  const where = { tenantId, status: "ACTIVE" as const };
  const [employees, total] = await Promise.all([
    tx.employee.findMany({
      where,
      skip,
      take,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      include: { department: true },
    }),
    tx.employee.count({ where }),
  ]);
  return { employees, total };
});

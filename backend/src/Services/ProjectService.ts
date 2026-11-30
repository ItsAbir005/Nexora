import prisma from "../utils/client.js";
import { withTenantContext } from "../utils/tenantContext.js";

export const listTenantProjects = async (
  tenantId: string,
  skip: number,
  take: number,
) => withTenantContext(prisma, tenantId, async (tx) => {
  const where = { tenantId };
  const [projects, total] = await Promise.all([
    tx.project.findMany({
      where,
      skip,
      take,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      include: {
        manager: { select: { firstName: true, lastName: true, email: true } },
        members: { select: { firstName: true, lastName: true, email: true } },
      },
    }),
    tx.project.count({ where }),
  ]);
  return { projects, total };
});

import prisma from "../utils/client.js";

export const listActiveTenantEmployees = async (
  tenantId: string,
  skip: number,
  take: number,
) => {
  const where = { tenantId, status: "ACTIVE" as const };
  const [employees, total] = await prisma.$transaction([
    prisma.employee.findMany({
      where,
      skip,
      take,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      include: { department: true },
    }),
    prisma.employee.count({ where }),
  ]);
  return { employees, total };
};

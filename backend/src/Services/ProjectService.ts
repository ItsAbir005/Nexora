import prisma from "../utils/client.js";

export const listTenantProjects = async (
  tenantId: string,
  skip: number,
  take: number,
) => {
  const where = { tenantId };
  const [projects, total] = await prisma.$transaction([
    prisma.project.findMany({
      where,
      skip,
      take,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      include: {
        manager: { select: { firstName: true, lastName: true, email: true } },
        members: { select: { firstName: true, lastName: true, email: true } },
      },
    }),
    prisma.project.count({ where }),
  ]);
  return { projects, total };
};

import { asyncHandler } from "../utils/AsyncHandler.js";
import prisma from "../utils/client.js";
import ApiError from "../utils/ApiError.js";
import { listActiveTenantEmployees } from "../Services/EmployeeService.js";
import { listTenantProjects } from "../Services/ProjectService.js";
import { getPagination, paginationMeta } from "../utils/pagination.js";


//-------------------------------------Add Department-----------------------------------//

export const addDepartment = asyncHandler(async (req, res, next) => {
    const { name } = req.body;
    const tenantId = req.tenantId;

    const department = await prisma.department.create({
        data: {
            name,
            tenant: {
                connect: { id: tenantId }
            }
        }
    });

    res.status(201).json({
        success: true,
        message: "Department added successfully",
        department
    });
    
})


//----------------------------------------------Get Department------------------------------------//

export const getDepartment = asyncHandler(async (req, res, next) => {
    const tenantId = req.tenantId;
    const departments = await prisma.department.findMany({
        where: {
            tenantId
        },
        include: {
            employees: {
            where: {
              status: "ACTIVE",
            },
                select: {
                    id: true,
                    firstName : true,
                    email : true,
                    role : true
                }
            }
        }
    });
    res.status(200).json({
        success: true,
        departments
    });
});



//--------------------------------------------------------Get Employee------------------------------------//

export const getEmployee = asyncHandler(async (req, res) => {
  const tenantId = req.tenantId;
  if (!tenantId) return res.status(401).json({ message: "Unauthorized" });

  const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
  const result = await listActiveTenantEmployees(tenantId, skip, limit);

  res.json({
    success: true,
    employees: result.employees.map((employee) => ({
      ...employee,
      salary: employee.salary == null ? null : Number(employee.salary),
    })),
    pagination: paginationMeta(page, limit, result.total),
  });
});

//--------------------------------------------------------Update Employee------------------------------------//

export const updateEmployee = asyncHandler(async (req, res, next) => {
    const tenantId = req.tenantId;
    const employeeId = req.params.employeeId as string;
    const { salary, status } = req.body;

    const dataToUpdate: any = {};
    if (salary !== undefined) {
        const normalizedSalary = Number(salary);
        if (salary !== null && (!Number.isFinite(normalizedSalary) || normalizedSalary < 0 || normalizedSalary > 9999999999.99)) {
            return res.status(400).json({ message: "Salary must be a non-negative number" });
        }
        dataToUpdate.salary = salary === null ? null : String(normalizedSalary);
    }
    if (status !== undefined) dataToUpdate.status = status;

    const updatedEmployee = await prisma.employee.updateMany({
        where: { id: employeeId, tenantId },
        data: dataToUpdate
    });

    if (updatedEmployee.count === 0) return res.status(404).json({ message: "Employee not found" });
    res.status(200).json({ success: true, updatedEmployee });
});

//--------------------------------------------------------Delete Department------------------------------------//


//-------------------------------------Add Projects-----------------------------------//


export const addProject = asyncHandler(async (req, res, next) => {
  const { name, client, status, managerId, deadline, memberIds } = req.body;

  const tenantId = req.tenantId;
  if (!tenantId) {
    return next(new ApiError(400, "Tenant ID missing in request"));
  }
  if (typeof managerId !== 'string' || managerId.length === 0) {
    return res.status(400).json({ message: "A manager ID is required" });
  }

  const manager = await prisma.employee.findFirst({
    where: { id: managerId, tenantId, role: 'MANAGER', status: 'ACTIVE' },
    select: { id: true },
  });
  if (!manager) {
    return res.status(400).json({ message: "A valid manager from your company is required" });
  }

  const normalizedMemberIds = Array.isArray(memberIds) ? [...new Set(memberIds)] : [];
  if (normalizedMemberIds.length > 0) {
    const members = await prisma.employee.findMany({
      where: { id: { in: normalizedMemberIds }, tenantId, status: 'ACTIVE' },
      select: { id: true },
    });
    if (members.length !== normalizedMemberIds.length) {
      return res.status(400).json({ message: "All project members must be active employees in your company" });
    }
  }

 const project = await prisma.project.create({
  data: {
    name,
    client,
    status,
    deadline: deadline ? new Date(deadline) : null,
    tenant: { connect: { id: tenantId } },
    manager: { connect: { id: manager.id } },
    members: {
      connect: normalizedMemberIds.map((id: string) => ({ id })),
    },
  },
  include: {
    manager: { select: { id: true, firstName: true, lastName: true, email: true } },
    members: { select: { id: true, firstName: true, lastName: true, email: true } },
  },
});


  return res.status(201).json({
    message: "Project created successfully",
    project,
  });
});


//-------------------------------------Get Projects-----------------------------------//

export const getProject = asyncHandler(async (req, res) => {
  const tenantId = req.tenantId;
  if (!tenantId) return res.status(401).json({ message: "Unauthorized" });

  const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
  const result = await listTenantProjects(tenantId, skip, limit);

  res.status(200).json({
    success: true,
    projects: result.projects,
    pagination: paginationMeta(page, limit, result.total),
  });
});


//-------------------------------------Delete Projects-----------------------------------//

export const deleteProject = asyncHandler(async (req, res, next) => {
  const projectId = req.params.projectId as string;
  const tenantId = req.tenantId;
  if (!tenantId) {
    return res.status(401).json({ message: "Unauthorized: tenant ID missing" });
  }

  const result = await prisma.project.deleteMany({
    where: { id: projectId, tenantId },
  });
  if (result.count === 0) {
    return res.status(404).json({ message: "Project not found" });
  }

  res.status(200).json({
    success: true,
    message: "Project deleted successfully"
  });
})



//-------------------------------------Admin Dashboard Stats-----------------------------------//

export const getDashboardStats = asyncHandler(async (req, res, next) => {
  const tenantId = req.tenantId;

  // Counts
   const employeeCount = await prisma.employee.count({ where: { tenantId, status: { not: "TERMINATED" } } });
  const departmentCount = await prisma.department.count({ where: { tenantId } });
  const projectCount = await prisma.project.count({ where: { tenantId } });
  const pendingLeaveCount = await prisma.leave.count({ 
      where: { 
          tenantId,
          status: 'PENDING',
          employee: { status: { not: "TERMINATED" } }
      } 
  });

  // Department distribution for charts
  const departmentStats = await prisma.department.findMany({
      where: { tenantId },
      include: {
          _count: {
                select: {
                  employees: { where: { status: { not: "TERMINATED" } } }
                }
          }
      }
  });

  const chartData = departmentStats.map(dept => ({
      name: dept.name,
      value: dept._count.employees
  }));

  // Recent Employees (Activity)
  const recentEmployees = await prisma.employee.findMany({
      where: { tenantId, status: { not: "TERMINATED" } },
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
          firstName: true,
          email: true,
          role: true,
          createdAt: true
      }
  });

  res.status(200).json({
      success: true,
      stats: {
          totalEmployees: employeeCount,
          totalDepartments: departmentCount,
          totalProjects: projectCount,
          pendingLeaves: pendingLeaveCount
      },
      chartData,
      recentActivity: recentEmployees
  });
});
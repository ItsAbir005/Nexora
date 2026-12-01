import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import config from "../config/config.js";

interface DecodedToken extends jwt.JwtPayload {
  tenantId?: string;
  role?: string;
  employeeId?: string;
}

export const AuthenticateMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  const token = (req as any).cookies?.token;

  if (typeof token !== "string" || token.length === 0) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret, {
      algorithms: ["HS256"],
    }) as DecodedToken;

    const validRoles = ["ADMIN", "HR", "MANAGER", "EMPLOYEE"];
    if (
      typeof decoded.tenantId !== "string" ||
      !decoded.tenantId ||
      typeof decoded.role !== "string" ||
      !validRoles.includes(decoded.role) ||
      (decoded.employeeId !== undefined && typeof decoded.employeeId !== "string")
    ) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { default: prisma } = await import("../utils/client.js");
    const { withTenantContext } = await import("../utils/tenantContext.js");

    if (decoded.employeeId) {
      const employee = await withTenantContext(prisma, decoded.tenantId!, (tx) =>
        tx.employee.findFirst({
          where: { id: decoded.employeeId!, tenantId: decoded.tenantId! },
          select: { id: true, role: true, status: true },
        }),
      );
      if (
        !employee ||
        employee.role !== decoded.role ||
        employee.status === "TERMINATED" ||
        employee.status === "INACTIVE"
      ) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      (req as any).employeeId = employee.id;
    } else {
      const tenant = await withTenantContext(prisma, decoded.tenantId!, (tx) =>
        tx.tenant.findUnique({
          where: { id: decoded.tenantId },
          select: { id: true, role: true },
        }),
      );
      if (!tenant || tenant.role !== decoded.role || decoded.role !== "ADMIN") {
        return res.status(401).json({ message: "Unauthorized" });
      }
    }

    (req as any).tenantId = decoded.tenantId;
    (req as any).userRole = decoded.role;
    next();
  } catch {
    return res.status(401).json({ message: "Unauthorized" });
  }
};


export const authorize = (...allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!allowedRoles.includes((req as any).userRole)) {
      return res.status(403).json({ message: "Forbidden: You don't have permission" });
    }
    next();
  };
};


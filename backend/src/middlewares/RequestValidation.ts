import { z } from "zod";
import type { Request, Response, NextFunction, RequestHandler } from "express";

const email = z.string().trim().email().max(254);
const password = z.string().min(1).max(128);

export const schemas = {
  register: z.object({
    name: z.string().trim().min(2).max(120),
    email,
    password: z.string().min(12).max(128),
    domain: z.string().trim().max(253).optional().or(z.literal("")),
  }).strict(),
  login: z.object({ email, password }).strict(),
  setPassword: z.object({
    token: z.string().trim().min(32).max(256),
    password: z.string().min(12).max(128),
  }).strict(),
  changePassword: z.object({
    currentPassword: password,
    newPassword: z.string().min(12).max(128),
  }).strict(),
  applyLeave: z.object({
    type: z.enum(["SICK", "VACATION", "CASUAL", "UNPAID", "MATERNITY", "PATERNITY", "OTHER"]),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    reason: z.string().trim().max(1000).optional(),
  }).strict().refine((value) => value.endDate >= value.startDate, {
    message: "endDate must be on or after startDate",
    path: ["endDate"],
  }),
  leaveDecision: z.object({
    leaveId: z.string().trim().min(1).max(128),
    managerStatus: z.enum(["APPROVED", "REJECTED"]),
  }).strict(),
  hrLeaveDecision: z.object({
    leaveId: z.string().trim().min(1).max(128),
    hrStatus: z.enum(["APPROVED", "REJECTED"]),
  }).strict(),
};

export const validateBody = (schema: z.ZodTypeAny): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid request body",
        errors: result.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }
    req.body = result.data;
    next();
  };

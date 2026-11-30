import type { Prisma } from "@prisma/client";

export type LeaveUpdateDelegate = {
  updateMany(args: {
    where: Prisma.LeaveWhereInput;
    data: Prisma.LeaveUncheckedUpdateManyInput;
  }): Promise<{ count: number }>;
};

type ManagerDecisionInput = {
  leaveId: string;
  tenantId: string;
  employeeId: string;
  departmentId: string | null;
  decision: "APPROVED" | "REJECTED";
  decidedAt?: Date;
};

/**
 * Atomically claims the manager decision. The status predicates are the
 * compare-and-set guard: only one concurrent request can move a pending
 * manager decision forward.
 */
export const claimManagerLeaveDecision = (
  leave: LeaveUpdateDelegate,
  input: ManagerDecisionInput,
) => {
  const {
    leaveId,
    tenantId,
    employeeId,
    departmentId,
    decision,
    decidedAt = new Date(),
  } = input;

  return leave.updateMany({
    where: {
      id: leaveId,
      tenantId,
      status: "PENDING",
      managerStatus: "PENDING",
      OR: [
        { managerId: employeeId },
        ...(departmentId ? [{ employee: { departmentId } }] : []),
      ],
    },
    data: {
      managerId: employeeId,
      managerStatus: decision,
      status: decision === "REJECTED" ? "REJECTED" : "PENDING",
      ...(decision === "REJECTED" ? { decisionAt: decidedAt } : {}),
    },
  });
};

type HrDecisionInput = {
  leaveId: string;
  tenantId: string;
  employeeId: string | undefined;
  decision: "APPROVED" | "REJECTED";
  decidedAt?: Date;
};

/**
 * HR can finalize only a manager-approved pending leave. This is a second
 * compare-and-set guard, independent of the earlier read in the controller.
 */
export const claimHrLeaveDecision = (
  leave: LeaveUpdateDelegate,
  input: HrDecisionInput,
) => {
  const {
    leaveId,
    tenantId,
    employeeId,
    decision,
    decidedAt = new Date(),
  } = input;

  return leave.updateMany({
    where: {
      id: leaveId,
      tenantId,
      status: "PENDING",
      managerStatus: "APPROVED",
    },
    data: {
      hrStatus: decision,
      hrId: employeeId ?? null,
      status: decision,
      decisionAt: decidedAt,
    },
  });
};

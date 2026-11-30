import assert from "node:assert/strict";
import test from "node:test";
import {
  claimHrLeaveDecision,
  claimManagerLeaveDecision,
  type LeaveUpdateDelegate,
} from "../src/Services/LeaveApprovalService.js";

type LeaveState = {
  id: string;
  tenantId: string;
  managerId: string | null;
  departmentId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  managerStatus: "PENDING" | "APPROVED" | "REJECTED";
  hrStatus: "PENDING" | "APPROVED" | "REJECTED";
  hrId: string | null;
};

const makeLeaveDelegate = (state: LeaveState): LeaveUpdateDelegate => ({
  async updateMany({ where, data }) {
    const filters = where as unknown as {
      id?: string;
      tenantId?: string;
      status?: string;
      managerStatus?: string;
      OR?: Array<{ managerId?: string; employee?: { departmentId?: string } }>;
    };
    const matches =
      filters.id === state.id &&
      filters.tenantId === state.tenantId &&
      (!filters.status || filters.status === state.status) &&
      (!filters.managerStatus || filters.managerStatus === state.managerStatus);

    if (!matches) return { count: 0 };

    const hasManagerAccess = Array.isArray(filters.OR)
      ? filters.OR.some((condition) =>
          condition.managerId === state.managerId ||
          condition.employee?.departmentId === state.departmentId
        )
      : true;

    if (!hasManagerAccess) return { count: 0 };

    Object.assign(state, data);
    return { count: 1 };
  },
});

const pendingLeave = (): LeaveState => ({
  id: "leave-1",
  tenantId: "tenant-1",
  managerId: "manager-1",
  departmentId: "department-1",
  status: "PENDING",
  managerStatus: "PENDING",
  hrStatus: "PENDING",
  hrId: null,
});

test("only one concurrent manager decision can claim a pending leave", async () => {
  const state = pendingLeave();
  const delegate = makeLeaveDelegate(state);
  const input = {
    leaveId: state.id,
    tenantId: state.tenantId,
    employeeId: "manager-1",
    departmentId: state.departmentId,
    decision: "APPROVED" as const,
    decidedAt: new Date("2026-11-30T00:00:00.000Z"),
  };

  const results = await Promise.all([
    claimManagerLeaveDecision(delegate, input),
    claimManagerLeaveDecision(delegate, input),
  ]);

  assert.deepEqual(results.map((result) => result.count).sort(), [0, 1]);
  assert.equal(state.managerStatus, "APPROVED");
  assert.equal(state.status, "PENDING");
});

test("HR cannot finalize a leave before manager approval", async () => {
  const state = pendingLeave();
  const result = await claimHrLeaveDecision(makeLeaveDelegate(state), {
    leaveId: state.id,
    tenantId: state.tenantId,
    employeeId: "hr-1",
    decision: "APPROVED",
  });

  assert.equal(result.count, 0);
  assert.equal(state.status, "PENDING");
  assert.equal(state.hrStatus, "PENDING");
});

test("only one concurrent HR decision can finalize a manager-approved leave", async () => {
  const state = pendingLeave();
  state.managerStatus = "APPROVED";
  const delegate = makeLeaveDelegate(state);

  const results = await Promise.all([
    claimHrLeaveDecision(delegate, {
      leaveId: state.id,
      tenantId: state.tenantId,
      employeeId: "hr-1",
      decision: "APPROVED",
      decidedAt: new Date("2026-11-30T00:00:00.000Z"),
    }),
    claimHrLeaveDecision(delegate, {
      leaveId: state.id,
      tenantId: state.tenantId,
      employeeId: "hr-2",
      decision: "REJECTED",
      decidedAt: new Date("2026-11-30T00:00:01.000Z"),
    }),
  ]);

  assert.deepEqual(results.map((result) => result.count).sort(), [0, 1]);
  assert.ok(["APPROVED", "REJECTED"].includes(state.status));
  assert.equal(state.hrStatus, state.status);
});

test("manager decision claim is tenant-scoped", async () => {
  const state = pendingLeave();
  const result = await claimManagerLeaveDecision(makeLeaveDelegate(state), {
    leaveId: state.id,
    tenantId: "another-tenant",
    employeeId: "manager-1",
    departmentId: state.departmentId,
    decision: "REJECTED",
  });

  assert.equal(result.count, 0);
  assert.equal(state.managerStatus, "PENDING");
});

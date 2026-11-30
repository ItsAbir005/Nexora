import assert from "node:assert/strict";
import test from "node:test";
import { schemas, validateBody } from "../src/middlewares/RequestValidation.js";

const runValidation = (schema: Parameters<typeof validateBody>[0], body: unknown) => {
  let statusCode = 200;
  let responseBody: unknown;
  let nextCalled = false;
  const req = { body } as any;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(value: unknown) {
      responseBody = value;
      return this;
    },
  } as any;

  validateBody(schema)(req, res, () => {
    nextCalled = true;
  });

  return { req, statusCode, responseBody, nextCalled };
};

test("leave request validation accepts a valid date range", () => {
  const result = runValidation(schemas.applyLeave, {
    type: "VACATION",
    startDate: "2026-12-01T00:00:00.000Z",
    endDate: "2026-12-03T00:00:00.000Z",
    reason: "Family trip",
  });

  assert.equal(result.nextCalled, true);
  assert.ok(result.req.body.startDate instanceof Date);
  assert.ok(result.req.body.endDate instanceof Date);
});

test("leave request validation rejects an end date before its start date", () => {
  const result = runValidation(schemas.applyLeave, {
    type: "VACATION",
    startDate: "2026-12-03T00:00:00.000Z",
    endDate: "2026-12-01T00:00:00.000Z",
  });

  assert.equal(result.statusCode, 400);
  assert.equal(result.nextCalled, false);
});

test("strict request schemas reject unexpected fields", () => {
  const result = runValidation(schemas.hrLeaveDecision, {
    leaveId: "leave-1",
    hrStatus: "APPROVED",
    tenantId: "tenant-from-client",
  });

  assert.equal(result.statusCode, 400);
  assert.equal(result.nextCalled, false);
});

test("leave decision validation rejects unsupported status values", () => {
  const result = runValidation(schemas.leaveDecision, {
    leaveId: "leave-1",
    managerStatus: "PENDING",
  });

  assert.equal(result.statusCode, 400);
  assert.equal(result.nextCalled, false);
});

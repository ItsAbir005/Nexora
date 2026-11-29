import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authorize } from '../src/middlewares/AuthMiddleware.js';

const runAuthorization = (role: string, allowedRoles: string[]) => {
  let statusCode = 200;
  let body: unknown;
  let nextCalled = false;
  const req = { userRole: role } as any;
  const res = {
    status(code: number) { statusCode = code; return this; },
    json(value: unknown) { body = value; return this; },
  } as any;

  authorize(...allowedRoles)(req, res, () => { nextCalled = true; });
  return { statusCode, body, nextCalled };
};

test('EMPLOYEE token is forbidden from ADMIN-only routes', () => {
  const result = runAuthorization('EMPLOYEE', ['ADMIN']);
  assert.equal(result.statusCode, 403);
  assert.equal(result.nextCalled, false);
  assert.deepEqual(result.body, { message: "Forbidden: You don't have permission" });
});

test('ADMIN token is allowed through ADMIN-only authorization', () => {
  const result = runAuthorization('ADMIN', ['ADMIN']);
  assert.equal(result.statusCode, 200);
  assert.equal(result.nextCalled, true);
});

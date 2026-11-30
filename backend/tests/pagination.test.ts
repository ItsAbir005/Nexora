import test from "node:test";
import assert from "node:assert/strict";
import { getPagination, paginationMeta } from "../src/utils/pagination.js";

test("pagination applies defaults and calculates the offset", () => {
  assert.deepEqual(getPagination({}), { page: 1, limit: 100, skip: 0 });
  assert.deepEqual(getPagination({ page: "3", limit: "20" }), {
    page: 3,
    limit: 20,
    skip: 40,
  });
});

test("pagination rejects invalid values and caps excessive limits", () => {
  assert.deepEqual(getPagination({ page: "-1", limit: "1000" }), {
    page: 1,
    limit: 100,
    skip: 0,
  });
});

test("pagination metadata includes total pages", () => {
  assert.deepEqual(paginationMeta(2, 25, 51), {
    page: 2,
    limit: 25,
    total: 51,
    totalPages: 3,
  });
});

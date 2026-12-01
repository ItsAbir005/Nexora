import assert from "node:assert/strict";
import test from "node:test";
import prisma, { systemPrisma } from "../src/utils/client.js";
import config from "../src/config/config.js";

test("system Prisma is distinct only when a separate URL is configured", () => {
  const hasSeparateUrl = Boolean(config.db.systemUrl && config.db.systemUrl !== config.db.url);
  if (hasSeparateUrl) {
    assert.notEqual(systemPrisma, prisma);
  } else {
    assert.equal(systemPrisma, prisma);
  }
});

test("RLS enforcement is only configured with a distinct system database URL", () => {
  if (config.rls.enforced) {
    assert.ok(config.db.systemUrl);
    assert.notEqual(config.db.systemUrl, config.db.url);
  }
});

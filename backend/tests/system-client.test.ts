import assert from "node:assert/strict";
import test from "node:test";
import { shouldUseSeparateSystemDatabase } from "../src/utils/systemDatabaseConfig.js";

test("uses a separate system client when distinct connection URLs are configured", () => {
  assert.equal(shouldUseSeparateSystemDatabase("postgres://app", "postgres://system", false), true);
});

test("allows local fallback when RLS is not enforced", () => {
  assert.equal(shouldUseSeparateSystemDatabase("postgres://app", undefined, false), false);
  assert.equal(shouldUseSeparateSystemDatabase("postgres://app", "postgres://app", false), false);
});

test("requires a distinct system connection when RLS is enforced", () => {
  assert.throws(
    () => shouldUseSeparateSystemDatabase("postgres://app", undefined, true),
    /distinct SYSTEM_DATABASE_URL/,
  );
  assert.throws(
    () => shouldUseSeparateSystemDatabase("postgres://app", "postgres://app", true),
    /distinct SYSTEM_DATABASE_URL/,
  );
});

test("requires an application connection string", () => {
  assert.throws(
    () => shouldUseSeparateSystemDatabase(undefined, undefined, false),
    /DATABASE_URL is required/,
  );
});

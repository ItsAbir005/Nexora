import assert from "node:assert/strict";
import test from "node:test";
import type { Prisma } from "@prisma/client";
import { withTenantContext } from "../src/utils/tenantContext.js";

test("sets tenant context transaction-locally before tenant work", async () => {
  const calls: string[] = [];
  const tx = {
    $queryRaw: async () => {
      calls.push("set-tenant-context");
      return [{ set_config: "tenant-a" }];
    },
  } as unknown as Prisma.TransactionClient;

  const prisma = {
    $transaction: async <T>(callback: (client: Prisma.TransactionClient) => Promise<T>) =>
      callback(tx),
  };

  const result = await withTenantContext(prisma, "tenant-a", async (scopedTx) => {
    assert.equal(scopedTx, tx);
    calls.push("tenant-query");
    return "completed";
  });

  assert.equal(result, "completed");
  assert.deepEqual(calls, ["set-tenant-context", "tenant-query"]);
});

test("rejects empty tenant IDs before opening a transaction", async () => {
  let transactionOpened = false;
  const prisma = {
    $transaction: async () => {
      transactionOpened = true;
      return undefined;
    },
  };

  await assert.rejects(
    () => withTenantContext(prisma, "  ", async () => undefined),
    /non-empty tenantId/,
  );
  assert.equal(transactionOpened, false);
});

test("does not run tenant work when context initialization fails", async () => {
  let workStarted = false;
  const tx = {
    $queryRaw: async () => {
      throw new Error("database unavailable");
    },
  } as unknown as Prisma.TransactionClient;
  const prisma = {
    $transaction: async <T>(callback: (client: Prisma.TransactionClient) => Promise<T>) =>
      callback(tx),
  };

  await assert.rejects(
    () => withTenantContext(prisma, "tenant-a", async () => {
      workStarted = true;
    }),
    /database unavailable/,
  );
  assert.equal(workStarted, false);
});

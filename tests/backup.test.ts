import { test } from "node:test";
import assert from "node:assert/strict";
import { backupBytes, backupLimit } from "../src/backup.ts";
test("UTF8, quoted separators, JSONB spaces and limit", () => {
  assert.equal(
    backupBytes({ x: ["я:,", 1] }),
    Buffer.byteLength('{"x": ["я:,", 1]}'),
  );
  assert.equal(backupBytes("a".repeat(backupLimit - 2)), backupLimit);
  assert.ok(backupBytes("я".repeat(backupLimit / 2)) > backupLimit);
});

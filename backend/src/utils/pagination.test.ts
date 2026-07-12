import assert from "node:assert/strict";
import test from "node:test";
import { cursorWhere, decodeCursor, encodeCursor, InvalidCursorError, pageResult } from "./pagination.js";

test("cursor round-trips stable createdAt/id ordering and rejects direction changes", () => {
  const row = { id: "b", createdAt: new Date("2026-07-12T12:00:00.000Z") };
  const encoded = encodeCursor(row, "desc");
  const decoded = decodeCursor(encoded, "desc");
  assert.equal(decoded?.id, "b");
  assert.deepEqual(cursorWhere(decoded, "desc"), {
    OR: [
      { createdAt: { lt: row.createdAt } },
      { createdAt: row.createdAt, id: { lt: "b" } },
    ],
  });
  assert.throws(() => decodeCursor(encoded, "asc"), InvalidCursorError);
  assert.throws(() => decodeCursor("not-a-cursor", "desc"), InvalidCursorError);
});

test("pageResult keeps limit rows and emits a cursor only when another row exists", () => {
  const rows = ["c", "b", "a"].map((id, i) => ({ id, createdAt: new Date(1000 - i) }));
  const first = pageResult(rows, 2, "desc", (row) => row.id);
  assert.deepEqual(first.items, ["c", "b"]);
  assert.ok(first.nextCursor);
  assert.equal(pageResult(rows.slice(0, 2), 2, "desc", (row) => row.id).nextCursor, null);
});

import { describe, expect, it, vi } from "vitest";
import { createLatestSaveQueue } from "./saveQueue";

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

describe("createLatestSaveQueue", () => {
  it("serializes requests and coalesces pending autosaves to the latest payload", async () => {
    const first = deferred();
    const worker = vi.fn((value) => value === "A" ? first.promise : Promise.resolve(value));
    const queue = createLatestSaveQueue(worker);

    const a = queue.enqueue("A");
    const b = queue.enqueue("B");
    const c = queue.enqueue("C");
    expect(worker).toHaveBeenCalledTimes(1);
    expect((await b).superseded).toBe(true);
    first.resolve("A");
    expect((await a).value).toBe("A");
    expect((await c).value).toBe("C");
    expect(worker.mock.calls.map(([value]) => value)).toEqual(["A", "C"]);
  });

  it("never lets an autosave replace a pending manual save", async () => {
    const first = deferred();
    const worker = vi.fn((value) => value === "A" ? first.promise : Promise.resolve(value));
    const queue = createLatestSaveQueue(worker);

    const a = queue.enqueue("A");
    const manual = queue.enqueue("MANUAL", { priority: "manual" });
    const auto = queue.enqueue("AUTO");
    expect((await auto).superseded).toBe(true);
    first.resolve("A");
    await a;
    expect((await manual).value).toBe("MANUAL");
    expect(worker.mock.calls.map(([value]) => value)).toEqual(["A", "MANUAL"]);
  });

  it("continues with the next payload after an error", async () => {
    const worker = vi.fn((value) => value === "bad" ? Promise.reject(new Error("offline")) : Promise.resolve(value));
    const queue = createLatestSaveQueue(worker);
    await expect(queue.enqueue("bad")).rejects.toThrow("offline");
    await expect(queue.enqueue("good")).resolves.toMatchObject({ value: "good" });
  });
});

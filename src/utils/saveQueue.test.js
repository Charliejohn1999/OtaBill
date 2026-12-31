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

  // FE-04 : pendant l'émission, un enregistrement automatique ne croise jamais la commande.
  it("an exclusive section waits for the save already running, then runs alone", async () => {
    const first = deferred();
    const order = [];
    const worker = vi.fn(async (value) => {
      if (value === "AUTO-1") await first.promise;
      order.push(`save:${value}`);
      return value;
    });
    const queue = createLatestSaveQueue(worker);

    const auto = queue.enqueue("AUTO-1");
    const section = queue.exclusive(async () => {
      order.push("section:start");
      const manual = await queue.enqueue("MANUAL", { priority: "manual" });
      order.push("section:issue");
      return manual.value;
    });
    await Promise.resolve();
    expect(order).toEqual([]);
    first.resolve();
    await auto;
    expect(await section).toBe("MANUAL");
    expect(order).toEqual(["save:AUTO-1", "section:start", "save:MANUAL", "section:issue"]);
  });

  it("an autosave fired during an exclusive section is dropped, and autosaves resume afterwards", async () => {
    const gate = deferred();
    const worker = vi.fn((value) => Promise.resolve(value));
    const queue = createLatestSaveQueue(worker);

    const section = queue.exclusive(async () => {
      await queue.enqueue("MANUAL", { priority: "manual" });
      await gate.promise;
    });
    await Promise.resolve();
    await Promise.resolve();
    // Le minuteur de l'enregistrement automatique sonne pendant l'émission.
    expect(await queue.enqueue("AUTO-LATE")).toEqual({ superseded: true, value: null });
    gate.resolve();
    await section;
    expect(worker.mock.calls.map(([value]) => value)).toEqual(["MANUAL"]);

    expect((await queue.enqueue("AUTO-AFTER")).value).toBe("AUTO-AFTER");
  });

  it("an exclusive section that fails still releases the queue", async () => {
    const queue = createLatestSaveQueue((value) => Promise.resolve(value));
    await expect(queue.exclusive(async () => { throw new Error("refus"); })).rejects.toThrow("refus");
    expect((await queue.enqueue("AUTO")).value).toBe("AUTO");
    await queue.whenIdle();
    expect(queue.isBusy()).toBe(false);
  });
});

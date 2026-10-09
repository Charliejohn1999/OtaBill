import { describe, expect, it } from "vitest";
import { parseSseBuffer } from "./sseChat";

describe("Otarie stream", () => {
  it("reads complete events and keeps the unfinished tail for the next chunk", () => {
    const first = parseSseBuffer('data: {"type":"text","delta":"Bon"}\n\ndata: {"type":"te');
    expect(first.events).toEqual([{ type: "text", delta: "Bon" }]);
    const second = parseSseBuffer(first.rest + 'xt","delta":"jour"}\n\n');
    expect(second.events).toEqual([{ type: "text", delta: "jour" }]);
    expect(second.rest).toBe("");
  });

  it("skips unreadable fragments", () => {
    expect(parseSseBuffer("data: {oops}\n\ndata: {\"type\":\"done\"}\n\n").events).toEqual([{ type: "done" }]);
  });
});

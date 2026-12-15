import { describe, expect, it } from "vitest";
import { GameLogic } from "./GameLogic";

describe("GameLogic", () => {
  it("stores gameplay state and dispatches events", () => {
    const logic = new GameLogic();
    logic.setState("score", 10);
    const received: unknown[] = [];
    logic.on("coin", payload => received.push(payload.value));
    logic.emit("coin", { value: 1 });
    expect(logic.getState("score")).toBe(10);
    expect(received).toEqual([1]);
  });
});

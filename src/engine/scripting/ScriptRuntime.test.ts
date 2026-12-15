import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ScriptRuntime } from "./ScriptRuntime";

describe("ScriptRuntime", () => {
  it("runs allow-listed movement commands", () => {
    const context = { position: new THREE.Vector3(), velocity: new THREE.Vector3() };
    const result = new ScriptRuntime().execute('move(1, 2, 3);\nsetVelocity(0, 4, 0);', context);
    expect(result.ok).toBe(true);
    expect(context.position.toArray()).toEqual([1, 2, 3]);
    expect(context.velocity.toArray()).toEqual([0, 4, 0]);
  });
  it("rejects arbitrary JavaScript without executing it", () => {
    const context = { position: new THREE.Vector3(), velocity: new THREE.Vector3() };
    const result = new ScriptRuntime().execute('globalThis.pwned = true', context);
    expect(result.ok).toBe(false);
    expect(result.error).toContain("unsupported command");
    expect((globalThis as { pwned?: boolean }).pwned).toBeUndefined();
  });
  it("captures log output", () => {
    const result = new ScriptRuntime().execute('log("level loaded");', {
      position: new THREE.Vector3(), velocity: new THREE.Vector3()
    });
    expect(result.logs).toEqual(["level loaded"]);
  });
});

import { describe, expect, it, vi } from "vitest";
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

  it("captures log output and only forwards logs after a successful run", () => {
    const log = vi.fn();
    const result = new ScriptRuntime().execute('log("level loaded");', {
      position: new THREE.Vector3(), velocity: new THREE.Vector3(), log
    });
    expect(result.logs).toEqual(["level loaded"]);
    expect(log).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith("level loaded");
  });

  it("does not commit partial vector changes after a later instruction fails", () => {
    const context = { position: new THREE.Vector3(1, 2, 3), velocity: new THREE.Vector3(4, 5, 6) };
    const result = new ScriptRuntime().execute('move(10, 0, 0);\nnotAllowed();', context);
    expect(result.ok).toBe(false);
    expect(context.position.toArray()).toEqual([1, 2, 3]);
    expect(context.velocity.toArray()).toEqual([4, 5, 6]);
  });

  it("rejects oversized scripts before parsing instructions", () => {
    const result = new ScriptRuntime().execute(" ".repeat(100_001), {
      position: new THREE.Vector3(), velocity: new THREE.Vector3()
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("100 KB");
  });

  it("rejects too many instructions", () => {
    const result = new ScriptRuntime().execute('log("x");\n'.repeat(1_001), {
      position: new THREE.Vector3(), velocity: new THREE.Vector3()
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("instruction limit");
  });

  it("rejects non-finite and out-of-range values", () => {
    const context = { position: new THREE.Vector3(), velocity: new THREE.Vector3() };
    expect(new ScriptRuntime().execute("move(Infinity, 0, 0);", context).ok).toBe(false);
    expect(new ScriptRuntime().execute("move(1000001, 0, 0);", context).ok).toBe(false);
    expect(context.position.toArray()).toEqual([0, 0, 0]);
  });

  it("rejects invalid log messages", () => {
    const context = { position: new THREE.Vector3(), velocity: new THREE.Vector3() };
    expect(new ScriptRuntime().execute("log(not-json);", context).ok).toBe(false);
    expect(new ScriptRuntime().execute(`log("${"x".repeat(2049)}");`, context).ok).toBe(false);
  });

  it("rejects invalid script contexts", () => {
    const result = new ScriptRuntime().execute("move(1, 0, 0);", {
      position: new THREE.Vector3(Number.NaN, 0, 0), velocity: new THREE.Vector3()
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("invalid vectors");
  });
});

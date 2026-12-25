import { describe, expect, it } from "vitest";
import { InputManager } from "./InputManager";

function eventWith<T extends Event>(type: string, values: Record<string, unknown> = {}): T {
  const event = new Event(type);
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(event, key, { configurable: true, value });
  }
  return event as T;
}

describe("InputManager", () => {
  it("tracks keyboard down, edge presses, releases and frame boundaries", () => {
    const target = new EventTarget();
    const input = new InputManager();
    input.attach(target as Window);
    target.dispatchEvent(eventWith<KeyboardEvent>("keydown", { code: "KeyW" }));
    target.dispatchEvent(eventWith<KeyboardEvent>("keydown", { code: "KeyW", repeat: true }));
    expect(input.isKeyDown("KeyW")).toBe(true);
    expect(input.wasKeyPressed("KeyW")).toBe(true);
    input.endFrame();
    expect(input.wasKeyPressed("KeyW")).toBe(false);
    target.dispatchEvent(eventWith<KeyboardEvent>("keyup", { code: "KeyW" }));
    expect(input.isKeyDown("KeyW")).toBe(false);
    expect(input.wasKeyReleased("KeyW")).toBe(true);
    input.dispose();
    expect(input.wasKeyReleased("KeyW")).toBe(false);
  });

  it("tracks pointer position, buttons and accumulated wheel input", () => {
    const target = new EventTarget();
    const input = new InputManager();
    input.attach(target as Window);
    target.dispatchEvent(eventWith<PointerEvent>("pointermove", { clientX: 120, clientY: 45 }));
    target.dispatchEvent(eventWith<PointerEvent>("pointerdown", { clientX: 120, clientY: 45, button: 0 }));
    target.dispatchEvent(eventWith<WheelEvent>("wheel", { deltaY: 80 }));
    target.dispatchEvent(eventWith<WheelEvent>("wheel", { deltaY: -20 }));
    expect(input.getPointerPosition()).toEqual({ x: 120, y: 45 });
    expect(input.isPointerButtonDown(0)).toBe(true);
    expect(input.wasPointerButtonPressed(0)).toBe(true);
    expect(input.getWheelDelta()).toBe(60);
    target.dispatchEvent(eventWith<PointerEvent>("pointerup", { clientX: 120, clientY: 45, button: 0 }));
    expect(input.wasPointerButtonReleased(0)).toBe(true);
    input.endFrame();
    expect(input.getWheelDelta()).toBe(0);
    expect(input.wasPointerButtonReleased(0)).toBe(false);
  });

  it("releases held inputs when the window loses focus", () => {
    const target = new EventTarget();
    const input = new InputManager();
    input.attach(target as Window);
    target.dispatchEvent(eventWith<KeyboardEvent>("keydown", { code: "Space" }));
    target.dispatchEvent(eventWith<PointerEvent>("pointerdown", { clientX: 1, clientY: 2, button: 2 }));
    target.dispatchEvent(new Event("blur"));
    expect(input.isKeyDown("Space")).toBe(false);
    expect(input.wasKeyReleased("Space")).toBe(true);
    expect(input.isPointerButtonDown(2)).toBe(false);
    expect(input.wasPointerButtonReleased(2)).toBe(true);
  });

  it("reads connected gamepad state safely", () => {
    const gamepad = {
      connected: true,
      buttons: [{ pressed: true }],
      axes: [0.25, Number.NaN],
    } as unknown as Gamepad;
    const input = new InputManager({ gamepads: () => [gamepad] });
    expect(input.isGamepadButtonDown(0)).toBe(true);
    expect(input.getGamepadAxis(0)).toBe(0.25);
    expect(input.getGamepadAxis(1)).toBe(0);
    expect(input.isGamepadButtonDown(-1)).toBe(false);
    expect(input.getGamepadAxis(9)).toBe(0);
  });

  it("can safely switch targets and detach listeners", () => {
    const first = new EventTarget();
    const second = new EventTarget();
    const input = new InputManager();
    input.attach(first as Window);
    input.attach(first as Window);
    input.attach(second as Window);
    first.dispatchEvent(eventWith<KeyboardEvent>("keydown", { code: "KeyA" }));
    second.dispatchEvent(eventWith<KeyboardEvent>("keydown", { code: "KeyD" }));
    expect(input.isKeyDown("KeyA")).toBe(false);
    expect(input.isKeyDown("KeyD")).toBe(true);
    input.detach();
    second.dispatchEvent(eventWith<KeyboardEvent>("keydown", { code: "KeyS" }));
    expect(input.isKeyDown("KeyD")).toBe(false);
    expect(input.isKeyDown("KeyS")).toBe(false);
  });
});

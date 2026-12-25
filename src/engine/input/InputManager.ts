export interface PointerPosition {
  readonly x: number;
  readonly y: number;
}

export interface InputManagerOptions {
  gamepads?: () => ArrayLike<Gamepad | null>;
}

/**
 * Browser input adapter for games and editor tools.
 * Call endFrame() once after each simulation frame to clear edge-triggered input.
 */
export class InputManager {
  private readonly keysDown = new Set<string>();
  private readonly keysPressed = new Set<string>();
  private readonly keysReleased = new Set<string>();
  private readonly pointerButtonsDown = new Set<number>();
  private readonly pointerButtonsPressed = new Set<number>();
  private readonly pointerButtonsReleased = new Set<number>();
  private pointer: PointerPosition = { x: 0, y: 0 };
  private wheelDelta = 0;
  private target: Window | null = null;
  private readonly gamepads: () => ArrayLike<Gamepad | null>;

  private readonly onKeyDown: EventListener = event => {
    const keyboard = event as KeyboardEvent;
    if (!keyboard.code) return;
    if (!this.keysDown.has(keyboard.code)) this.keysPressed.add(keyboard.code);
    this.keysDown.add(keyboard.code);
  };

  private readonly onKeyUp: EventListener = event => {
    const keyboard = event as KeyboardEvent;
    if (!keyboard.code) return;
    if (this.keysDown.delete(keyboard.code)) this.keysReleased.add(keyboard.code);
  };

  private readonly onBlur: EventListener = () => {
    for (const key of this.keysDown) this.keysReleased.add(key);
    this.keysDown.clear();
    for (const button of this.pointerButtonsDown) this.pointerButtonsReleased.add(button);
    this.pointerButtonsDown.clear();
  };

  private readonly onPointerMove: EventListener = event => {
    const pointer = event as PointerEvent;
    this.pointer = { x: pointer.clientX, y: pointer.clientY };
  };

  private readonly onPointerDown: EventListener = event => {
    const pointer = event as PointerEvent;
    this.pointer = { x: pointer.clientX, y: pointer.clientY };
    if (!this.pointerButtonsDown.has(pointer.button)) this.pointerButtonsPressed.add(pointer.button);
    this.pointerButtonsDown.add(pointer.button);
  };

  private readonly onPointerUp: EventListener = event => {
    const pointer = event as PointerEvent;
    this.pointer = { x: pointer.clientX, y: pointer.clientY };
    if (this.pointerButtonsDown.delete(pointer.button)) this.pointerButtonsReleased.add(pointer.button);
  };

  private readonly onWheel: EventListener = event => {
    this.wheelDelta += (event as WheelEvent).deltaY;
  };

  constructor(options: InputManagerOptions = {}) {
    this.gamepads = options.gamepads ?? (() => (
      typeof navigator !== "undefined" && typeof navigator.getGamepads === "function"
        ? navigator.getGamepads()
        : []
    ));
  }

  attach(target: Window): void {
    if (this.target === target) return;
    if (this.target) this.detach();
    this.target = target;
    target.addEventListener("keydown", this.onKeyDown);
    target.addEventListener("keyup", this.onKeyUp);
    target.addEventListener("blur", this.onBlur);
    target.addEventListener("pointermove", this.onPointerMove);
    target.addEventListener("pointerdown", this.onPointerDown);
    target.addEventListener("pointerup", this.onPointerUp);
    target.addEventListener("wheel", this.onWheel, { passive: true });
  }

  detach(): void {
    if (this.target) {
      this.target.removeEventListener("keydown", this.onKeyDown);
      this.target.removeEventListener("keyup", this.onKeyUp);
      this.target.removeEventListener("blur", this.onBlur);
      this.target.removeEventListener("pointermove", this.onPointerMove);
      this.target.removeEventListener("pointerdown", this.onPointerDown);
      this.target.removeEventListener("pointerup", this.onPointerUp);
      this.target.removeEventListener("wheel", this.onWheel);
    }
    this.target = null;
    this.clear();
  }

  dispose(): void {
    this.detach();
  }

  isKeyDown(code: string): boolean { return this.keysDown.has(code); }
  wasKeyPressed(code: string): boolean { return this.keysPressed.has(code); }
  wasKeyReleased(code: string): boolean { return this.keysReleased.has(code); }

  isPointerButtonDown(button: number): boolean { return this.pointerButtonsDown.has(button); }
  wasPointerButtonPressed(button: number): boolean { return this.pointerButtonsPressed.has(button); }
  wasPointerButtonReleased(button: number): boolean { return this.pointerButtonsReleased.has(button); }

  getPointerPosition(): PointerPosition { return { ...this.pointer }; }
  getWheelDelta(): number { return this.wheelDelta; }

  isGamepadButtonDown(buttonIndex: number, gamepadIndex = 0): boolean {
    if (!Number.isInteger(buttonIndex) || buttonIndex < 0 || !Number.isInteger(gamepadIndex) || gamepadIndex < 0) return false;
    const gamepad = this.gamepads()[gamepadIndex];
    return Boolean(gamepad?.connected && gamepad.buttons[buttonIndex]?.pressed);
  }

  getGamepadAxis(axisIndex: number, gamepadIndex = 0): number {
    if (!Number.isInteger(axisIndex) || axisIndex < 0 || !Number.isInteger(gamepadIndex) || gamepadIndex < 0) return 0;
    const gamepad = this.gamepads()[gamepadIndex];
    const value = gamepad?.connected ? gamepad.axes[axisIndex] : undefined;
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }

  /** Clear one-frame press/release and wheel values after the simulation consumes them. */
  endFrame(): void {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointerButtonsPressed.clear();
    this.pointerButtonsReleased.clear();
    this.wheelDelta = 0;
  }

  private clear(): void {
    this.keysDown.clear();
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointerButtonsDown.clear();
    this.pointerButtonsPressed.clear();
    this.pointerButtonsReleased.clear();
    this.pointer = { x: 0, y: 0 };
    this.wheelDelta = 0;
  }
}

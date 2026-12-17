import * as THREE from "three";

export interface ScriptContext {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  log?: (message: string) => void;
}
export interface ScriptResult { ok: boolean; logs: string[]; error?: string; }

const MAX_SOURCE_LENGTH = 100_000;
const MAX_INSTRUCTIONS = 1_000;
const MAX_LOG_ENTRIES = 256;
const MAX_LOG_LENGTH = 2_048;
const MAX_VECTOR_COMPONENT = 1_000_000;
const COMMAND_PATTERN = /^(log|move|setPosition|setVelocity)\((.*)\);?$/;

/**
 * Deterministic, bounded gameplay command VM.
 * It never evaluates JavaScript or TypeScript. Context changes are committed
 * only when every instruction succeeds, preventing partial script mutations.
 */
export class ScriptRuntime {
  execute(source: string, context: ScriptContext): ScriptResult {
    const logs: string[] = [];
    if (typeof source !== "string" || source.length > MAX_SOURCE_LENGTH) {
      return { ok: false, logs, error: "Script source exceeds the 100 KB limit." };
    }
    if (!context || !(context.position instanceof THREE.Vector3) ||
        !(context.velocity instanceof THREE.Vector3) ||
        !context.position.toArray().every(Number.isFinite) ||
        !context.velocity.toArray().every(Number.isFinite)) {
      return { ok: false, logs, error: "Script context contains invalid vectors." };
    }

    const position = context.position.clone();
    const velocity = context.velocity.clone();
    const lines = source.split(/\r?\n/);
    if (lines.length > MAX_INSTRUCTIONS) {
      return { ok: false, logs, error: `Script exceeds the ${MAX_INSTRUCTIONS}-instruction limit.` };
    }

    const fail = (message: string): ScriptResult => ({ ok: false, logs: [...logs], error: message });
    const checkVector = (vector: THREE.Vector3, lineNumber: number): string | null => {
      const values = vector.toArray();
      return values.every(value => Number.isFinite(value) && Math.abs(value) <= MAX_VECTOR_COMPONENT)
        ? null
        : `Line ${lineNumber}: vector result is outside the supported numeric range.`;
    };

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index].trim();
      if (!line || line.startsWith("//")) continue;
      const match = COMMAND_PATTERN.exec(line);
      if (!match) return fail(`Line ${index + 1}: unsupported command. Use log, move, setPosition, or setVelocity.`);
      const [, command, raw] = match;

      if (command === "log") {
        let message: unknown;
        try { message = JSON.parse(raw); }
        catch { return fail(`Line ${index + 1}: log expects a valid quoted JSON string.`); }
        if (typeof message !== "string") return fail(`Line ${index + 1}: log expects a string.`);
        if (message.length > MAX_LOG_LENGTH) return fail(`Line ${index + 1}: log message exceeds ${MAX_LOG_LENGTH} characters.`);
        if (logs.length >= MAX_LOG_ENTRIES) return fail(`Line ${index + 1}: script exceeds the ${MAX_LOG_ENTRIES}-message log limit.`);
        logs.push(message);
        continue;
      }

      const rawValues = raw.split(",");
      if (rawValues.length !== 3 || rawValues.some(value => value.trim() === "")) {
        return fail(`Line ${index + 1}: expected exactly three finite numbers.`);
      }
      const values = rawValues.map(value => Number(value.trim()));
      if (values.some(value => !Number.isFinite(value) || Math.abs(value) > MAX_VECTOR_COMPONENT)) {
        return fail(`Line ${index + 1}: values must be finite and within ±${MAX_VECTOR_COMPONENT}.`);
      }
      const vector = new THREE.Vector3(values[0], values[1], values[2]);
      if (command === "move") position.add(vector);
      else if (command === "setPosition") position.copy(vector);
      else velocity.copy(vector);

      const vectorError = checkVector(command === "setVelocity" ? velocity : position, index + 1);
      if (vectorError) return fail(vectorError);
    }

    context.position.copy(position);
    context.velocity.copy(velocity);
    for (const message of logs) context.log?.(message);
    return { ok: true, logs };
  }
}

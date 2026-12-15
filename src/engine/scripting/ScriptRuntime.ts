import * as THREE from "three";

export interface ScriptContext {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  log?: (message: string) => void;
}
export interface ScriptResult { ok: boolean; logs: string[]; error?: string; }

/**
 * Intentionally small command interpreter. It never uses eval/new Function and
 * only permits an allow-listed set of numeric gameplay commands.
 */
export class ScriptRuntime {
  execute(source: string, context: ScriptContext): ScriptResult {
    const logs: string[] = [];
    const write = (message: string) => { logs.push(message); context.log?.(message); };
    const lines = source.split(/\r?\n/);
    try {
      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index].trim();
        if (!line || line.startsWith("//")) continue;
        const match = /^(log|move|setPosition|setVelocity)\((.*)\);?$/.exec(line);
        if (!match) throw new Error(`Line ${index + 1}: unsupported command`);
        const [, command, raw] = match;
        if (command === "log") {
          const message = JSON.parse(raw) as unknown;
          if (typeof message !== "string") throw new Error(`Line ${index + 1}: log expects a string`);
          write(message);
          continue;
        }
        const values = raw.split(",").map(value => Number(value.trim()));
        if (values.length !== 3 || values.some(value => !Number.isFinite(value))) {
          throw new Error(`Line ${index + 1}: expected three finite numbers`);
        }
        const vector = new THREE.Vector3(values[0], values[1], values[2]);
        if (command === "move") context.position.add(vector);
        else if (command === "setPosition") context.position.copy(vector);
        else context.velocity.copy(vector);
      }
      return { ok: true, logs };
    } catch (error) {
      return { ok: false, logs, error: error instanceof Error ? error.message : "Script failed" };
    }
  }
}

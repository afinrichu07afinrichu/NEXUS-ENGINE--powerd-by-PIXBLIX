import * as THREE from "three";
import type { NexusProject } from "../../scene";
import type { GameRuntime } from "../runtime/GameRuntime";
import { ScriptRuntime, type ScriptResult } from "./ScriptRuntime";

export interface ProjectScriptExecution extends ScriptResult {
  objectId: string;
}

/** Execute enabled project scripts once when a Play Test session starts. */
export function executeProjectScripts(project: NexusProject, runtime: GameRuntime): ProjectScriptExecution[] {
  const interpreter = new ScriptRuntime();
  const results: ProjectScriptExecution[] = [];
  for (const script of project.scripts ?? []) {
    if (!script.enabled) continue;
    const body = runtime.getBody(script.objectId);
    if (!body) {
      results.push({ objectId: script.objectId, ok: false, logs: [], error: "Script target is not present in the runtime scene." });
      continue;
    }
    const position = new THREE.Vector3(...body.position);
    const velocity = new THREE.Vector3(...body.velocity);
    const result = interpreter.execute(script.source, { position, velocity });
    if (result.ok) {
      body.position = position.toArray() as [number, number, number];
      body.velocity = velocity.toArray() as [number, number, number];
    }
    results.push({ ...result, objectId: script.objectId });
  }
  return results;
}

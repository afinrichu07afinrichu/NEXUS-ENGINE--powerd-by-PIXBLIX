import type { NexusProject, SceneObject } from "../../scene";
import type { Vec3 } from "./GameRuntime";

export interface PlayerObjectDefinition {
  id: string;
  kind: SceneObject["kind"];
  position: Vec3;
  halfExtents: Vec3;
  color: string;
  isStatic: boolean;
}

export interface PlayerProjectDefinition {
  name: string;
  objects: PlayerObjectDefinition[];
  playerId: string | null;
}

export function createPlayerProjectDefinition(project: NexusProject): PlayerProjectDefinition {
  const player = project.scene.objects.find(object => object.kind !== "plane");
  const objects = project.scene.objects.map((object): PlayerObjectDefinition => {
    const radius = object.kind === "sphere" ? 0.65 : 0.5;
    return {
      id: object.id,
      kind: object.kind,
      position: [...object.position],
      halfExtents: object.kind === "plane"
        ? [Math.max(0.05, Math.abs(object.scale[0]) / 2), Math.max(0.02, 0.04 * Math.abs(object.scale[1])), Math.max(0.05, Math.abs(object.scale[2]) / 2)]
        : [radius * Math.abs(object.scale[0]), radius * Math.abs(object.scale[1]), radius * Math.abs(object.scale[2])],
      color: object.color,
      isStatic: object.id !== player?.id,
    };
  });
  return { name: project.name, objects, playerId: player?.id ?? null };
}

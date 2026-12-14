import { Entity } from "./Entity";

/** Owns the entities that make up one editable or playable world. */
export class Scene {
  private readonly entities = new Map<string, Entity>();

  constructor(public name = "Main Scene") {}

  addEntity(entity: Entity): Entity {
    if (this.entities.has(entity.id)) {
      throw new Error(`Entity id already exists in scene: ${entity.id}`);
    }
    this.entities.set(entity.id, entity);
    return entity;
  }

  createEntity(name = "Entity"): Entity {
    return this.addEntity(new Entity(name));
  }

  removeEntity(id: string): boolean {
    return this.entities.delete(id);
  }

  getEntity(id: string): Entity | undefined {
    return this.entities.get(id);
  }

  getEntities(): readonly Entity[] {
    return [...this.entities.values()];
  }

  update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError("deltaSeconds must be a finite, non-negative number");
    }
    for (const entity of this.entities.values()) entity.update(deltaSeconds);
  }

  clear(): void {
    this.entities.clear();
  }
}

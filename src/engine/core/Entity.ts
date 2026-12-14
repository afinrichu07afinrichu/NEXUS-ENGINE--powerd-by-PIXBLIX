import { Component } from "./Component";
import { Transform } from "./Transform";

let nextEntityId = 1;

/** A uniquely identified object in a NEXUS scene. */
export class Entity {
  readonly id: string;
  readonly transform: Transform;
  active = true;
  private readonly components = new Map<Function, Component>();

  constructor(public name = "Entity", id?: string) {
    this.id = id ?? `nexus-entity-${nextEntityId++}`;
    this.transform = this.addComponent(new Transform());
  }

  addComponent<T extends Component>(component: T): T {
    const key = component.constructor;
    const previous = this.components.get(key);
    if (previous) {
      previous.onDetach();
      previous.entity = null;
    }
    component.entity = this;
    this.components.set(key, component);
    component.onAttach();
    return component;
  }

  getComponent<T extends Component>(type: new (...args: any[]) => T): T | undefined {
    for (const component of this.components.values()) {
      if (component instanceof type) return component as T;
    }
    return undefined;
  }

  removeComponent<T extends Component>(type: new (...args: any[]) => T): boolean {
    const component = this.getComponent(type);
    if (!component || component instanceof Transform) return false;
    component.onDetach();
    component.entity = null;
    for (const [key, value] of this.components) {
      if (value === component) return this.components.delete(key);
    }
    return false;
  }

  update(deltaSeconds: number): void {
    if (!this.active) return;
    for (const component of this.components.values()) {
      if (component.enabled) component.update(deltaSeconds);
    }
  }

  getComponents(): readonly Component[] {
    return [...this.components.values()];
  }
}

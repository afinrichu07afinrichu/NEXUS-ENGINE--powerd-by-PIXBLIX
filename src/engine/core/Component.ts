/** Base class for every attachable engine component. */
export abstract class Component {
  entity: import("./Entity").Entity | null = null;
  enabled = true;

  onAttach(): void {}
  onDetach(): void {}
  update(_deltaSeconds: number): void {}
}

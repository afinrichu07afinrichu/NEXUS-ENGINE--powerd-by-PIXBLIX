import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { NexusProject } from "../../scene";
import {
  collaborationTopic,
  createProjectUpdateMessage,
  parseProjectUpdateMessage,
} from "./CollaborationProtocol";

export interface CollaboratorPresence {
  userId: string;
  email?: string;
  joinedAt: string;
}

export interface CollaborationCallbacks {
  onProjectUpdate: (project: NexusProject, revision: number) => void;
  onPresence: (collaborators: CollaboratorPresence[]) => void;
  onStatus?: (status: "connecting" | "connected" | "disconnected" | "error") => void;
}

export class ProjectCollaborationSession {
  private channel: RealtimeChannel | null = null;
  private revision = 0;
  private connected = false;

  private constructor(
    private readonly client: SupabaseClient,
    private readonly projectId: string,
    private readonly userId: string,
    private readonly callbacks: CollaborationCallbacks,
  ) {}

  static async join(
    client: SupabaseClient,
    projectId: string,
    userId: string,
    callbacks: CollaborationCallbacks,
  ): Promise<ProjectCollaborationSession> {
    const session = new ProjectCollaborationSession(client, projectId, userId, callbacks);
    await session.open();
    return session;
  }

  private open(): Promise<void> {
    const topic = collaborationTopic(this.projectId);
    this.callbacks.onStatus?.("connecting");
    this.channel = this.client.channel(topic, {
      config: { private: true, presence: { key: this.userId } },
    });
    this.channel
      .on("broadcast", { event: "project_update" }, ({ payload }) => {
        const message = parseProjectUpdateMessage(payload, this.projectId, this.revision, this.userId);
        if (!message) return;
        this.revision = message.revision;
        this.callbacks.onProjectUpdate(message.project, message.revision);
      })
      .on("presence", { event: "sync" }, () => {
        const state = this.channel?.presenceState() ?? {};
        const collaborators = Object.values(state).flat().flatMap((entry) => {
          const value = entry as Record<string, unknown>;
          if (typeof value.userId !== "string" || typeof value.joinedAt !== "string") return [];
          return [{ userId: value.userId, joinedAt: value.joinedAt,
            ...(typeof value.email === "string" ? { email: value.email } : {}) }];
        });
        this.callbacks.onPresence(collaborators);
      });

    return new Promise((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        this.callbacks.onStatus?.("error");
        void this.leave();
        reject(new Error("Timed out connecting to project collaboration"));
      }, 12_000);
      this.channel!.subscribe(async (status) => {
        if (status === "SUBSCRIBED" && !settled) {
          settled = true;
          clearTimeout(timeout);
          try {
            await this.channel!.track({ userId: this.userId, joinedAt: new Date().toISOString() });
            this.connected = true;
            this.callbacks.onStatus?.("connected");
            resolve();
          } catch (error) {
            this.callbacks.onStatus?.("error");
            reject(error);
          }
        } else if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && !settled) {
          settled = true;
          clearTimeout(timeout);
          this.callbacks.onStatus?.("error");
          reject(new Error("Project collaboration channel could not be opened"));
        } else if (status === "CLOSED") {
          this.connected = false;
          this.callbacks.onStatus?.("disconnected");
        }
      });
    });
  }

  async publish(project: NexusProject): Promise<number> {
    if (!this.channel || !this.connected) throw new Error("Project collaboration is not connected");
    const nextRevision = this.revision + 1;
    const message = createProjectUpdateMessage(this.projectId, this.userId, nextRevision, project);
    const result = await this.channel.send({ type: "broadcast", event: "project_update", payload: message });
    if (result !== "ok") throw new Error("Project update could not be broadcast");
    this.revision = nextRevision;
    return nextRevision;
  }

  async leave(): Promise<void> {
    this.connected = false;
    const channel = this.channel;
    this.channel = null;
    if (channel) await this.client.removeChannel(channel);
    this.callbacks.onStatus?.("disconnected");
  }
}

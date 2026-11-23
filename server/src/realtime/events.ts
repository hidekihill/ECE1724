// Shared wire contract. The browser can import these as types without server code.
export type ProjectResource = "project" | "members" | "tasks" | "meetings" | "board" | "attachments";
export type ProjectChange = { projectId: number; resource: ProjectResource };
export type Reminder = {
  projectId: number;
  kind: "task" | "meeting";
  itemId: number;
  title: string;
  startsAt: string; // UTC ISO timestamp
  endsAt?: string;
};
export type RoomResult =
  | { ok: true }
  | { ok: false; error: "INVALID_PROJECT" | "FORBIDDEN" | "UNAVAILABLE" };
export interface ClientToServerEvents {
  "project:join": (projectId: number, reply: (result: RoomResult) => void) => void;
  "project:leave": (projectId: number, reply: (result: RoomResult) => void) => void;
}
export type AccessNotice = { projectId: number; reason: "removed" | "deleted" | "unavailable" };
export interface ServerToClientEvents {
  "project:deleted": (notice: { projectId: number }) => void;
  "project:access-revoked": (notice: AccessNotice) => void;
  "project:changed": (change: ProjectChange) => void;
  "project:reminder": (reminder: Reminder) => void;
}

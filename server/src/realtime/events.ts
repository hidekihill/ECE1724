// Shared wire contract. The browser can import these as types without server code.
export type ProjectResource = "tasks" | "meetings" | "board" | "attachments";
export type ProjectChange = { projectId: number; resource: ProjectResource };
export type Reminder = {
  projectId: number;
  kind: "task" | "meeting";
  itemId: number;
  title: string;
  startsAt: string; // UTC ISO timestamp
};
export type RoomResult =
  | { ok: true }
  | { ok: false; error: "INVALID_PROJECT" | "FORBIDDEN" | "UNAVAILABLE" };
export interface ClientToServerEvents {
  "project:join": (projectId: number, reply: (result: RoomResult) => void) => void;
  "project:leave": (projectId: number, reply: (result: RoomResult) => void) => void;
}
export interface ServerToClientEvents {
  "project:changed": (change: ProjectChange) => void;
  "project:reminder": (reminder: Reminder) => void;
}

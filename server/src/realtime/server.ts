import type { IncomingMessage, Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents, ProjectChange, Reminder } from "./events.js";

// Implement these with Better Auth's cookie session and the Prisma membership table.
// Never accept a user ID supplied by the client as proof of identity.
export interface ProjectAccess {
  getUserId(request: IncomingMessage): Promise<string | null>;
  isProjectMember(userId: string, projectId: number): Promise<boolean>;
}
export interface RealtimeOptions {
  access: ProjectAccess;
  allowedOrigins: string[];
}
type SocketData = { userId: string };
type InterServerEvents = Record<string, never>;
type ProjectSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
const validProjectId = (id: unknown): id is number =>
  typeof id === "number" && Number.isSafeInteger(id) && id > 0;
const roomName = (id: number) => `project:${id}`;

export function createProjectRealtime(httpServer: HttpServer, options: RealtimeOptions) {
  const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(httpServer, {
    cors: { origin: options.allowedOrigins, credentials: true },
    // CORS alone does not protect WebSocket connections. Check their Origin too.
    allowRequest: (request, done) => {
      const origin = request.headers.origin;
      done(null, origin === undefined || options.allowedOrigins.includes(origin));
    },
    maxHttpBufferSize: 16 * 1024,
  });

  io.use(async (socket, next) => {
    try {
      const userId = await options.access.getUserId(socket.request);
      if (!userId) return next(new Error("UNAUTHENTICATED"));
      socket.data.userId = userId;
      next();
    } catch {
      next(new Error("AUTH_UNAVAILABLE"));
    }
  });

  async function authorized(socket: ProjectSocket, projectId: number) {
    // Re-read sessions and membership: logout, expiry and member removal must stop delivery.
    const userId = await options.access.getUserId(socket.request);
    return userId === socket.data.userId && userId !== null &&
      await options.access.isProjectMember(userId, projectId);
  }

  io.on("connection", (socket) => {
    socket.on("project:join", async (projectId, reply) => {
      if (typeof reply !== "function") return;
      if (!validProjectId(projectId)) return reply({ ok: false, error: "INVALID_PROJECT" });
      try {
        if (!await authorized(socket, projectId)) return reply({ ok: false, error: "FORBIDDEN" });
        if (!socket.connected) return;
        await socket.join(roomName(projectId));
        reply({ ok: true });
      } catch {
        reply({ ok: false, error: "UNAVAILABLE" });
      }
    });
    socket.on("project:leave", async (projectId, reply) => {
      if (typeof reply !== "function") return;
      if (!validProjectId(projectId)) return reply({ ok: false, error: "INVALID_PROJECT" });
      await socket.leave(roomName(projectId));
      reply({ ok: true });
    });
  });

  // Only trusted server code publishes. Clients cannot broadcast arbitrary project events.
  // Await this AFTER a successful database commit; do not put it inside a transaction.
  async function deliver(projectId: number, send: (socket: Parameters<typeof authorized>[0]) => void) {
    if (!validProjectId(projectId)) throw new Error("Invalid project ID");
    const sockets = [...(io.sockets.adapter.rooms.get(roomName(projectId)) ?? [])];
    await Promise.all(sockets.map(async (id) => {
      const socket = io.sockets.sockets.get(id);
      if (!socket) return;
      try {
        if (await authorized(socket, projectId)) {
          if (socket.connected && socket.rooms.has(roomName(projectId))) send(socket);
        } else {
          socket.emit("project:access-revoked", { projectId, reason: "removed" });
          await socket.leave(roomName(projectId));
        }
      } catch {
        console.error("Realtime access lookup failed", { projectId });
        socket.emit("project:access-revoked", { projectId, reason: "unavailable" });
        // Clients explicitly rejoin and refetch after recovery.
        await socket.leave(roomName(projectId));
      }
    }));
  }
  function revoke(projectId: number, reason: "removed" | "deleted", userId?: string) {
    for (const socket of io.sockets.sockets.values()) {
      if (socket.rooms.has(roomName(projectId)) && (!userId || socket.data.userId === userId)) {
        if (reason === "deleted") socket.emit("project:deleted", { projectId });
        socket.emit("project:access-revoked", { projectId, reason });
        void socket.leave(roomName(projectId));
      }
    }
  }
  return {
    removeMember: (projectId: number, userId: string) => revoke(projectId, "removed", userId),
    projectDeleted: (projectId: number) => revoke(projectId, "deleted"),
    publishChange: (change: ProjectChange) =>
      deliver(change.projectId, (socket) => socket.emit("project:changed", change)),
    publishReminder: (reminder: Reminder) =>
      deliver(reminder.projectId, (socket) => socket.emit("project:reminder", reminder)),
    close: () => new Promise<void>((resolve) => io.close(() => resolve())),
  };
}

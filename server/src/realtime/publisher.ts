import type { Request } from "express";
import type { createProjectRealtime } from "./server.js";
export type RealtimePublisher = ReturnType<typeof createProjectRealtime>;
export function realtimeFor(req: Request): RealtimePublisher {
  const publisher = req.app.locals.realtime as RealtimePublisher | undefined;
  if (!publisher) throw new Error("Realtime publisher not initialized");
  return publisher;
}

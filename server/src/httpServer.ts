import { createServer } from "node:http";
import type { Express } from "express";
import { createProjectRealtime, type RealtimeOptions } from "./realtime/server.js";

export function createApplicationServer(app: Express, realtimeOptions: RealtimeOptions) {
  const httpServer = createServer(app);
  const realtime = createProjectRealtime(httpServer, realtimeOptions);
  app.locals.realtime = realtime;
  return { httpServer, realtime };
}

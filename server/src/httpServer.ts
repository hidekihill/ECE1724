import { createServer } from "node:http";
import { app } from "./app.js";
import { createProjectRealtime, type RealtimeOptions } from "./realtime/server.js";

export function createApplicationServer(realtimeOptions: RealtimeOptions) {
  const httpServer = createServer(app);
  const realtime = createProjectRealtime(httpServer, realtimeOptions);
  return { httpServer, realtime };
}

// Builds the Express app: middleware first, then routes, then error handling.
import { toNodeHandler } from "better-auth/node";
import express from "express";
import { auth } from "./auth.js";
import { docsRouter } from "./docs.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { requireAuth } from "./middleware/requireAuth.js";
import {
  attachmentsRouter,
  meetingAttachmentsRouter,
  taskAttachmentsRouter,
} from "./routes/attachments.js";
import { upcomingRouter } from "./routes/upcoming.js";
import { projectsRouter } from "./routes/projects.js";

export const app = express();

// Better Auth must come before express.json(), because it reads the request body itself.
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

// Health check, used to confirm the server is up.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// API docs (Swagger UI) built from server/openapi.yaml. Open to everyone, like the health check.
app.use("/api/docs", docsRouter);

// Every route below needs a logged-in user.
app.use("/api/projects/:projectId/upcoming", requireAuth, upcomingRouter);
app.use("/api/projects", requireAuth, projectsRouter);
app.use("/api/attachments", requireAuth, attachmentsRouter);
app.use("/api/tasks/:taskId/attachments", requireAuth, taskAttachmentsRouter);
app.use("/api/meetings/:meetingId/attachments", requireAuth, meetingAttachmentsRouter);

// These two must stay last.
app.use(notFound);
app.use(errorHandler);

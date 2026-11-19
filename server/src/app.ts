// Builds the Express app: middleware first, then routes, then error handling.
import { toNodeHandler } from "better-auth/node";
import express from "express";
import { auth } from "./auth.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

export const app = express();

// Better Auth must come before express.json(), because it reads the request body itself.
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

// Health check, used to confirm the server is up.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// New routers go here, e.g. app.use("/api/projects", projectsRouter);

// These two must stay last.
app.use(notFound);
app.use(errorHandler);

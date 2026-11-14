// Builds the Express app: middleware first, then routes, then error handling.
import express from "express";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

export const app = express();

app.use(express.json());

// Health check, used to confirm the server is up.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// New routers go here, e.g. app.use("/api/projects", projectsRouter);

// These two must stay last.
app.use(notFound);
app.use(errorHandler);

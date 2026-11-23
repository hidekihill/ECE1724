// Serves the API contract (server/openapi.yaml) as an interactive Swagger UI page.
//   http://localhost:3000/api/docs              -> clickable docs with "Try it out"
//   http://localhost:3000/api/docs/openapi.json -> the raw contract as JSON
import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { parse } from "yaml";

// openapi.yaml sits in server/, one folder up from both src/ (dev) and dist/ (build).
const spec = parse(readFileSync(new URL("../openapi.yaml", import.meta.url), "utf8"));

export const docsRouter = Router();

docsRouter.get("/openapi.json", (_req, res) => {
  res.json(spec);
});

docsRouter.use("/", swaggerUi.serve, swaggerUi.setup(spec));

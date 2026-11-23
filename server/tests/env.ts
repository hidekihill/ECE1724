// Loads the shared .env (for DATABASE_URL) before any test imports the database client.
import { existsSync } from "node:fs";

if (existsSync("../.env")) {
  process.loadEnvFile("../.env");
}

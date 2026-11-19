// Better Auth setup: email/password sign-up and login, with sessions stored in Postgres.
// Routes are served under /api/auth/* (mounted in app.ts).
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./db.js";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
  },
  // The React dev server. Requests from other addresses are rejected.
  trustedOrigins: [process.env.CLIENT_URL ?? "http://localhost:5173"],
});

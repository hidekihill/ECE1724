// Better Auth setup: email/password sign-up and login, with sessions stored in Postgres.
// Routes are served under /api/auth/* (mounted in app.ts).
//
// Better Auth handles the security-sensitive parts for us:
//   - hashes passwords (stored in the account table, never in user) and requires 8+ characters
//   - keeps one row per login in the session table, and sets an HttpOnly, SameSite=Lax cookie
//     that page scripts cannot read; sessions last 7 days
// It does not decide who may see a project: that is our own check in middleware/requireMember.ts.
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

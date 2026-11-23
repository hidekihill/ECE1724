// Protects routes that need a logged-in user. Use it like:
//   router.get("/", requireAuth, handler)
// Inside the handler, req.user is the logged-in user.
import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";
import { auth } from "../auth.js";
import { HttpError } from "./errorHandler.js";

type SessionUser = typeof auth.$Infer.Session.user;

// Adds req.user to Express's Request type. It is only set after requireAuth runs,
// so handlers behind requireAuth can safely write req.user!.
declare global {
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

// Socket.IO (Muhammad): the same session lookup works for the socket handshake.
// In server/src/index.ts, replace the deny-all getUserId with something like:
//   getUserId: async (request) => {
//     const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
//     return session?.user.id ?? null;
//   },
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  // Better Auth reads the session cookie from the request headers.
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });

  if (!session) {
    throw new HttpError(401, "Not logged in");
  }

  req.user = session.user;
  next();
}

// Protects routes under /api/projects/:projectId. Use after requireAuth:
//   router.get("/:projectId", requireMember, handler)
//   router.delete("/:projectId", requireMember, requireOwner, handler)
//
// Access rules (shared with the API contract):
//   - Not a member, or the project does not exist -> 404, so outsiders can't tell it exists.
//   - A member, but not the owner, for owner-only actions -> 403.
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db.js";
import type { MemberRole } from "../generated/prisma/client.js";
import { HttpError } from "./errorHandler.js";

// Adds req.membership to Express's Request type. It is only set after requireMember runs.
declare global {
  namespace Express {
    interface Request {
      membership?: { projectId: number; role: MemberRole };
    }
  }
}

// Socket.IO (Muhammad): the same membership query works for joining a project room.
// In server/src/index.ts, replace the deny-all isProjectMember with something like:
//   isProjectMember: async (userId, projectId) =>
//     (await prisma.projectMember.findUnique({
//       where: { userId_projectId: { userId, projectId } },
//     })) !== null,
export async function requireMember(req: Request, _res: Response, next: NextFunction) {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId < 1) {
    throw new HttpError(400, "projectId must be a positive integer");
  }

  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: req.user!.id, projectId } },
  });
  if (!member) {
    throw new HttpError(404, "Project not found");
  }

  req.membership = { projectId, role: member.role };
  next();
}

export function requireOwner(req: Request, _res: Response, next: NextFunction) {
  if (req.membership?.role !== "owner") {
    throw new HttpError(403, "Only the project owner can do this");
  }
  next();
}

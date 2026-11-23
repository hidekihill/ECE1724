import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../auth.js";
import { prisma } from "../db.js";
import type { ProjectAccess } from "./server.js";
export const projectAccess: ProjectAccess = {
  getUserId: async (request) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
    return session?.user.id ?? null;
  },
  isProjectMember: async (userId, projectId) =>
    await prisma.projectMember.findUnique({ where: { userId_projectId: { userId, projectId } } }) !== null,
};

// Members: /api/projects/:projectId/members (see the Members section of openapi.yaml).
// Mounted inside projectsRouter after requireMember, so req.user and req.membership are always set.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, parseBody } from "../middleware/errorHandler.js";
import { requireOwner } from "../middleware/requireMember.js";

// mergeParams lets this router read :projectId from the parent path.
export const membersRouter = Router({ mergeParams: true });

// Live updates (after Muhammad's realtime PR is merged): uncomment the realtime.publishChange
// lines below. First add "project" and "members" to ProjectResource in realtime/events.ts,
// and pass the realtime publisher into this router (see docs/realtime.md).

// ---- Request bodies ----

const role = z.enum(["owner", "member"]);

const memberInput = z.object({
  email: z.email(),
  role: role.default("member"),
});

const roleUpdate = z.object({ role });

// ---- Helpers ----

// The member's row, or 404 if that user is not in the project.
async function findMember(projectId: number, userId: string) {
  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId, projectId } },
    include: { user: true },
  });
  if (!member) {
    throw new HttpError(404, "Member not found");
  }
  return member;
}

// A project must always keep at least one owner.
async function checkNotLastOwner(projectId: number) {
  const owners = await prisma.projectMember.count({ where: { projectId, role: "owner" } });
  if (owners <= 1) {
    throw new HttpError(409, "A project must have at least one owner", "LAST_OWNER");
  }
}

// Shape sent to the frontend (the Member schema in openapi.yaml).
function toJson(member: { role: "owner" | "member"; user: { id: string; name: string; email: string } }) {
  return { userId: member.user.id, name: member.user.name, email: member.user.email, role: member.role };
}

// ---- Routes ----

// List the project's members.
membersRouter.get("/", async (req, res) => {
  const members = await prisma.projectMember.findMany({
    where: { projectId: req.membership!.projectId },
    include: { user: true },
    orderBy: { user: { name: "asc" } },
  });

  res.json(members.map(toJson));
});

// Add a member by email (owner only). The person must already have an account.
membersRouter.post("/", requireOwner, async (req, res) => {
  const { projectId } = req.membership!;
  const body = parseBody(memberInput, req.body);

  const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
  if (!user) {
    throw new HttpError(404, "No account with that email");
  }

  const existing = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: user.id, projectId } },
  });
  if (existing) {
    throw new HttpError(409, "Already a member");
  }

  const member = await prisma.projectMember.create({
    data: { projectId, userId: user.id, role: body.role },
    include: { user: true },
  });

  // realtime.publishChange({ projectId, resource: "members" });
  res.status(201).json(toJson(member));
});

// Change a member's role (owner only).
membersRouter.patch("/:userId", requireOwner, async (req, res) => {
  const { projectId } = req.membership!;
  const userId = req.params.userId as string;
  const body = parseBody(roleUpdate, req.body);

  const target = await findMember(projectId, userId);
  if (target.role === "owner" && body.role === "member") {
    await checkNotLastOwner(projectId);
  }

  const member = await prisma.projectMember.update({
    where: { userId_projectId: { userId, projectId } },
    data: { role: body.role },
    include: { user: true },
  });

  // realtime.publishChange({ projectId, resource: "members" });
  res.json(toJson(member));
});

// Remove a member (owner only), or leave the project (any member removing themselves).
membersRouter.delete("/:userId", async (req, res) => {
  const { projectId, role } = req.membership!;
  const userId = req.params.userId as string;

  const isSelf = userId === req.user!.id;
  if (!isSelf && role !== "owner") {
    throw new HttpError(403, "Only the project owner can remove other members");
  }

  const target = await findMember(projectId, userId);
  if (target.role === "owner") {
    await checkNotLastOwner(projectId);
  }

  // Also take the person off this project's tasks and meetings, all in one transaction.
  await prisma.$transaction([
    prisma.taskAssignee.deleteMany({ where: { userId, task: { projectId } } }),
    prisma.meetingAttendee.deleteMany({ where: { userId, meeting: { projectId } } }),
    prisma.projectMember.delete({ where: { userId_projectId: { userId, projectId } } }),
  ]);

  // No Socket.IO cleanup needed here: realtime checks membership again before sending each
  // event, so the removed person stops receiving this project's updates (docs/realtime.md).
  // realtime.publishChange({ projectId, resource: "members" });
  res.status(204).end();
});

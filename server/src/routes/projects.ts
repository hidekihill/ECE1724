// Projects: /api/projects (see the Projects section of openapi.yaml).
// requireAuth runs before this router (see app.ts), so req.user is always set.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import type { MemberRole, Project } from "../generated/prisma/client.js";
import { HttpError, parseBody } from "../middleware/errorHandler.js";
import { requireMember, requireOwner } from "../middleware/requireMember.js";
import { membersRouter } from "./members.js";
import { tasksRouter } from "./tasks.js";
import { meetingsRouter } from "./meetings.js";
import { boardRouter } from "./board.js";
import { deleteProjectFiles } from "../lib/attachmentFiles.js";
import { realtimeFor } from "../realtime/publisher.js";

export const projectsRouter = Router();

// Routers for the things inside a project. All of them require project membership:
// the members router gets requireMember here, once for all its routes; the tasks, meetings
// and board routers add requireMember to each of their own routes.
projectsRouter.use("/:projectId/members", requireMember, membersRouter);
projectsRouter.use("/:projectId/tasks", tasksRouter);
projectsRouter.use("/:projectId/meetings", meetingsRouter);
projectsRouter.use("/:projectId/board-items", boardRouter);

// ---- Request bodies ----

// Dates are plain "YYYY-MM-DD" strings, e.g. "2026-11-09".
const date = z.iso.date();

const projectInput = z.object({
  name: z.string().trim().min(1),
  description: z.string().optional(),
  startDate: date.optional(),
  endDate: date.optional(),
});

// Same fields, all optional; null clears a field.
const projectUpdate = z
  .object({
    name: z.string().trim().min(1),
    description: z.string().nullable(),
    startDate: date.nullable(),
    endDate: date.nullable(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Nothing to update");

// ---- Helpers ----

// "2026-11-09" -> Date, and back. Postgres stores these as date-only columns.
// null (clear the field) and undefined (leave it unchanged) pass through as they are.
function toDate(value: string | null | undefined): Date | null | undefined {
  return typeof value === "string" ? new Date(value) : value;
}
function fromDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function checkDateOrder(startDate: Date | null | undefined, endDate: Date | null | undefined) {
  if (startDate && endDate && endDate < startDate) {
    throw new HttpError(400, "endDate must be on or after startDate");
  }
}

// Shape sent to the frontend (the Project schema in openapi.yaml).
function toJson(project: Project, myRole: MemberRole) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    startDate: fromDate(project.startDate),
    endDate: fromDate(project.endDate),
    myRole,
  };
}

// ---- Routes ----

// List the projects I am a member of.
projectsRouter.get("/", async (req, res) => {
  const memberships = await prisma.projectMember.findMany({
    where: { userId: req.user!.id },
    include: { project: true },
    orderBy: { projectId: "asc" },
  });

  res.json(memberships.map((m) => toJson(m.project, m.role)));
});

// Create a project. The creator becomes its owner.
projectsRouter.post("/", async (req, res) => {
  const body = parseBody(projectInput, req.body);
  const startDate = toDate(body.startDate);
  const endDate = toDate(body.endDate);
  checkDateOrder(startDate, endDate);

  // The project and its owner row are created together, in one query.
  const project = await prisma.project.create({
    data: {
      name: body.name,
      description: body.description,
      startDate,
      endDate,
      members: { create: { userId: req.user!.id, role: "owner" } },
    },
  });

  res.status(201).json(toJson(project, "owner"));
});

// Get one project.
projectsRouter.get("/:projectId", requireMember, async (req, res) => {
  const { projectId, role } = req.membership!;
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });

  res.json(toJson(project, role));
});

// Edit a project (owner only).
projectsRouter.patch("/:projectId", requireMember, requireOwner, async (req, res) => {
  const { projectId, role } = req.membership!;
  const body = parseBody(projectUpdate, req.body);
  const startDate = toDate(body.startDate);
  const endDate = toDate(body.endDate);

  // If only one date is sent, compare it with the date already saved.
  const current = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
  checkDateOrder(
    startDate === undefined ? current.startDate : startDate,
    endDate === undefined ? current.endDate : endDate,
  );

  const project = await prisma.project.update({
    where: { id: projectId },
    data: { name: body.name, description: body.description, startDate, endDate },
  });

  // Tell open clients to reload the project (sent after the change is saved).
  await realtimeFor(req).publishChange({ projectId, resource: "project" });
  res.json(toJson(project, role));
});

// Delete a project and everything in it (owner only).
// The database deletes members, tasks, meetings, board items and attachment rows (onDelete: Cascade).
projectsRouter.delete("/:projectId", requireMember, requireOwner, async (req, res) => {
  const { projectId } = req.membership!;

  // The database does not delete files in Spaces, so remove them first. If this fails,
  // the project is kept, so no rows are left pointing at files that are gone.
  await deleteProjectFiles(projectId);

  await prisma.project.delete({ where: { id: projectId } });

  // Tell open clients the project is gone, and remove them from its live room.
  realtimeFor(req).projectDeleted(projectId);
  res.status(204).end();
});

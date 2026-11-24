import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, parseBody } from "../middleware/errorHandler.js";
import { requireMember } from "../middleware/requireMember.js";
import { realtimeFor } from "../realtime/publisher.js";

export const boardRouter = Router({ mergeParams: true });

const boardInput = z.object({
  section: z.enum(["objective", "decision", "checkpoint", "open_item"]),
  text: z.string().trim().min(1),
  meetingId: z.number().int().positive().nullable().optional(),
});
const boardUpdate = boardInput.partial().refine((body) => Object.keys(body).length > 0, "Nothing to update");

async function validateMeeting(projectId: number, meetingId: number | null | undefined) {
  if (meetingId == null) return;
  const meeting = await prisma.meeting.findFirst({ where: { id: meetingId, projectId } });
  if (!meeting) throw new HttpError(400, "meetingId must refer to a meeting in this project");
}

function boardJson(item: { id: number; projectId: number; meetingId: number | null; section: string; text: string; _count?: { tasks: number } }) {
  return { id: item.id, projectId: item.projectId, meetingId: item.meetingId, section: item.section, text: item.text, ...(item._count ? { taskCount: item._count.tasks } : {}) };
}

boardRouter.get("/", requireMember, async (req, res) => {
  const items = await prisma.boardItem.findMany({
    where: { projectId: req.membership!.projectId },
    include: { _count: { select: { tasks: true } } },
    orderBy: [{ section: "asc" }, { id: "asc" }],
  });
  res.json(items.map(boardJson));
});

boardRouter.post("/", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const body = parseBody(boardInput, req.body);
  await validateMeeting(projectId, body.meetingId);
  const item = await prisma.boardItem.create({
    data: { projectId, section: body.section, text: body.text, meetingId: body.meetingId },
    include: { _count: { select: { tasks: true } } },
  });
  await realtimeFor(req).publishChange({ projectId, resource: "board" });
  res.status(201).json(boardJson(item));
});

boardRouter.patch("/:boardItemId", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const boardItemId = Number(req.params.boardItemId);
  if (!Number.isInteger(boardItemId) || boardItemId < 1) throw new HttpError(400, "boardItemId must be a positive integer");
  const body = parseBody(boardUpdate, req.body);
  const current = await prisma.boardItem.findFirst({ where: { id: boardItemId, projectId } });
  if (!current) throw new HttpError(404, "Board item not found");
  await validateMeeting(projectId, body.meetingId);
  const item = await prisma.boardItem.update({
    where: { id: boardItemId },
    data: { section: body.section, text: body.text, meetingId: body.meetingId },
    include: { _count: { select: { tasks: true } } },
  });
  await realtimeFor(req).publishChange({ projectId, resource: "board" });
  res.json(boardJson(item));
});

boardRouter.delete("/:boardItemId", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const boardItemId = Number(req.params.boardItemId);
  if (!Number.isInteger(boardItemId) || boardItemId < 1) throw new HttpError(400, "boardItemId must be a positive integer");
  const result = await prisma.boardItem.deleteMany({ where: { id: boardItemId, projectId } });
  if (result.count === 0) throw new HttpError(404, "Board item not found");
  await realtimeFor(req).publishChange({ projectId, resource: "board" });
  res.status(204).end();
});

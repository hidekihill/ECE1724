import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, parseBody } from "../middleware/errorHandler.js";
import { requireMember } from "../middleware/requireMember.js";
import { deleteMeetingFiles } from "../lib/attachmentFiles.js";
import { realtimeFor } from "../realtime/publisher.js";

export const meetingsRouter = Router({ mergeParams: true });

const meetingInput = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().nullable().optional(),
  startTime: z.iso.datetime({ offset: true }),
  endTime: z.iso.datetime({ offset: true }),
  attendeeIds: z.array(z.string().min(1)).optional(),
  boardItemIds: z.array(z.number().int().positive()).optional(),
});
const meetingUpdate = meetingInput.partial().refine((body) => Object.keys(body).length > 0, "Nothing to update");
const includeMeeting = {
  attendees: { select: { userId: true } },
  decisions: { select: { id: true } },
} as const;

async function validateBoardItems(projectId: number, boardItemIds: number[] | undefined) {
  if (boardItemIds === undefined) return;
  const uniqueIds = new Set(boardItemIds);
  if (uniqueIds.size !== boardItemIds.length) throw new HttpError(400, "boardItemIds must not contain duplicates");
  const count = await prisma.boardItem.count({ where: { id: { in: boardItemIds }, projectId } });
  if (count !== uniqueIds.size) throw new HttpError(400, "Every board item must belong to this project");
}

async function validateAttendees(projectId: number, attendeeIds: string[] | undefined) {
  if (!attendeeIds) return;
  const uniqueIds = new Set(attendeeIds);
  if (uniqueIds.size !== attendeeIds.length) throw new HttpError(400, "attendeeIds must not contain duplicates");
  const members = await prisma.projectMember.count({ where: { projectId, userId: { in: attendeeIds } } });
  if (members !== uniqueIds.size) throw new HttpError(400, "Every attendee must be a project member");
}

function checkTimeOrder(startTime?: string, endTime?: string) {
  if (startTime && endTime && new Date(endTime) <= new Date(startTime)) {
    throw new HttpError(400, "endTime must be after startTime");
  }
}

function toJson(meeting: { attendees: { userId: string }[]; decisions: { id: number }[] } & Record<string, unknown>) {
  return {
    ...meeting,
    attendeeIds: meeting.attendees.map(({ userId }) => userId),
    boardItemIds: meeting.decisions.map(({ id }) => id),
    attendees: undefined,
    decisions: undefined,
  };
}

meetingsRouter.get("/", requireMember, async (req, res) => {
  const meetings = await prisma.meeting.findMany({
    where: { projectId: req.membership!.projectId },
    include: includeMeeting,
    orderBy: [{ startTime: "asc" }, { id: "asc" }],
  });
  res.json(meetings.map(toJson));
});

meetingsRouter.post("/", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const body = parseBody(meetingInput, req.body);
  checkTimeOrder(body.startTime, body.endTime);
  await validateAttendees(projectId, body.attendeeIds);
  await validateBoardItems(projectId, body.boardItemIds);
  const meeting = await prisma.$transaction(async (tx) => {
    const created = await tx.meeting.create({
      data: {
        projectId,
        title: body.title,
        description: body.description,
        startTime: new Date(body.startTime),
        endTime: new Date(body.endTime),
        ...(body.attendeeIds !== undefined
          ? { attendees: { create: body.attendeeIds.map((userId) => ({ userId })) } }
          : {}),
      },
    });
    if (body.boardItemIds?.length) {
      await tx.boardItem.updateMany({
        where: { id: { in: body.boardItemIds }, projectId },
        data: { meetingId: created.id },
      });
    }
    return tx.meeting.findUniqueOrThrow({ where: { id: created.id }, include: includeMeeting });
  });
  await realtimeFor(req).publishChange({ projectId, resource: "meetings" });
  if (body.boardItemIds?.length) await realtimeFor(req).publishChange({ projectId, resource: "board" });
  res.status(201).json(toJson(meeting));
});

meetingsRouter.patch("/:meetingId", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const meetingId = Number(req.params.meetingId);
  if (!Number.isInteger(meetingId) || meetingId < 1) throw new HttpError(400, "meetingId must be a positive integer");
  const body = parseBody(meetingUpdate, req.body);
  const current = await prisma.meeting.findFirst({
    where: { id: meetingId, projectId },
    include: { decisions: { select: { id: true } } },
  });
  if (!current) throw new HttpError(404, "Meeting not found");
  checkTimeOrder(body.startTime ?? current.startTime.toISOString(), body.endTime ?? current.endTime.toISOString());
  const boardItemsChanged = body.boardItemIds !== undefined &&
    (body.boardItemIds.length !== current.decisions.length ||
      body.boardItemIds.some((id) => !current.decisions.some((item) => item.id === id)));
  await validateAttendees(projectId, body.attendeeIds);
  await validateBoardItems(projectId, body.boardItemIds);
  const meeting = await prisma.$transaction(async (tx) => {
    await tx.meeting.update({
      where: { id: meetingId },
      data: {
        title: body.title,
        description: body.description,
        startTime: body.startTime === undefined ? undefined : new Date(body.startTime),
        endTime: body.endTime === undefined ? undefined : new Date(body.endTime),
        ...(body.attendeeIds !== undefined
          ? { attendees: { deleteMany: {}, create: body.attendeeIds.map((userId) => ({ userId })) } }
          : {}),
      },
    });
    if (body.boardItemIds !== undefined) {
      await tx.boardItem.updateMany({
        where: { projectId, meetingId, id: { notIn: body.boardItemIds } },
        data: { meetingId: null },
      });
      if (body.boardItemIds.length) {
        await tx.boardItem.updateMany({
          where: { id: { in: body.boardItemIds }, projectId },
          data: { meetingId },
        });
      }
    }
    return tx.meeting.findUniqueOrThrow({ where: { id: meetingId }, include: includeMeeting });
  });
  await realtimeFor(req).publishChange({ projectId, resource: "meetings" });
  if (boardItemsChanged) await realtimeFor(req).publishChange({ projectId, resource: "board" });
  res.json(toJson(meeting));
});

meetingsRouter.delete("/:meetingId", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const meetingId = Number(req.params.meetingId);
  if (!Number.isInteger(meetingId) || meetingId < 1) throw new HttpError(400, "meetingId must be a positive integer");
  const meeting = await prisma.meeting.findFirst({ where: { id: meetingId, projectId } });
  if (!meeting) throw new HttpError(404, "Meeting not found");
  // The database deletes the attachment rows, but not the files in Spaces, so remove them first.
  await deleteMeetingFiles(projectId, meetingId);
  await prisma.meeting.delete({ where: { id: meetingId } });
  await realtimeFor(req).publishChange({ projectId, resource: "meetings" });
  await realtimeFor(req).publishChange({ projectId, resource: "board" });
  res.status(204).end();
});

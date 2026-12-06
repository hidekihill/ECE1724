// Attachments: files on a task or a meeting (see the Attachments section of openapi.yaml).
//
// Uploading takes three steps, so the file itself never passes through this server:
//   1. POST /api/attachments/upload-url  -> we check access and the file, and return a signed link
//   2. the browser PUTs the file straight to Spaces using that link
//   3. POST /api/attachments             -> we check the file really arrived, then save the row
//
// requireAuth runs before these routers (see app.ts), so req.user is always set.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import type { Attachment, MemberRole } from "../generated/prisma/client.js";
import {
  ALLOWED_FILE_TYPES,
  MAX_FILE_SIZE,
  buildStorageKey,
  parentPrefix,
  type ParentKind,
} from "../lib/attachmentFiles.js";
import { spaces } from "../lib/spaces.js";
import { HttpError, parseBody } from "../middleware/errorHandler.js";
import { realtimeFor } from "../realtime/publisher.js";

// /api/attachments
export const attachmentsRouter = Router();
// /api/tasks/:taskId/attachments and /api/meetings/:meetingId/attachments.
// mergeParams lets them read :taskId / :meetingId from the parent path.
export const taskAttachmentsRouter = Router({ mergeParams: true });
export const meetingAttachmentsRouter = Router({ mergeParams: true });

// ---- Request bodies ----

const id = z.int().positive();

const fileDetails = {
  taskId: id.optional(),
  meetingId: id.optional(),
  fileName: z.string().trim().min(1).max(255),
  fileType: z.enum(ALLOWED_FILE_TYPES, "File type not allowed"),
  fileSize: z.int().min(1).max(MAX_FILE_SIZE, "File is larger than 10 MB"),
};

// An attachment belongs to a task or a meeting, never both and never neither.
const oneParent = (body: { taskId?: number; meetingId?: number }) =>
  (body.taskId === undefined) !== (body.meetingId === undefined);
const oneParentMessage = "Send exactly one of taskId or meetingId";

const uploadRequest = z.object(fileDetails).refine(oneParent, oneParentMessage);

const confirmRequest = z
  .object({ ...fileDetails, storageKey: z.string().min(1) })
  .refine(oneParent, oneParentMessage);

// ---- Helpers ----

type Parent = { kind: ParentKind; id: number; projectId: number; role: MemberRole };

// A path id such as :taskId. A non-numeric id returns 400.
function parseId(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new HttpError(400, `${name} must be a positive integer`);
  }
  return parsed;
}

// The user's role in a project, or 404 when they are not a member.
// Same rule as requireMember: outsiders can't tell whether something exists.
async function findRole(userId: string, projectId: number, notFoundMessage: string): Promise<MemberRole> {
  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId, projectId } },
  });
  if (!member) {
    throw new HttpError(404, notFoundMessage);
  }
  return member.role;
}

// The task or meeting an attachment hangs off, after checking the user is in its project.
async function findParent(userId: string, ids: { taskId?: number; meetingId?: number }): Promise<Parent> {
  if (ids.taskId !== undefined) {
    const task = await prisma.task.findUnique({ where: { id: ids.taskId }, select: { projectId: true } });
    if (!task) {
      throw new HttpError(404, "Task not found");
    }
    const role = await findRole(userId, task.projectId, "Task not found");
    return { kind: "tasks", id: ids.taskId, projectId: task.projectId, role };
  }

  const meetingId = ids.meetingId!;
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId }, select: { projectId: true } });
  if (!meeting) {
    throw new HttpError(404, "Meeting not found");
  }
  const role = await findRole(userId, meeting.projectId, "Meeting not found");
  return { kind: "meetings", id: meetingId, projectId: meeting.projectId, role };
}

// A saved attachment, after checking the user is in its project.
async function findAttachment(userId: string, attachmentId: number) {
  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: { task: { select: { projectId: true } }, meeting: { select: { projectId: true } } },
  });
  // The database guarantees every attachment has exactly one of task or meeting.
  const projectId = attachment?.task?.projectId ?? attachment?.meeting?.projectId;
  if (!attachment || projectId === undefined) {
    throw new HttpError(404, "Attachment not found");
  }
  const role = await findRole(userId, projectId, "Attachment not found");
  return { attachment, projectId, role };
}

// Shape sent to the frontend (the Attachment schema in openapi.yaml). The storage key stays private.
function toJson(attachment: Attachment) {
  return {
    id: attachment.id,
    taskId: attachment.taskId,
    meetingId: attachment.meetingId,
    uploadedById: attachment.uploadedById,
    fileName: attachment.fileName,
    fileType: attachment.fileType,
    fileSize: attachment.fileSize,
    uploadedAt: attachment.uploadedAt,
  };
}

// ---- Routes ----

// Step 1: get a temporary upload link.
attachmentsRouter.post("/upload-url", async (req, res) => {
  const body = parseBody(uploadRequest, req.body);
  const parent = await findParent(req.user!.id, body);

  const storageKey = buildStorageKey(parent.projectId, parent.kind, parent.id, body.fileName);
  const link = await spaces.createUploadUrl(storageKey, body.fileType, body.fileSize);

  res.json({ uploadUrl: link.url, storageKey, expiresAt: link.expiresAt });
});

// Step 3: confirm the upload and save the attachment.
attachmentsRouter.post("/", async (req, res) => {
  const body = parseBody(confirmRequest, req.body);
  const parent = await findParent(req.user!.id, body);
  const { projectId } = parent;

  // The key must be one we issued for this exact task or meeting.
  if (!body.storageKey.startsWith(parentPrefix(parent.projectId, parent.kind, parent.id))) {
    throw new HttpError(400, "storageKey does not belong to this task or meeting");
  }

  const saved = await prisma.attachment.findUnique({ where: { storageKey: body.storageKey } });
  if (saved) {
    throw new HttpError(409, "Attachment already saved");
  }

  // Check what actually landed in Spaces, rather than trusting what the browser says.
  const file = await spaces.getFileInfo(body.storageKey);
  if (!file) {
    throw new HttpError(400, "File not found in storage. Upload it first.");
  }
  if (file.size !== body.fileSize || file.size > MAX_FILE_SIZE || file.type !== body.fileType) {
    await spaces.deleteFile(body.storageKey);
    throw new HttpError(400, "Uploaded file does not match the requested size or type");
  }

  const attachment = await prisma.attachment.create({
    data: {
      taskId: body.taskId,
      meetingId: body.meetingId,
      uploadedById: req.user!.id,
      fileName: body.fileName,
      fileType: body.fileType,
      fileSize: body.fileSize,
      storageKey: body.storageKey,
    },
  });

  // Later: publish project:changed with resource "attachments" to this project's Socket.IO room.
  await realtimeFor(req).publishChange({ projectId, resource: "attachments" });
  res.status(201).json(toJson(attachment));
});

// List a task's attachments, newest first.
taskAttachmentsRouter.get("/", async (req, res) => {
  const taskId = parseId((req.params as { taskId?: string }).taskId, "taskId");
  await findParent(req.user!.id, { taskId });

  const attachments = await prisma.attachment.findMany({
    where: { taskId },
    orderBy: [{ uploadedAt: "desc" }, { id: "desc" }],
  });

  res.json(attachments.map(toJson));
});

// List a meeting's attachments, newest first.
meetingAttachmentsRouter.get("/", async (req, res) => {
  const meetingId = parseId((req.params as { meetingId?: string }).meetingId, "meetingId");
  await findParent(req.user!.id, { meetingId });

  const attachments = await prisma.attachment.findMany({
    where: { meetingId },
    orderBy: [{ uploadedAt: "desc" }, { id: "desc" }],
  });

  res.json(attachments.map(toJson));
});

// Get a temporary download link. Membership is checked again on every request,
// so a removed member cannot get new links.
attachmentsRouter.get("/:attachmentId/download-url", async (req, res) => {
  const attachmentId = parseId(req.params.attachmentId, "attachmentId");
  const { attachment } = await findAttachment(req.user!.id, attachmentId);

  const link = await spaces.createDownloadUrl(attachment.storageKey, attachment.fileName);

  res.json({ downloadUrl: link.url, expiresAt: link.expiresAt });
});

// Delete an attachment (the uploader or the project owner).
attachmentsRouter.delete("/:attachmentId", async (req, res) => {
  const attachmentId = parseId(req.params.attachmentId, "attachmentId");
  const { attachment, projectId, role } = await findAttachment(req.user!.id, attachmentId);

  if (attachment.uploadedById !== req.user!.id && role !== "owner") {
    throw new HttpError(403, "Only the uploader or the project owner can delete this file");
  }

  // File first, then the row: if Spaces fails we keep the row and the delete can be retried.
  await spaces.deleteFile(attachment.storageKey);
  await prisma.attachment.delete({ where: { id: attachment.id } });

  // Later: publish project:changed with resource "attachments" to this project's Socket.IO room.
  await realtimeFor(req).publishChange({ projectId, resource: "attachments" });
  res.status(204).end();
});

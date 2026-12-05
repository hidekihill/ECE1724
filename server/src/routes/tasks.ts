import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, parseBody } from "../middleware/errorHandler.js";
import { requireMember } from "../middleware/requireMember.js";
import { deleteTaskFiles } from "../lib/attachmentFiles.js";
import { realtimeFor } from "../realtime/publisher.js";

export const tasksRouter = Router({ mergeParams: true });

const taskInput = z.object({
  title: z.string().trim().min(1),
  deadline: z.iso.datetime({ offset: true }),
  status: z.enum(["todo", "in_progress", "done"]).optional(),
  checkpointId: z.number().int().positive().nullable().optional(),
  assigneeIds: z.array(z.string().min(1)).optional(),
});

const taskUpdate = taskInput.partial().refine((body) => Object.keys(body).length > 0, "Nothing to update");

async function validateRelations(projectId: number, checkpointId: number | null | undefined, assigneeIds: string[] | undefined) {
  if (checkpointId != null) {
    const checkpoint = await prisma.boardItem.findFirst({ where: { id: checkpointId, projectId, section: "checkpoint" } });
    if (!checkpoint) throw new HttpError(400, "checkpointId must refer to a checkpoint in this project");
  }
  if (assigneeIds) {
    const uniqueIds = new Set(assigneeIds);
    if (uniqueIds.size !== assigneeIds.length) throw new HttpError(400, "assigneeIds must not contain duplicates");
    const members = await prisma.projectMember.count({ where: { projectId, userId: { in: assigneeIds } } });
    if (members !== uniqueIds.size) throw new HttpError(400, "Every assignee must be a project member");
  }
}

const includeTask = { assignees: { select: { userId: true } }, checkpoint: true } as const;

type TaskWithRelations = Awaited<ReturnType<typeof prisma.task.findFirst<{ include: typeof includeTask }>>>;
function taskJson(task: NonNullable<TaskWithRelations>) {
  const { assignees, ...fields } = task;
  return { ...fields, assigneeIds: assignees.map(({ userId }) => userId) };
}

tasksRouter.get("/", requireMember, async (req, res) => {
  const tasks = await prisma.task.findMany({
    where: { projectId: req.membership!.projectId },
    include: includeTask,
    orderBy: [{ deadline: "asc" }, { id: "asc" }],
  });
  res.json(tasks.map((task) => ({ ...task, assigneeIds: task.assignees.map(({ userId }) => userId), assignees: undefined })));
});

tasksRouter.post("/", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const body = parseBody(taskInput, req.body);
  await validateRelations(projectId, body.checkpointId, body.assigneeIds);
  const task = await prisma.task.create({
    data: {
      projectId,
      title: body.title,
      deadline: new Date(body.deadline),
      status: body.status,
      checkpointId: body.checkpointId,
      ...(body.assigneeIds !== undefined
        ? { assignees: { create: body.assigneeIds.map((userId) => ({ userId })) } }
        : {}),
    },
    include: includeTask,
  });
  await realtimeFor(req).publishChange({ projectId, resource: "tasks" });
  res.status(201).json(taskJson(task));
});

tasksRouter.patch("/:taskId", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const taskId = Number(req.params.taskId);
  if (!Number.isInteger(taskId) || taskId < 1) throw new HttpError(400, "taskId must be a positive integer");
  const body = parseBody(taskUpdate, req.body);
  const current = await prisma.task.findFirst({ where: { id: taskId, projectId } });
  if (!current) throw new HttpError(404, "Task not found");
  await validateRelations(projectId, body.checkpointId, body.assigneeIds);
  const task = await prisma.task.update({
    where: { id: taskId },
    data: {
      title: body.title,
      deadline: body.deadline === undefined ? undefined : new Date(body.deadline),
      status: body.status,
      checkpointId: body.checkpointId,
      ...(body.assigneeIds !== undefined
        ? { assignees: { deleteMany: {}, create: body.assigneeIds.map((userId) => ({ userId })) } }
        : {}),
    },
    include: includeTask,
  });
  await realtimeFor(req).publishChange({ projectId, resource: "tasks" });
  res.json(taskJson(task));
});

tasksRouter.delete("/:taskId", requireMember, async (req, res) => {
  const { projectId } = req.membership!;
  const taskId = Number(req.params.taskId);
  if (!Number.isInteger(taskId) || taskId < 1) throw new HttpError(400, "taskId must be a positive integer");
  const task = await prisma.task.findFirst({ where: { id: taskId, projectId } });
  if (!task) throw new HttpError(404, "Task not found");
  // The database deletes the attachment rows, but not the files in Spaces, so remove them first.
  await deleteTaskFiles(projectId, taskId);
  await prisma.task.delete({ where: { id: taskId } });
  await realtimeFor(req).publishChange({ projectId, resource: "tasks" });
  res.status(204).end();
});

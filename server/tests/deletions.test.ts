// Integration tests for deleting tasks and meetings: their files in Spaces are removed first,
// then the database rows. A real Express app and the real database, with a fake login,
// a fake Spaces and a fake realtime publisher.
// Needs the database running (npm run db:up) and migrated (npm run db:migrate -w server).
import "./env.js";

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import express from "express";
import { prisma } from "../src/db.js";
import { spaces } from "../src/lib/spaces.js";
import { errorHandler, HttpError, notFound } from "../src/middleware/errorHandler.js";
import { projectsRouter } from "../src/routes/projects.js";

const run = randomUUID().slice(0, 8);
const member = `member-${run}`;
const outsider = `outsider-${run}`;

let server: Server;
let baseUrl: string;
let projectId: number;

// Prefixes the routes asked the fake Spaces to delete.
let deletedPrefixes: string[] = [];

async function api(method: string, path: string, user?: string) {
  const response = await fetch(baseUrl + path, { method, headers: user ? { "x-test-user": user } : {} });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : undefined };
}

const newTask = () => prisma.task.create({ data: { projectId, title: "Report", deadline: new Date() } });
const newMeeting = () =>
  prisma.meeting.create({
    data: { projectId, title: "Sync", startTime: new Date(), endTime: new Date(Date.now() + 3600_000) },
  });

before(async () => {
  for (const id of [member, outsider]) {
    await prisma.user.create({ data: { id, name: id, email: `${id}@example.com` } });
  }
  const project = await prisma.project.create({
    data: { name: `Deletions test ${run}`, members: { create: { userId: member, role: "owner" } } },
  });
  projectId = project.id;

  const app = express();
  app.locals.realtime = { publishChange: async () => {} };
  app.use(express.json());
  app.use(async (req, _res, next) => {
    const userId = req.header("x-test-user");
    if (!userId) {
      throw new HttpError(401, "Not logged in");
    }
    req.user = (await prisma.user.findUniqueOrThrow({ where: { id: userId } })) as typeof req.user;
    next();
  });
  app.use("/api/projects", projectsRouter);
  app.use(notFound);
  app.use(errorHandler);

  server = app.listen(0);
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

beforeEach(() => {
  deletedPrefixes = [];
  mock.method(spaces, "deleteFilesWithPrefix", async (prefix: string) => {
    deletedPrefixes.push(prefix);
    return 0;
  });
});

afterEach(() => {
  mock.restoreAll();
});

after(async () => {
  await prisma.project.deleteMany({ where: { name: { endsWith: run } } });
  await prisma.user.deleteMany({ where: { id: { in: [member, outsider] } } });
  await prisma.$disconnect();
  server.close();
});

test("deleting a task removes only that task's files, then the task", async () => {
  const task = await newTask();

  assert.equal((await api("DELETE", `/api/projects/${projectId}/tasks/${task.id}`, member)).status, 204);
  assert.deepEqual(deletedPrefixes, [`projects/${projectId}/tasks/${task.id}/`]);
  assert.equal(await prisma.task.count({ where: { id: task.id } }), 0);
});

test("deleting a meeting removes only that meeting's files, then the meeting", async () => {
  const meeting = await newMeeting();

  assert.equal((await api("DELETE", `/api/projects/${projectId}/meetings/${meeting.id}`, member)).status, 204);
  assert.deepEqual(deletedPrefixes, [`projects/${projectId}/meetings/${meeting.id}/`]);
  assert.equal(await prisma.meeting.count({ where: { id: meeting.id } }), 0);
});

test("a missing task or meeting returns 404 without touching Spaces", async () => {
  assert.equal((await api("DELETE", `/api/projects/${projectId}/tasks/999999999`, member)).status, 404);
  assert.equal((await api("DELETE", `/api/projects/${projectId}/meetings/999999999`, member)).status, 404);
  assert.equal((await api("DELETE", `/api/projects/${projectId}/tasks/abc`, member)).status, 400);
  assert.deepEqual(deletedPrefixes, []);
});

test("outsiders cannot delete anything in the project", async () => {
  const task = await newTask();

  assert.equal((await api("DELETE", `/api/projects/${projectId}/tasks/${task.id}`, outsider)).status, 404);
  assert.deepEqual(deletedPrefixes, []);
  assert.equal(await prisma.task.count({ where: { id: task.id } }), 1);
});

test("if Spaces fails, the task is kept so no rows point at missing files", async () => {
  const task = await newTask();
  mock.method(spaces, "deleteFilesWithPrefix", async () => {
    throw new Error("Spaces is down");
  });
  mock.method(console, "error", () => {});

  assert.equal((await api("DELETE", `/api/projects/${projectId}/tasks/${task.id}`, member)).status, 500);
  assert.equal(await prisma.task.count({ where: { id: task.id } }), 1);
});

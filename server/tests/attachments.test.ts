// Integration tests for the attachment routes: a real Express app and the real database,
// with a fake login and a fake Spaces so no files are ever uploaded.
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
import {
  attachmentsRouter,
  meetingAttachmentsRouter,
  taskAttachmentsRouter,
} from "../src/routes/attachments.js";

const PDF = "application/pdf";

// A unique tag per run, so leftovers from a failed run never clash with this one.
const run = randomUUID().slice(0, 8);
const owner = `owner-${run}`;
const member = `member-${run}`;
const outsider = `outsider-${run}`;

let server: Server;
let baseUrl: string;
let projectId: number;
let taskId: number;
let meetingId: number;
let otherProjectId: number;
let otherTaskId: number;

// What the fake Spaces "contains": storage key -> the file's size and type.
const stored = new Map<string, { size: number; type: string }>();

// Call the API as one of the test users (or as nobody).
async function api(method: string, path: string, user?: string, body?: unknown) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: { ...(user ? { "x-test-user": user } : {}), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : undefined };
}

// Steps 1 to 3 of an upload, with step 2 (the browser's PUT to Spaces) done by hand.
async function upload(user: string, target: { taskId?: number; meetingId?: number }, fileName = "notes.pdf") {
  const details = { ...target, fileName, fileType: PDF, fileSize: 1000 };
  const link = await api("POST", "/api/attachments/upload-url", user, details);
  stored.set(link.body.storageKey, { size: 1000, type: PDF });
  const saved = await api("POST", "/api/attachments", user, { ...details, storageKey: link.body.storageKey });
  return { link, saved };
}

before(async () => {
  for (const id of [owner, member, outsider]) {
    await prisma.user.create({ data: { id, name: id, email: `${id}@example.com` } });
  }

  const project = await prisma.project.create({
    data: {
      name: `Attachments test ${run}`,
      members: { create: [{ userId: owner, role: "owner" }, { userId: member }] },
    },
  });
  projectId = project.id;
  taskId = (await prisma.task.create({ data: { projectId, title: "Write report", deadline: new Date() } })).id;
  meetingId = (
    await prisma.meeting.create({
      data: { projectId, title: "Kickoff", startTime: new Date(), endTime: new Date(Date.now() + 3600_000) },
    })
  ).id;

  // A second project that only the outsider belongs to.
  const other = await prisma.project.create({
    data: { name: `Other project ${run}`, members: { create: [{ userId: outsider, role: "owner" }] } },
  });
  otherProjectId = other.id;
  otherTaskId = (
    await prisma.task.create({ data: { projectId: otherProjectId, title: "Other task", deadline: new Date() } })
  ).id;

  // The real app with a stand-in for requireAuth: the test says who is logged in.
  const app = express();
  // The routes send live-update signals; a no-op publisher stands in for Socket.IO.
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
  app.use("/api/attachments", attachmentsRouter);
  app.use("/api/tasks/:taskId/attachments", taskAttachmentsRouter);
  app.use("/api/meetings/:meetingId/attachments", meetingAttachmentsRouter);
  app.use(notFound);
  app.use(errorHandler);

  server = app.listen(0);
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

beforeEach(() => {
  stored.clear();
  mock.method(spaces, "createUploadUrl", async (key: string) => ({
    url: `https://spaces.test/upload/${key}`,
    expiresAt: new Date(Date.now() + 300_000),
  }));
  mock.method(spaces, "createDownloadUrl", async (key: string) => ({
    url: `https://spaces.test/download/${key}`,
    expiresAt: new Date(Date.now() + 300_000),
  }));
  mock.method(spaces, "getFileInfo", async (key: string) => stored.get(key) ?? null);
  mock.method(spaces, "deleteFile", async (key: string) => {
    stored.delete(key);
  });
});

afterEach(async () => {
  mock.restoreAll();
  await prisma.attachment.deleteMany({ where: { uploadedById: { in: [owner, member, outsider] } } });
});

after(async () => {
  server.close();
  // Deleting the projects also deletes their members, tasks and meetings.
  await prisma.project.deleteMany({ where: { id: { in: [projectId, otherProjectId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [owner, member, outsider] } } });
  await prisma.$disconnect();
});

// ---- Step 1: upload link ----

test("a member gets an upload link for a task", async () => {
  const { status, body } = await api("POST", "/api/attachments/upload-url", member, {
    taskId,
    fileName: "notes.pdf",
    fileType: PDF,
    fileSize: 1000,
  });

  assert.equal(status, 200);
  assert.ok(body.storageKey.startsWith(`projects/${projectId}/tasks/${taskId}/`));
  assert.ok(body.storageKey.endsWith("-notes.pdf"));
  assert.equal(body.uploadUrl, `https://spaces.test/upload/${body.storageKey}`);
  assert.ok(Date.parse(body.expiresAt) > Date.now());
});

test("a member gets an upload link for a meeting", async () => {
  const { status, body } = await api("POST", "/api/attachments/upload-url", member, {
    meetingId,
    fileName: "agenda.pdf",
    fileType: PDF,
    fileSize: 1000,
  });

  assert.equal(status, 200);
  assert.ok(body.storageKey.startsWith(`projects/${projectId}/meetings/${meetingId}/`));
});

test("no upload link without logging in", async () => {
  const { status, body } = await api("POST", "/api/attachments/upload-url", undefined, {
    taskId,
    fileName: "notes.pdf",
    fileType: PDF,
    fileSize: 1000,
  });

  assert.equal(status, 401);
  assert.deepEqual(body, { message: "Not logged in", code: "UNAUTHORIZED" });
});

test("someone outside the project gets 404, the same as a task that does not exist", async () => {
  const file = { fileName: "notes.pdf", fileType: PDF, fileSize: 1000 };

  const outside = await api("POST", "/api/attachments/upload-url", outsider, { taskId, ...file });
  const missing = await api("POST", "/api/attachments/upload-url", member, { taskId: 999_999_999, ...file });

  assert.equal(outside.status, 404);
  assert.deepEqual(outside.body, { message: "Task not found", code: "NOT_FOUND" });
  assert.deepEqual(missing.body, outside.body);
});

test("the upload link request is checked", async () => {
  const file = { fileName: "notes.pdf", fileType: PDF, fileSize: 1000 };
  const bad: [string, object][] = [
    ["both a task and a meeting", { ...file, taskId, meetingId }],
    ["neither a task nor a meeting", file],
    ["a file type that is not allowed", { ...file, taskId, fileType: "application/x-msdownload" }],
    ["a file over 10 MB", { ...file, taskId, fileSize: 10 * 1024 * 1024 + 1 }],
    ["an empty file", { ...file, taskId, fileSize: 0 }],
    ["no file name", { ...file, taskId, fileName: "  " }],
  ];

  for (const [what, body] of bad) {
    const response = await api("POST", "/api/attachments/upload-url", member, body);
    assert.equal(response.status, 400, what);
    assert.equal(response.body.code, "BAD_REQUEST", what);
  }
});

// ---- Step 3: confirm ----

test("confirming an uploaded file saves the attachment", async () => {
  const { link, saved } = await upload(member, { taskId });

  assert.equal(saved.status, 201);
  assert.equal(saved.body.taskId, taskId);
  assert.equal(saved.body.meetingId, null);
  assert.equal(saved.body.uploadedById, member);
  assert.equal(saved.body.fileName, "notes.pdf");
  assert.equal(saved.body.fileSize, 1000);
  // The storage key is private: it is never sent back with an attachment.
  assert.equal("storageKey" in saved.body, false);

  const row = await prisma.attachment.findUnique({ where: { id: saved.body.id } });
  assert.equal(row?.storageKey, link.body.storageKey);
});

test("confirming fails when the file never reached Spaces", async () => {
  const details = { taskId, fileName: "notes.pdf", fileType: PDF, fileSize: 1000 };
  const link = await api("POST", "/api/attachments/upload-url", member, details);

  const saved = await api("POST", "/api/attachments", member, { ...details, storageKey: link.body.storageKey });

  assert.equal(saved.status, 400);
  assert.equal(await prisma.attachment.count({ where: { taskId } }), 0);
});

test("a file that does not match what was requested is rejected and removed", async () => {
  const details = { taskId, fileName: "notes.pdf", fileType: PDF, fileSize: 1000 };
  const link = await api("POST", "/api/attachments/upload-url", member, details);
  stored.set(link.body.storageKey, { size: 5000, type: PDF });

  const saved = await api("POST", "/api/attachments", member, { ...details, storageKey: link.body.storageKey });

  assert.equal(saved.status, 400);
  assert.equal(stored.has(link.body.storageKey), false);
  assert.equal(await prisma.attachment.count({ where: { taskId } }), 0);
});

test("a storage key from another task cannot be confirmed", async () => {
  const details = { fileName: "notes.pdf", fileType: PDF, fileSize: 1000 };
  const link = await api("POST", "/api/attachments/upload-url", member, { ...details, taskId });
  stored.set(link.body.storageKey, { size: 1000, type: PDF });

  const saved = await api("POST", "/api/attachments", member, {
    ...details,
    meetingId,
    storageKey: link.body.storageKey,
  });

  assert.equal(saved.status, 400);
});

test("the same file cannot be confirmed twice", async () => {
  const { link } = await upload(member, { taskId });

  const again = await api("POST", "/api/attachments", member, {
    taskId,
    fileName: "notes.pdf",
    fileType: PDF,
    fileSize: 1000,
    storageKey: link.body.storageKey,
  });

  assert.equal(again.status, 409);
  assert.equal(again.body.code, "CONFLICT");
});

// ---- Lists ----

test("attachments are listed per task and per meeting, newest first", async () => {
  const first = await upload(member, { taskId }, "first.pdf");
  const second = await upload(owner, { taskId }, "second.pdf");
  await upload(member, { meetingId }, "agenda.pdf");

  const forTask = await api("GET", `/api/tasks/${taskId}/attachments`, member);
  const forMeeting = await api("GET", `/api/meetings/${meetingId}/attachments`, owner);

  assert.equal(forTask.status, 200);
  assert.deepEqual(
    forTask.body.map((a: { id: number }) => a.id),
    [second.saved.body.id, first.saved.body.id],
  );
  assert.deepEqual(
    forMeeting.body.map((a: { fileName: string }) => a.fileName),
    ["agenda.pdf"],
  );
});

test("lists are hidden from people outside the project", async () => {
  await upload(member, { taskId });

  assert.equal((await api("GET", `/api/tasks/${taskId}/attachments`, outsider)).status, 404);
  assert.equal((await api("GET", `/api/meetings/${meetingId}/attachments`, outsider)).status, 404);
});

test("an id that is not a number returns 400", async () => {
  assert.equal((await api("GET", "/api/tasks/abc/attachments", member)).status, 400);
  assert.equal((await api("GET", "/api/attachments/abc/download-url", member)).status, 400);
  assert.equal((await api("DELETE", "/api/attachments/abc", member)).status, 400);
});

// ---- Download ----

test("a member gets a download link", async () => {
  const { link, saved } = await upload(member, { taskId });

  const download = await api("GET", `/api/attachments/${saved.body.id}/download-url`, owner);

  assert.equal(download.status, 200);
  assert.equal(download.body.downloadUrl, `https://spaces.test/download/${link.body.storageKey}`);
  assert.ok(Date.parse(download.body.expiresAt) > Date.now());
});

test("a member who is removed from the project can no longer get download links", async () => {
  const { saved } = await upload(member, { taskId });
  const membership = { userId_projectId: { userId: member, projectId } };

  await prisma.projectMember.delete({ where: membership });
  try {
    const download = await api("GET", `/api/attachments/${saved.body.id}/download-url`, member);
    const list = await api("GET", `/api/tasks/${taskId}/attachments`, member);

    assert.equal(download.status, 404);
    assert.equal(list.status, 404);
  } finally {
    await prisma.projectMember.create({ data: { userId: member, projectId } });
  }
});

test("someone outside the project cannot get a download link", async () => {
  const { saved } = await upload(member, { taskId });

  const download = await api("GET", `/api/attachments/${saved.body.id}/download-url`, outsider);

  assert.equal(download.status, 404);
  assert.deepEqual(download.body, { message: "Attachment not found", code: "NOT_FOUND" });
});

// ---- Delete ----

test("the uploader can delete their file, from Spaces and from the database", async () => {
  const { link, saved } = await upload(member, { taskId });

  const removed = await api("DELETE", `/api/attachments/${saved.body.id}`, member);

  assert.equal(removed.status, 204);
  assert.equal(stored.has(link.body.storageKey), false);
  assert.equal(await prisma.attachment.findUnique({ where: { id: saved.body.id } }), null);
});

test("the project owner can delete anyone's file", async () => {
  const { saved } = await upload(member, { taskId });

  assert.equal((await api("DELETE", `/api/attachments/${saved.body.id}`, owner)).status, 204);
});

test("another member cannot delete a file they did not upload", async () => {
  const { link, saved } = await upload(owner, { taskId });

  const removed = await api("DELETE", `/api/attachments/${saved.body.id}`, member);

  assert.equal(removed.status, 403);
  assert.equal(removed.body.code, "FORBIDDEN");
  assert.equal(stored.has(link.body.storageKey), true);
});

test("someone outside the project cannot delete a file", async () => {
  const { saved } = await upload(member, { taskId });

  assert.equal((await api("DELETE", `/api/attachments/${saved.body.id}`, outsider)).status, 404);
  assert.notEqual(await prisma.attachment.findUnique({ where: { id: saved.body.id } }), null);
});

test("deleting a task also deletes its attachment rows", async () => {
  const task = await prisma.task.create({ data: { projectId, title: "Temporary", deadline: new Date() } });
  const { saved } = await upload(member, { taskId: task.id });

  await prisma.task.delete({ where: { id: task.id } });

  assert.equal(await prisma.attachment.findUnique({ where: { id: saved.body.id } }), null);
});

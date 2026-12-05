// Integration tests for the project and member routes: a real Express app and the real database,
// with a fake login, a fake Spaces and a fake realtime publisher.
// Needs the database running (npm run db:up) and migrated (npm run db:migrate -w server).
import "./env.js";

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import express from "express";
import { app as realApp } from "../src/app.js";
import { prisma } from "../src/db.js";
import { spaces } from "../src/lib/spaces.js";
import { errorHandler, HttpError, notFound } from "../src/middleware/errorHandler.js";
import { projectsRouter } from "../src/routes/projects.js";

// A unique tag per run, so leftovers from a failed run never clash with this one.
const run = randomUUID().slice(0, 8);
const owner = `owner-${run}`;
const member = `member-${run}`;
const outsider = `outsider-${run}`;

let server: Server;
let baseUrl: string;

// What the routes told the realtime publisher, e.g. "members:12" or "removed:12:<userId>".
const events: string[] = [];
const realtime = {
  publishChange: async (change: { projectId: number; resource: string }) => {
    events.push(`${change.resource}:${change.projectId}`);
  },
  removeMember: (projectId: number, userId: string) => events.push(`removed:${projectId}:${userId}`),
  projectDeleted: (projectId: number) => events.push(`deleted:${projectId}`),
};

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

// A project owned by `owner`, with `member` as a plain member.
async function createProject(name = "Team project") {
  const created = await api("POST", "/api/projects", owner, { name: `${name} ${run}` });
  assert.equal(created.status, 201);
  const id: number = created.body.id;
  await prisma.projectMember.create({ data: { projectId: id, userId: member } });
  return id;
}

before(async () => {
  for (const id of [owner, member, outsider]) {
    await prisma.user.create({ data: { id, name: id, email: `${id}@example.com` } });
  }

  // The real routers with a stand-in for requireAuth: the test says who is logged in.
  const app = express();
  app.locals.realtime = realtime;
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
  events.length = 0;
  mock.method(spaces, "deleteFilesWithPrefix", async () => 0);
});

afterEach(() => {
  mock.restoreAll();
});

after(async () => {
  await prisma.project.deleteMany({ where: { name: { endsWith: run } } });
  await prisma.user.deleteMany({ where: { id: { in: [owner, member, outsider] } } });
  await prisma.$disconnect();
  server.close();
});

// ---------------------------------------------------------------- Authentication

test("the real app rejects project requests without a session cookie", async () => {
  const realServer = realApp.listen(0);
  try {
    const port = (realServer.address() as AddressInfo).port;
    const response = await fetch(`http://localhost:${port}/api/projects`);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { message: "Not logged in", code: "UNAUTHORIZED" });
  } finally {
    realServer.close();
  }
});

// ---------------------------------------------------------------- Projects

test("the creator becomes the owner, and each user only lists their own projects", async () => {
  const created = await api("POST", "/api/projects", owner, { name: `  Mine ${run}  `, startDate: "2026-11-09" });
  assert.equal(created.status, 201);
  assert.equal(created.body.name, `Mine ${run}`);
  assert.equal(created.body.myRole, "owner");
  assert.equal(created.body.startDate, "2026-11-09");

  const mine = await api("GET", "/api/projects", owner);
  assert.ok(mine.body.some((p: { id: number }) => p.id === created.body.id));
  const theirs = await api("GET", "/api/projects", outsider);
  assert.ok(!theirs.body.some((p: { id: number }) => p.id === created.body.id));
});

test("invalid project input is rejected with 400", async () => {
  assert.equal((await api("POST", "/api/projects", owner, { name: "" })).status, 400);
  assert.equal((await api("POST", "/api/projects", owner, { name: "x", startDate: "2026-13-40" })).status, 400);
  const backwards = await api("POST", "/api/projects", owner, { name: "x", startDate: "2026-12-06", endDate: "2026-11-09" });
  assert.equal(backwards.status, 400);
  assert.equal(backwards.body.message, "endDate must be on or after startDate");
  assert.equal((await api("GET", "/api/projects/abc", owner)).status, 400);
});

test("outsiders get 404 so they cannot tell a project exists; members get 403 on owner actions", async () => {
  const projectId = await createProject();

  assert.equal((await api("GET", `/api/projects/${projectId}`, outsider)).status, 404);
  assert.equal((await api("GET", `/api/projects/999999999`, outsider)).status, 404);

  const asMember = await api("GET", `/api/projects/${projectId}`, member);
  assert.equal(asMember.status, 200);
  assert.equal(asMember.body.myRole, "member");
  assert.equal((await api("PATCH", `/api/projects/${projectId}`, member, { name: "Hijack" })).status, 403);
  assert.equal((await api("DELETE", `/api/projects/${projectId}`, member)).status, 403);
});

test("the owner can edit a project, and a new end date is checked against the saved start date", async () => {
  const projectId = await createProject();
  await api("PATCH", `/api/projects/${projectId}`, owner, { startDate: "2026-11-09" });

  const renamed = await api("PATCH", `/api/projects/${projectId}`, owner, { name: `Renamed ${run}` });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.body.name, `Renamed ${run}`);
  assert.deepEqual(events, [`project:${projectId}`, `project:${projectId}`]);

  assert.equal((await api("PATCH", `/api/projects/${projectId}`, owner, { endDate: "2026-11-01" })).status, 400);
  assert.equal((await api("PATCH", `/api/projects/${projectId}`, owner, {})).status, 400);
});

// ---------------------------------------------------------------- Members

test("the owner adds members by email; duplicates, unknown emails and non-owners are refused", async () => {
  const projectId = await createProject();
  const members = `/api/projects/${projectId}/members`;

  const added = await api("POST", members, owner, { email: `${outsider.toUpperCase()}@EXAMPLE.COM` });
  assert.equal(added.status, 201);
  assert.deepEqual(added.body, { userId: outsider, name: outsider, email: `${outsider}@example.com`, role: "member" });
  assert.deepEqual(events, [`members:${projectId}`]);

  assert.equal((await api("POST", members, owner, { email: `${outsider}@example.com` })).status, 409);
  assert.equal((await api("POST", members, owner, { email: `nobody-${run}@example.com` })).status, 404);
  assert.equal((await api("POST", members, owner, { email: "not-an-email" })).status, 400);
  assert.equal((await api("POST", members, member, { email: `${outsider}@example.com` })).status, 403);
});

test("a project always keeps at least one owner", async () => {
  const projectId = await createProject();
  const members = `/api/projects/${projectId}/members`;

  const demote = await api("PATCH", `${members}/${owner}`, owner, { role: "member" });
  assert.equal(demote.status, 409);
  assert.equal(demote.body.code, "LAST_OWNER");
  assert.equal((await api("DELETE", `${members}/${owner}`, owner)).status, 409);

  // With a second owner, the first one can step down.
  assert.equal((await api("PATCH", `${members}/${member}`, owner, { role: "owner" })).status, 200);
  assert.equal((await api("PATCH", `${members}/${owner}`, owner, { role: "member" })).status, 200);
});

test("removing a member takes them off the project's tasks and meetings, and cuts their access", async () => {
  const projectId = await createProject();
  const task = await prisma.task.create({
    data: { projectId, title: "Report", deadline: new Date(), assignees: { create: { userId: member } } },
  });
  const meeting = await prisma.meeting.create({
    data: {
      projectId, title: "Sync", startTime: new Date(), endTime: new Date(Date.now() + 3600_000),
      attendees: { create: { userId: member } },
    },
  });

  assert.equal((await api("DELETE", `/api/projects/${projectId}/members/${member}`, owner)).status, 204);

  assert.equal(await prisma.taskAssignee.count({ where: { taskId: task.id } }), 0);
  assert.equal(await prisma.meetingAttendee.count({ where: { meetingId: meeting.id } }), 0);
  assert.deepEqual(events, [`removed:${projectId}:${member}`, `members:${projectId}`]);
  assert.equal((await api("GET", `/api/projects/${projectId}`, member)).status, 404);
});

test("members can leave, but only the owner can remove someone else", async () => {
  const projectId = await createProject();
  await prisma.projectMember.create({ data: { projectId, userId: outsider } });
  const members = `/api/projects/${projectId}/members`;

  assert.equal((await api("DELETE", `${members}/${outsider}`, member)).status, 403);
  assert.equal((await api("DELETE", `${members}/${outsider}`, owner)).status, 204);
  assert.equal((await api("PATCH", `${members}/nobody`, owner, { role: "member" })).status, 404);
  assert.equal((await api("GET", members, outsider)).status, 404);
});

// ---------------------------------------------------------------- Deleting a project

test("deleting a project removes its files in Spaces first, then everything in the database", async () => {
  const projectId = await createProject();
  const prefixes: string[] = [];
  mock.method(spaces, "deleteFilesWithPrefix", async (prefix: string) => {
    prefixes.push(prefix);
    return 0;
  });

  assert.equal((await api("DELETE", `/api/projects/${projectId}`, owner)).status, 204);
  assert.deepEqual(prefixes, [`projects/${projectId}/`]);
  assert.equal(await prisma.project.count({ where: { id: projectId } }), 0);
  assert.equal(await prisma.projectMember.count({ where: { projectId } }), 0);
  assert.deepEqual(events, [`deleted:${projectId}`]);
});

test("if Spaces fails, the project is kept so no rows point at missing files", async () => {
  const projectId = await createProject();
  mock.method(spaces, "deleteFilesWithPrefix", async () => {
    throw new Error("Spaces is down");
  });
  mock.method(console, "error", () => {});

  assert.equal((await api("DELETE", `/api/projects/${projectId}`, owner)).status, 500);
  assert.equal(await prisma.project.count({ where: { id: projectId } }), 1);
});

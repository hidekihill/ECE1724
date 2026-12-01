import assert from "node:assert/strict";
import { once } from "node:events";
import { mock, test } from "node:test";
import { io } from "socket.io-client";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";
import { projectAccess } from "../src/realtime/access.js";
import { createApplicationServer } from "../src/httpServer.js";
import { createReminderScheduler } from "../src/reminders/scheduler.js";
import { reminderStore } from "../src/reminders/store.js";
import { spaces } from "../src/lib/spaces.js";

if (process.env.ECE1724_INTEGRATION_TEST !== "1") throw new Error("Use a disposable migrated database and set ECE1724_INTEGRATION_TEST=1. This suite creates test accounts and records.");

test("real auth, Prisma routes, removal, rescheduling and offline recovery", { timeout: 20000 }, async (t) => {
  // Deleting a project also deletes its files in Spaces; no cloud access in this test.
  mock.method(spaces, "deleteFilesWithPrefix", async () => 0);
  const { httpServer, realtime } = createApplicationServer(app, { access: projectAccess, allowedOrigins: ["http://localhost:5173"] });
  httpServer.listen(0, "127.0.0.1");
  await once(httpServer, "listening");
  const address = httpServer.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const sockets: ReturnType<typeof io>[] = [];
  t.after(async () => { sockets.forEach((socket) => socket.disconnect()); await realtime.close(); await prisma.$disconnect(); });
  async function request(path: string, method = "GET", cookie = "", body?: unknown) {
    return fetch(`${base}${path}`, { method, headers: { "Content-Type": "application/json", Origin: "http://localhost:5173", Cookie: cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  }
  async function signup(name: string) {
    const result = await request("/api/auth/sign-up/email", "POST", "", { name, email: `${name}@test.example`, password: "Test-password-12345" });
    assert.equal(result.status, 200, await result.clone().text());
    const cookie = result.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    assert.ok(cookie);
    return { cookie, user: (await result.json()).user };
  }
  const alice = await signup("alice"); const bob = await signup("bob");
  const created = await request("/api/projects", "POST", alice.cookie, { name: "Realtime demo" });
  assert.equal(created.status, 201);
  const projectId = (await created.json()).id as number;
  assert.equal((await request(`/api/projects/${projectId}/members`, "POST", alice.cookie, { email: "bob@test.example" })).status, 201);
  async function connect(cookie: string) {
    const socket = io(base, { autoConnect: false, reconnection: false, transports: ["websocket"], extraHeaders: { Cookie: cookie, Origin: "http://localhost:5173" } });
    sockets.push(socket);
    const connected = new Promise<void>((resolve, reject) => { socket.once("connect", resolve); socket.once("connect_error", reject); });
    socket.connect(); await connected;
    assert.deepEqual(await socket.timeout(2000).emitWithAck("project:join", projectId), { ok: true });
    return socket;
  }
  const owner = await connect(alice.cookie); const member = await connect(bob.cookie);
  const ownerChange = new Promise((resolve) => owner.once("project:changed", resolve));
  const memberChange = new Promise((resolve) => member.once("project:changed", resolve));
  assert.equal((await request(`/api/projects/${projectId}`, "PATCH", alice.cookie, { name: "Updated" })).status, 200);
  assert.deepEqual(await ownerChange, { projectId, resource: "project" });
  assert.deepEqual(await memberChange, { projectId, resource: "project" });
  const removed = new Promise((resolve) => member.once("project:access-revoked", resolve));
  assert.equal((await request(`/api/projects/${projectId}/members/${bob.user.id}`, "DELETE", alice.cookie)).status, 204);
  assert.deepEqual(await removed, { projectId, reason: "removed" });
  assert.equal((await request(`/api/projects/${projectId}/upcoming`, "GET", bob.cookie)).status, 404);
  const now = new Date();
  const meeting = await prisma.meeting.create({ data: { projectId, title: "Reminder test", startTime: new Date(now.getTime() + 5 * 60000), endTime: new Date(now.getTime() + 10 * 60000) } });
  await prisma.task.create({ data: { projectId, title: "Completed", deadline: new Date(now.getTime() + 5 * 60000), status: "done" } });
  const scheduler = createReminderScheduler(reminderStore, realtime.publishReminder);
  const reminder = new Promise<{ startsAt: string }>((resolve) => owner.once("project:reminder", resolve));
  await scheduler.tick(now);
  assert.equal((await reminder).startsAt, meeting.startTime.toISOString());
  assert.ok((await prisma.meeting.findUniqueOrThrow({ where: { id: meeting.id } })).remindedAt);
  const movedTime = new Date(now.getTime() + 60 * 60000);
  await prisma.meeting.update({ where: { id: meeting.id }, data: { startTime: movedTime, endTime: new Date(movedTime.getTime() + 60000) } });
  assert.equal((await prisma.meeting.findUniqueOrThrow({ where: { id: meeting.id } })).remindedAt, null);
  // No user is online for the second reminder. Current REST data still shows the new schedule.
  owner.disconnect();
  await scheduler.tick(new Date(now.getTime() + 50 * 60000));
  const upcoming = await (await request(`/api/projects/${projectId}/upcoming`, "GET", alice.cookie)).json();
  assert.equal(upcoming.length, 1); // Completed tasks are excluded.
  assert.equal(upcoming[0].startsAt, movedTime.toISOString());
  const reconnected = await connect(alice.cookie);
  const deleted = new Promise((resolve) => reconnected.once("project:access-revoked", resolve));
  assert.equal((await request(`/api/projects/${projectId}`, "DELETE", alice.cookie)).status, 204);
  assert.deepEqual(await deleted, { projectId, reason: "deleted" });
});

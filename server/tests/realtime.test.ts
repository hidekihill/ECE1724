import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { io, type Socket } from "socket.io-client";
import { createApplicationServer } from "../src/httpServer.js";
import type { ClientToServerEvents, ServerToClientEvents, RoomResult } from "../src/realtime/events.js";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

function waitFor(socket: Client, event: "connect" | "connect_error" | "project:changed" | "project:reminder") {
  return new Promise<unknown[]>((resolve) => {
    switch (event) {
      case "connect": socket.once(event, () => resolve([])); break;
      case "connect_error": socket.once(event, (error) => resolve([error])); break;
      case "project:changed": socket.once(event, (change) => resolve([change])); break;
      case "project:reminder": socket.once(event, (reminder) => resolve([reminder])); break;
    }
  });
}


test("project real-time integration", { timeout: 15000 }, async (t) => {
  // Cookie lookup and mutable membership are test fixtures, never production adapters.
  const sessions = new Map([["session=alice", "alice"], ["session=bob", "bob"]]);
  const members = new Set(["alice:1", "bob:1", "bob:2"]);
  let accessUnavailable = false;
  const { httpServer, realtime } = createApplicationServer({
    allowedOrigins: ["http://localhost:5173"],
    access: {
      getUserId: async (request) => sessions.get(request.headers.cookie ?? "") ?? null,
      isProjectMember: async (userId, projectId) => {
        if (accessUnavailable) throw new Error("Database unavailable");
        return members.has(`${userId}:${projectId}`);
      },
    },
  });
  const clients: Client[] = [];
  t.after(async () => {
    clients.forEach((client) => client.disconnect());
    await realtime.close();
  });
  httpServer.listen(0, "127.0.0.1");
  await once(httpServer, "listening");
  const address = httpServer.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}`;
  function client(cookie = "", origin = "http://localhost:5173") {
    const socket: Client = io(url, {
      autoConnect: false, reconnection: false, timeout: 1000,
      transports: ["websocket"], extraHeaders: { Cookie: cookie, Origin: origin },
    });
    clients.push(socket);
    return socket;
  }
  async function connect(socket: Client) {
    const connected = waitFor(socket, "connect");
    socket.connect();
    await connected;
  }
  async function join(socket: Client, projectId: number): Promise<RoomResult> {
    return socket.timeout(1000).emitWithAck("project:join", projectId);
  }
  async function expectNoChange(socket: Client, action: () => Promise<void>) {
    const received: unknown[] = [];
    const listener = (event: unknown) => received.push(event);
    socket.on("project:changed", listener);
    try {
      await action();
      // Allow enough time for an incorrectly delivered packet to reach localhost.
      await new Promise((resolve) => setTimeout(resolve, 80));
      assert.deepEqual(received, []);
    } finally { socket.off("project:changed", listener); }
  }

  await t.test("REST health shares the HTTP server", async () => {
    const response = await fetch(`${url}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  });
  await t.test("unauthenticated sessions and untrusted WebSocket origins are rejected", async () => {
    for (const socket of [client(), client("session=alice", "https://untrusted.example")]) {
      const failed = waitFor(socket, "connect_error");
      socket.connect();
      await failed;
      assert.equal(socket.connected, false);
      socket.disconnect();
    }
  });
  const alice = client("session=alice");
  const bob = client("session=bob");
  await connect(alice);
  await connect(bob);
  await t.test("malformed and unauthorized joins are rejected", async () => {
    assert.deepEqual(await join(alice, -1), { ok: false, error: "INVALID_PROJECT" });
    assert.deepEqual(await join(alice, "1" as unknown as number), { ok: false, error: "INVALID_PROJECT" });
    assert.deepEqual(await join(alice, 2), { ok: false, error: "FORBIDDEN" });
  });
  await t.test("both members receive a committed change signal", async () => {
    assert.deepEqual(await join(alice, 1), { ok: true });
    assert.deepEqual(await join(bob, 1), { ok: true });
    const received = Promise.all([waitFor(alice, "project:changed"), waitFor(bob, "project:changed")]);
    const change = { projectId: 1, resource: "tasks" as const };
    await realtime.publishChange(change);
    assert.deepEqual(await received, [[change], [change]]);
  });
  await t.test("another project cannot receive the signal", async () => {
    assert.deepEqual(await join(bob, 2), { ok: true });
    const received = waitFor(bob, "project:changed");
    await expectNoChange(alice, () => realtime.publishChange({ projectId: 2, resource: "board" }));
    assert.deepEqual(await received, [{ projectId: 2, resource: "board" }]);
  });
  await t.test("reminders are delivered to project members", async () => {
    const received = Promise.all([waitFor(alice, "project:reminder"), waitFor(bob, "project:reminder")]);
    const reminder = { projectId: 1, kind: "meeting" as const, itemId: 3, title: "Sync", startsAt: "2026-11-20T12:00:00Z" };
    await realtime.publishReminder(reminder);
    assert.deepEqual(await received, [[reminder], [reminder]]);
  });
  await t.test("leaving stops delivery; reconnecting requires joining again", async () => {
    assert.deepEqual(await alice.timeout(1000).emitWithAck("project:leave", 1), { ok: true });
    await expectNoChange(alice, () => realtime.publishChange({ projectId: 1, resource: "tasks" }));
    alice.disconnect();
    await connect(alice);
    await expectNoChange(alice, () => realtime.publishChange({ projectId: 1, resource: "tasks" }));
    assert.deepEqual(await join(alice, 1), { ok: true });
  });
  await t.test("removed members and expired sessions stop receiving events", async () => {
    members.delete("alice:1");
    await expectNoChange(alice, () => realtime.publishChange({ projectId: 1, resource: "tasks" }));
    assert.deepEqual(await join(alice, 1), { ok: false, error: "FORBIDDEN" });
    members.add("alice:1");
    assert.deepEqual(await join(alice, 1), { ok: true });
    sessions.delete("session=alice");
    await expectNoChange(alice, () => realtime.publishChange({ projectId: 1, resource: "tasks" }));
  });
  await t.test("membership lookup failure fails closed", async () => {
    sessions.set("session=alice", "alice");
    assert.deepEqual(await join(alice, 1), { ok: true });
    accessUnavailable = true;
    assert.deepEqual(await join(alice, 1), { ok: false, error: "UNAVAILABLE" });
    await expectNoChange(alice, () => realtime.publishChange({ projectId: 1, resource: "tasks" }));
  });
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { createReminderScheduler, type DueReminder, type ReminderStore } from "../src/reminders/scheduler.js";

test("reminders reset on schedule changes, recover offline, and do not repeat", async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE tasks (id integer primary key, project_id integer, title text, deadline timestamptz, reminded_at timestamptz, status text);
      CREATE TABLE meetings (id integer primary key, project_id integer, title text, start_time timestamptz, reminded_at timestamptz);`);
    await db.exec(await readFile(new URL("../prisma/migrations/20261122000000_reminder_reschedule/migration.sql", import.meta.url), "utf8"));
    const now = new Date("2026-11-22T12:00:00Z");
    await db.exec(`INSERT INTO meetings VALUES (1, 1, 'Sync', '2026-11-22T12:10:00Z', NULL);
      INSERT INTO tasks VALUES (2, 1, 'Done task', '2026-11-22T12:10:00Z', NULL, 'done');`);
    const store: ReminderStore = {
      async due(from, until) {
        const result = await db.query<{ id: number; title: string; project_id: number; start_time: Date }>("SELECT * FROM meetings WHERE reminded_at IS NULL AND start_time > $1 AND start_time <= $2", [from, until]);
        return result.rows.map((row) => ({ projectId: row.project_id, itemId: row.id, kind: "meeting", title: row.title, startsAt: row.start_time.toISOString(), scheduledAt: row.start_time }));
      },
      async claim(item, time) {
        const result = await db.query("UPDATE meetings SET reminded_at=$1 WHERE id=$2 AND start_time=$3 AND reminded_at IS NULL RETURNING id", [time, item.itemId, item.scheduledAt]);
        return result.rows.length === 1;
      },
      async release(item, time) { await db.query("UPDATE meetings SET reminded_at=NULL WHERE id=$1 AND reminded_at=$2", [item.itemId, time]); },
    };
    const messages: string[] = [];
    const scheduler = createReminderScheduler(store, async (item) => { messages.push(item.startsAt); });
    await scheduler.tick(now);
    await scheduler.tick(now);
    assert.equal(messages.length, 1);
    // Editing only the title, or writing the same time, must not retrigger a reminder.
    await db.exec("UPDATE meetings SET title='Renamed', start_time=start_time WHERE id=1");
    await scheduler.tick(now);
    assert.equal(messages.length, 1);
    await db.exec("UPDATE meetings SET start_time='2026-11-22T13:10:00Z' WHERE id=1");
    const reset = await db.query<{ reminded_at: Date | null }>("SELECT reminded_at FROM meetings WHERE id=1");
    assert.equal(reset.rows[0].reminded_at, null);
    await scheduler.tick(now); // Later time is outside the lead window.
    assert.equal(messages.length, 1);
    await scheduler.tick(new Date("2026-11-22T13:00:00Z"));
    assert.equal(messages.length, 2);
    // Offline users read the current schedule regardless of a reminder already sent.
    const upcoming = await db.query<{ start_time: Date }>("SELECT start_time FROM meetings WHERE start_time > $1 ORDER BY start_time", [now]);
    assert.equal(upcoming.rows[0].start_time.toISOString(), "2026-11-22T13:10:00.000Z");
    await db.exec("UPDATE tasks SET reminded_at='2026-11-22T12:00:00Z' WHERE id=2; UPDATE tasks SET deadline='2026-11-22T14:00:00Z' WHERE id=2;");
    const task = await db.query<{ reminded_at: Date | null }>("SELECT reminded_at FROM tasks WHERE id=2");
    assert.equal(task.rows[0].reminded_at, null);
  } finally { await db.close(); }
});

test("overlapping ticks do not duplicate delivery; failed delivery releases its claim", async () => {
  const item: DueReminder = { projectId: 1, itemId: 1, kind: "task", title: "Task", startsAt: "2026-11-22T13:00:00Z", scheduledAt: new Date("2026-11-22T13:00:00Z") };
  let claimed = false;
  let sends = 0;
  const store: ReminderStore = {
    due: async () => [item],
    claim: async () => { if (claimed) return false; claimed = true; return true; },
    release: async () => { claimed = false; },
  };
  const scheduler = createReminderScheduler(store, async () => { sends++; await new Promise((resolve) => setTimeout(resolve, 10)); });
  await Promise.all([scheduler.tick(), scheduler.tick(), scheduler.tick()]);
  assert.equal(sends, 1);
  claimed = false;
  const failing = createReminderScheduler(store, async () => { throw new Error("transport failed"); });
  await assert.rejects(failing.tick(), /transport failed/);
  assert.equal(claimed, false);
  assert.throws(() => createReminderScheduler(store, async () => {}, 0));
});

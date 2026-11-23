import type { Reminder } from "../realtime/events.js";
export type DueReminder = Reminder & { scheduledAt: Date };
export interface ReminderStore {
  due(now: Date, until: Date): Promise<DueReminder[]>;
  claim(item: DueReminder, now: Date): Promise<boolean>;
  release(item: DueReminder, claimedAt: Date): Promise<void>;
}
export function createReminderScheduler(store: ReminderStore, publish: (item: Reminder) => Promise<void>, leadMinutes = 15) {
  if (!Number.isFinite(leadMinutes) || leadMinutes <= 0 || leadMinutes > 1440) throw new Error("Reminder lead must be between 0 and 1440 minutes");
  let running = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  async function tick(now = new Date()) {
    if (running) return; // Prevent overlapping minute ticks in the single-server design.
    running = true;
    try {
      for (const item of await store.due(now, new Date(now.getTime() + leadMinutes * 60000))) {
        if (!await store.claim(item, now)) continue; // Atomic compare-and-set prevents duplicate sends.
        try {
          const { scheduledAt: _scheduledAt, ...notification } = item;
          await publish(notification);
        } catch (error) {
          await store.release(item, now);
          throw error;
        }
      }
    } finally { running = false; }
  }
  return {
    tick,
    start() {
      if (timer) return;
      const run = () => void tick().catch((error: unknown) => console.error("Reminder job failed", error));
      run();
      timer = setInterval(run, 60000);
      timer.unref();
    },
    stop() { if (timer) clearInterval(timer); timer = undefined; },
  };
}

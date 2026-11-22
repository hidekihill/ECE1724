import { app } from "./app.js";
import { projectAccess } from "./realtime/access.js";
import { prisma } from "./db.js";
import { createApplicationServer } from "./httpServer.js";
import { createReminderScheduler } from "./reminders/scheduler.js";
import { reminderStore } from "./reminders/store.js";

const port = Number(process.env.PORT) || 3000;
const { httpServer, realtime } = createApplicationServer(app, {
  allowedOrigins: (process.env.CLIENT_URL ?? "http://localhost:5173").split(",").map((origin) => origin.trim()).filter(Boolean),
  access: projectAccess,
});
const scheduler = createReminderScheduler(reminderStore, realtime.publishReminder, Number(process.env.REMINDER_LEAD_MINUTES ?? 15));
httpServer.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
  scheduler.start();
});
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  scheduler.stop();
  await realtime.close();
  await prisma.$disconnect();
}
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());

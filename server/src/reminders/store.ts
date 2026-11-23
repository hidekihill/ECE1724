import { prisma } from "../db.js";
import type { DueReminder, ReminderStore } from "./scheduler.js";

export const reminderStore: ReminderStore = {
  async due(now, until) {
    const [tasks, meetings] = await Promise.all([
      prisma.task.findMany({ where: { remindedAt: null, status: { not: "done" }, deadline: { gt: now, lte: until } } }),
      prisma.meeting.findMany({ where: { remindedAt: null, startTime: { gt: now, lte: until } } }),
    ]);
    return [
      ...tasks.map((task): DueReminder => ({ projectId: task.projectId, itemId: task.id, kind: "task", title: task.title, startsAt: task.deadline.toISOString(), scheduledAt: task.deadline })),
      ...meetings.map((meeting): DueReminder => ({ projectId: meeting.projectId, itemId: meeting.id, kind: "meeting", title: meeting.title, startsAt: meeting.startTime.toISOString(), endsAt: meeting.endTime.toISOString(), scheduledAt: meeting.startTime })),
    ];
  },
  async claim(item, now) {
    const result = item.kind === "task"
      ? await prisma.task.updateMany({ where: { id: item.itemId, deadline: item.scheduledAt, remindedAt: null, status: { not: "done" } }, data: { remindedAt: now } })
      : await prisma.meeting.updateMany({ where: { id: item.itemId, startTime: item.scheduledAt, remindedAt: null }, data: { remindedAt: now } });
    return result.count === 1;
  },
  async release(item, claimedAt) {
    if (item.kind === "task") {
      await prisma.task.updateMany({ where: { id: item.itemId, deadline: item.scheduledAt, remindedAt: claimedAt }, data: { remindedAt: null } });
    } else {
      await prisma.meeting.updateMany({ where: { id: item.itemId, startTime: item.scheduledAt, remindedAt: claimedAt }, data: { remindedAt: null } });
    }
  },
};

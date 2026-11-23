import { Router } from "express";
import { prisma } from "../db.js";
import { requireMember } from "../middleware/requireMember.js";
export const upcomingRouter = Router({ mergeParams: true });
upcomingRouter.get("/", requireMember, async (req, res) => {
  const now = new Date();
  const until = new Date(now.getTime() + 24 * 60 * 60000);
  const projectId = req.membership!.projectId;
  // Never filter by remindedAt: offline members must see the current schedule too.
  const [tasks, meetings] = await Promise.all([
    prisma.task.findMany({ where: { projectId, status: { not: "done" }, deadline: { gt: now, lte: until } } }),
    prisma.meeting.findMany({ where: { projectId, startTime: { gt: now, lte: until } } }),
  ]);
  const items = [
    ...tasks.map((item) => ({ projectId, kind: "task", itemId: item.id, title: item.title, startsAt: item.deadline.toISOString() })),
    ...meetings.map((item) => ({ projectId, kind: "meeting", itemId: item.id, title: item.title, startsAt: item.startTime.toISOString(), endsAt: item.endTime.toISOString() })),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  res.json(items);
});

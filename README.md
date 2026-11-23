# ECE1724
This repository is the main workspace for ECE1724 final project. Team members can freely edit this document to add potential features, technology, or brainstorm.

## Run Locally
Requires Node.js and Docker.

```bash
cp .env.example .env     # adjust values if needed
npm run db:up            # start Postgres in Docker (host port 5433 by default)
npm run db:psql          # optional: open a psql shell to check the connection
npm run db:down          # stop the database (data is kept in the pgdata volume)

npm install              # install dependencies for all workspaces
npm run dev:server       # start the Express server on http://localhost:3000
curl localhost:3000/api/health   # should print {"status":"ok"}
```

## Core Features
- **Calendar (main view):** tasks (with deadlines) and meetings for each project. Drag to reschedule. In a month-view, hovering over a given day displays a larger list of action items, deadlines, and attachments.
- **Project board (below the calendar):** 4 fixed sections: Objectives, Decisions, Checkpoints/Status, Open Items. Each is a list of items, not free-form canvas.
- **Attachments:** slides, notes and PDFs attached to tasks or meetings, stored in DigitalOcean Spaces.
- **Notifications:** pop-ups when a meeting or deadline is close.

Other Features:
* roles: each project has an owner and members; only members can see a project, and the owner manages members
* live updates when a teammate changes a task, meeting or board item
* [stretch goal] import deadlines from Quercus by uploading a calendar (.ics) file

## Key Dates
- Oct 18 - kickoff meeting, project topic decision
- Oct 31 - second meeting, split work for proposal, schedule follow-up meeting
- [15%] Nov 8 - Proposal submitted (`docs/proposal.md`)
- Nov 18 - Team Health Check quiz (each person)
- Nov 25 - 70-100 word project intro (each person)
- Nov 26 - slides due (identical file); only work done by this date can be presented. Aim for 90% completion with all features implemented by this date
- [10%] Dec 4 - presentation, 6 min + 2 min Q&A, live demo (our team from 14:13 - 14:21)
- [35%] Dec 6 11:59 PM - Final submission: repo, README (max 5000 words), ai-session.md, 2-5 min video, credentials sent to TA (2 emails)

### Team Decision
- Stack: React (Vite) + Express, all TypeScript; REST API under `/api`, documented with Swagger
- Database: PostgreSQL + Prisma (with migrations)
- Cloud: Digital Ocean (file ops accessible via aws-sdk/client-s3)
- Repo: Private (HH responsible for adding cying17, ZihangH, and XindanZhang as collaborators)
- Advanced Features: auth with roles + real-time updates; `.ics` import is a stretch goal

| Owner | Role | Area |
|---| --- | ---|
| Hideki | Frontend - Calendar & Board | Calendar UI, board UI, component layout; task, meeting and board REST routes; overlap warning |
| Muhammad | Real-time | Socket.IO rooms, live updates, notification job + pop-ups, project plan tracking |
| Son | Backend - Security | Auth, projects/membership REST routes, role checks on routes, architecture coordination; `.ics` parser (stretch) |
| Hira | Backend - DB/API | Prisma schema/migrations, API contract docs, attachment REST routes, DigitalOcean Spaces |

## Advanced Features
1. **Auth + authorization:** email/password with cookie sessions (handout suggested Better Auth). Either owner or member role are assigned, and only members can see a project. The membership check runs on REST routes, and when a socket joins a project room.
2. **Real-time refetch:** Socket.IO with one room per project. Changes to the board, calendar and attachments are broadcast, and the frontend refetches the affected data. For notifications, a cron job runs every minute, finds meetings/deadlines that are close, pushes a pop-up to that project's room, and marks them as reminded so they are not sent twice.
3. **[Stretch goal] Structured file processing:** server-side parsing of uploaded calendar (.ics) files to add deadlines to the shared calendar.

## Demo Features
- **Overlap warning** when picking meeting attendees
- **Decisions linked to meetings** (something like "decided in the Nov 3 meeting")
- **Checkpoint progress calculated** from task status (for example, 7/10 done)
- **Calendar expansion** while hovering over one day in month-view, gives a detailed daily-view 

## Out of Scope
Recurring meetings, Google/Outlook calendar sync, email notifications, live co-editing, per-user timezones, instant messaging, video conferencing.

## Real-time updates and reminders

See [the integration and testing guide](docs/realtime.md) for startup, the required reminder migration, event hooks, TA-feedback cases, and pending teammate integrations.

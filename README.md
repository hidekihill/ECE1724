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
* roles: instructor (posts key deadlines and project requirements), TA (views each team's progress and requirement status), and team members
* import deadlines from Quercus by uploading a calendar (.ics) file
* file attachments on tasks (documents, designs, screenshots)
* deadline reminders from the shared calendar
* live updates when a teammate changes a task
* link the GitHub repo to show commits related to each task
* any of these could be our 2 advanced features: login with roles, live updates, file processing (.ics import), or external API (GitHub)

## Key Dates
- Oct 18 - kickoff meeting, project topic decision
- Oct 31 - second meeting, split work for proposal, schedule follow-up meeting
- Nov ? - full draft merged, word count checked, image links public
- [15%] Nov 8 - Proposal due, every member submits the identical file
- Nov 18 - Team Health Check quiz (each person)
- Nov 25 - 70-100 word project intro (each person)
- Nov 26 - slides due (identical file); only work done by this date can be presented. Aim for 90% completion with all features implemented by this date
- [10%] Dec 4 - presentation, 6 min + 2 min Q&A, live demo (our team from 14:13 - 14:21)
- [35%] Dec 6 11:59 PM - Final submission: repo, README (max 5000 words), ai-session.md, 2-5 min video, credentials sent to TA (2 emails)

### Team Decision
- Stack: React + Express (will need API documentation, maybe use Swagger along with markdown)
- Database: PostgreSQL + Prisma (with migrations)
- Cloud: Digital Ocean (file ops accessible via aws-sdk/client-s3)
- Repo: Private (HH responsible for adding cying17, ZihangH, and XindanZhang as collaborators)
- Advanced Features (need 2)
- Proposal owners - drafts due Nov ?
    1. Hideki: ?
    2. Hira: ?
    3. Muhammad: ?
    4. Son: ?
    5. All members: Team Responsibilities, Reasoning and AI-assisted Exploration

| Owner | Role | Area |
|---| --- | ---|
| TBD | Frontend - Calendar | Calendar UI, tasks/meetings API, overlap warning |
| TBD | Frontend - Board | Board, Socket.IO, notification job + pop-ups |
| TBD | Backend - Security | Auth, projects/membership, role checks on routes |
| TBD | Backend - DB/API  | Prisma schema/migrations, Docker Postgres, DigitalOcean attachments, API contract docs |

## Advanced Features
1. **Auth + authorization:** email/password with cookie sessions (handout suggested Better Auth). Either owner or member role are assigned, and only members can see a project. The membership check runs on REST routes, and when a socket joins a project room.
2. **Real-time refetch:** Socket.IO with one room per project. Changes to the board, calendar and attachments are broadcast, and the frontend refetches the affected data. For notifications, a cron job runs every minute, finds meetings/deadlines that are close, and inserts to notification database, then pushes them to members' screens.
3. **Structured file processing:** Calendar (.ics) mapping to the shared calendar. Excel (.csv) for meeting minutes and decisions.

## Demo Features
- **Overlap warning** when picking meeting attendees
- **Decisions linked to meetings** (something like "decided in the Nov 3 meeting")
- **Checkpoint progress calculated** from task status (for example, 7/10 done)
- **Calendar expansion** while hovering over one day in month-view, gives a detailed daily-view 

## Out of Scope
Recurring meetings, Google Calendar sync, email notifications, live co-editing, per-user timezones, instant messaging platform.

## Real-time implementation

See [the real-time integration guide](docs/realtime.md) for event contracts, setup, tests, and the authentication/database/frontend work still required.

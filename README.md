# Collaborative Project Management Hub

A lightweight project planner for small engineering and student teams: a shared calendar of tasks and meetings, a project board, and file attachments, with live updates for every member.

## Team Information

| Name | Student Number | Email |
| :-- | :-- | :-- |
| Muhammad Ozair | 1003330585 | m.ozair@mail.utoronto.ca |
| Hideki Hill | 1008436088 | hideki.hill@mail.utoronto.ca |
| Hira Irfan | 1008603370 | hira.irfan@mail.utoronto.ca |
| Son Tung Le | 1011809893 | sontung.le@mail.utoronto.ca |

## Video Demo
https://utoronto-my.sharepoint.com/:v:/g/personal/hideki_hill_utoronto_ca/IQCbBrdUzlYRRbTeZ5Nk18-_AdOFFam-84_x-qXIYbEILvY?e=p61Wqs

## Motivation 
### Problem Statement
Student and engineering teams coordinate work across disconnected tools: deadlines in Quercus, files in cloud drives, and key decisions and tasks written across different systems and files. A changed deadline or attachment can leave teammates working from outdated information, while project decisions lack a shared record. Existing tools such as GitHub and Outlook support parts of this workflow, but teams must connect scheduling, task ownership, and decision history themselves. There is a need for a platform that brings these functions into one lightweight workspace, reducing context-switching and making responsibilities, upcoming milestones, and supporting files visible together.

Inspired by our ECE1724 workflow, the platform will help student teams coordinate work while focusing on successful collaboration. While in school, student teams should have the opportunity to focus on learning how to communicate and work effectively in teams; minimal time should be devoted to navigating advanced and unrelated features of existing tools and platforms which may be intended for large professional teams.

### Target Users & Scope
Student Project Teams: Core end-users needing an all-in-one web application to coordinate deliverables, schedule meetings, log architecture decisions, and track tasks within tight (and sometimes variable) term deadlines.

Software & Engineering Teams: Professional engineering groups who require a lightweight, stateful web-based dashboard for tracking several projects, managing membership, project checkpoints, decision logs, shared documentation, and clear allocation of tasks and responsibilities.

## Objectives
The overarching project objective is to develop a web application that solves the lacking tool functions listed in the problem statement. Specifically, the final product should provide a platform allowing navigation between several projects, membership and account management, calendar event management with deadlines, a board of key items, file upload, and live notification of updates and reminders distributed to all project members.

Additionally, all key features above should be gated by membership to a given project. Users must be a member of a project to see events, board items, or files. User authentication should also be active throughout a session, allowing an authorized user to navigate between projects and perform all allowed actions without logging in again. Live updates should also be pushed to all project members when any core feature is updated, including the calendar, board, or project details.

## Technical Stack and Architecture

We chose a **separate React frontend and Express backend** (Option B). Express is a long-running server, which Socket.IO needs to hold one open connection per browser, and the written API contract (`server/openapi.yaml`) let frontend and backend work proceed in parallel.

| Layer | Technology | Where |
| :-- | :-- | :-- |
| Frontend | React (Vite), TypeScript, Tailwind CSS, shadcn/ui, FullCalendar | `client/` |
| Backend | Express 5, TypeScript, Better Auth, Socket.IO, zod | `server/src/` |
| Database | PostgreSQL 16 (Docker), Prisma ORM with migrations | `server/prisma/` |
| File storage | DigitalOcean Spaces (S3-compatible) with presigned URLs | `server/src/lib/spaces.ts` |
| API documentation | OpenAPI, served with Swagger UI at `/api/docs` | `server/openapi.yaml` |
| Testing and CI | Node test runner, Vitest, GitHub Actions | `server/tests/`, `client/tests/`, `.github/workflows/` |

### Architecture

```text
                  ┌──────────────────────────────┐
                  │   Browser: React frontend    │
                  │   Calendar · Board · Files   │
                  └──┬────────────┬───────────┬──┘
       REST API      │            ▲ Socket.IO │  upload/download
       (JSON)        │            │ (live)    │  using a temporary link
                     ▼            ▼           ▼
          ┌─────────────────────────┐   ┌──────────────────────┐
          │    Express backend      │   │  DigitalOcean Spaces │
          │  Auth · REST · Socket.IO│   │   (file storage)     │
          │  Signs temporary links  │   └──────────────────────┘
          │  Reminder job (1 min)   │
          └───────────┬─────────────┘
                      │ Prisma
                      ▼
          ┌─────────────────────────┐
          │   PostgreSQL database   │
          └─────────────────────────┘
```

In development the Vite server proxies `/api` and `/socket.io` to Express, so the browser sees a single origin and the session cookie is sent without any CORS setup.

### One request, end to end

Editing a task (`PATCH /api/projects/:projectId/tasks/:taskId`) runs these steps in order:

1. **Authenticate** (`requireAuth`): Better Auth reads the session cookie and returns the user. No valid session returns **401**.
2. **Authorize** (`requireMember`): look up the user in `project_members` for this project. Not a member, or no such project, returns **404**. Owner-only actions add `requireOwner`, which returns **403** to plain members.
3. **Validate** the body with zod. Invalid input returns **400**.
4. **Save** with Prisma. Multi-row changes (for example, a meeting and its linked board items) run in one transaction.
5. **Signal**: after the save, Socket.IO sends `project:changed` with `{ projectId, resource }` to the project's room.
6. **Refetch**: every other open browser reloads that resource through the same REST route, so steps 1–3 apply to them too.

Every error, from our routes or from Better Auth, has the same shape: `{ "message": "...", "code": "..." }`.

**Why we built it this way**

- **Signal, then refetch.** Change events carry a project ID and resource name rather than full records, so clients reload data through the authorized REST routes. Reminder events also carry the title and scheduled time needed for the pop-up. The cost is an extra request to refresh each affected resource.
- **404, not 403, for outsiders.** A non-member cannot tell whether a project exists. 403 is reserved for members trying an owner-only action.
- **One server, no Redis.** Socket.IO rooms work within one process, which is enough for small teams. Several servers would need a shared adapter.
- **Files skip the server.** Express only checks access and signs short-lived links, so large uploads never load the API.

### Proposal feedback and how we addressed it

| TA feedback | What we built | Verified by |
| :-- | :-- | :-- |
| A member removed while the project is open could stay in the Socket.IO room and keep receiving signals and reminders. | Removing a member immediately drops all of that user's open tabs from the room and notifies them (`project:access-revoked`). As a second guard, the server re-checks the session and membership before every event it sends, so even a missed removal stops delivery. | `server/tests/realtime.test.ts` ("member removal immediately notifies every tab and blocks reminders"), `server/tests/projects.test.ts`, and the end-to-end test in `server/integration/live.test.ts` |
| If a meeting is moved after its reminder was sent, should members be reminded again, including someone who was offline? | Yes. A database trigger clears `reminded_at` whenever a task's deadline or a meeting's start time changes, so the reminder is sent again for the new time, even when the change comes from outside our routes. The "Upcoming in the next 24 hours" list never filters by `reminded_at`, so a member who was offline sees the current schedule when they return. | `server/tests/reminders.test.ts` ("reminders reset on schedule changes, recover offline, and do not repeat") and `server/integration/live.test.ts` |

### Database Design

All app data lives in PostgreSQL and is managed with Prisma: one schema file (`server/prisma/schema.prisma`) and migrations in `server/prisma/migrations`. The first migration creates every table at once, so a fresh clone gets the full schema with one command.

The schema has 12 tables: four required by Better Auth (`user`, `session`, `account`, `verification`) and eight app tables.

| Table | What it stores |
| :-- | :-- |
| `projects` | Name, description, optional start and end dates |
| `project_members` | Who belongs to each project, with role `owner` or `member` |
| `tasks` / `task_assignees` | Tasks with a deadline and status (`todo`, `in_progress`, `done`), and who works on each |
| `meetings` / `meeting_attendees` | Meetings with start and end times, and who attends |
| `board_items` | Board notes, each in one section: `objective`, `decision`, `checkpoint` or `open_item` |
| `attachments` | File details and the file's location (storage key) in Spaces |

**Everything belongs to a project.** Tasks, meetings and board items store a `project_id`, and attachments reach their project through their task or meeting. One membership check, "is this user in `project_members` for this project?", therefore protects all data. A task can count towards one checkpoint, and a decision can point to the meeting where it was made.

**The database enforces the key rules itself**, so a bug in a route cannot break them:

- **No duplicates:** `project_members`, `task_assignees` and `meeting_attendees` use two-column primary keys.
- **Allowed values only:** roles, task statuses and board sections are PostgreSQL enums.
- **Safe deletes:** deleting a project cascades to everything inside it. Deleting a checkpoint or a meeting only clears the link (`SET NULL`), so tasks and decisions are kept.
- **One parent per file:** a `CHECK` constraint requires exactly one of `task_id` or `meeting_id`. Prisma cannot express this, so it is written in SQL in the first migration.

Times are stored in UTC (`timestamptz`). Indexes on `(project_id, deadline)` and `(project_id, start_time)` serve the calendar's date-range queries.

### File Storage

Files are stored in DigitalOcean Spaces, which is S3-compatible, so the server uses the AWS SDK pointed at the Spaces endpoint. **Files never pass through our server**: it checks access and signs short-lived links, and the browser talks to Spaces directly. This keeps large uploads off the API.

**Upload (three steps):**

1. `POST /api/attachments/upload-url` with the file's name, type, size and its `taskId` or `meetingId`. The server checks that the user is a project member, the type is allowed (PDF, PNG, JPEG, Word, PowerPoint, plain text) and the size is at most 10 MB. It returns a presigned upload URL, valid for 5 minutes and signed for that exact type and size.
2. The browser `PUT`s the file straight to Spaces.
3. `POST /api/attachments` confirms. The server checks that the key belongs to that task or meeting, then asks Spaces for the stored file's size and type. Only if they match does it save the row; otherwise it deletes the file and returns 400.

**Storage keys** look like `projects/<id>/meetings/<id>/<uuid>-<name>`. The random UUID prevents overwrites and guessing, and keeps each project's files under one prefix. The upload response returns the key so the browser can confirm the upload; knowing a key does not grant access to the private file.

**Download** returns a 5-minute presigned URL after a fresh membership check, and the file saves under its original name. Only the uploader or the project owner can delete a file. **Deleting a project also deletes its files in Spaces.**

## Features

- **Project navigation.** After signing up and logging in with an account, users can create and navigate between projects that they belong to (as owner or member). Each project has a dedicated socket room, calendar events, members, attachments, and board items. Project navigation uses shadcn/ui navigation menu and alert dialog components.

- **Calendar events (tasks and meetings).** After navigating to a project id, authorized users can add meetings or tasks to individual days on the calendar. For meetings, title, start time, and end time are required with optional association with board items, member invites, and file attachments. For tasks, title and deadline time are required with optional member assignment, checkpoint association, and status (todo, in progress, complete). Meetings and tasks can be edited by clicking the event on the calendar, which opens the sheet prefilled with the existing information. The calendar is developed with a FullCalendar and context menu shadcn/ui component, and the event adding sheets are developed with shadcn/ui sheet, input, combobox, attachment, and button components.

- **Board items.** After navigating to a project id, authorized users can add board items to a project board below the calendar with four sections: objectives, decisions, open items, checkpoints. Checkpoints are special in that they can be linked to calendar tasks. The project board is developed using shadcn/ui tabs component with input and buttons for adding items.

- **Attachments on tasks and meetings (core requirement: file handling with cloud storage).** Members can attach notes, slides and other documents to any task or meeting, see each item's files newest first, download them, and delete their own files (owners can delete any). Files go directly from the browser to DigitalOcean Spaces using 5-minute presigned links, and the server confirms each upload against what actually arrived before saving it. The database links every file to exactly one task or meeting, so access follows project membership and files are removed with their project. All attachment routes are documented in the OpenAPI contract and covered by unit tests that use a fake Spaces client.

- **Advanced feature 1: user authentication and authorization.** Users sign up and log in with email and password through Better Auth (`server/src/auth.ts`), which hashes passwords, stores sessions in PostgreSQL and sets an HttpOnly, SameSite=Lax cookie that lasts 7 days. On top of that, our own middleware decides what each user may do, using the user ID from the session, never one sent by the browser:

  | Situation | Result |
  | :-- | :-- |
  | No valid session | 401 |
  | Not a member of the project (or it does not exist) | 404 |
  | A member trying an owner action: edit or delete the project, manage members | 403 |
  | Removing or demoting the last owner | 409 (`LAST_OWNER`) |

  Owners add members by email; any member can leave. Removing a member also takes them off the project's tasks and meetings, and disconnects them from its live updates at once. Socket.IO joins reuse the same session and membership check. These rules are covered by integration tests against the real database (`server/tests/projects.test.ts`) and by frontend tests for the login form (`client/tests/Login.test.tsx`).

- **Advanced feature 2: real-time updates and reminders.** Socket.IO shares the Express HTTP server, with one room per project. The server checks the Better Auth session and project membership before joining and again before delivering events. Removing a member revokes all their connected tabs. After a successful database write, a small change signal tells connected clients to refetch the affected resource through REST. Reconnecting clients rejoin and reload the current state, recovering changes missed while offline. The client groups closely spaced signals to avoid repeated requests.

  A job checks every minute for future meetings and incomplete tasks within a configurable reminder window (15 minutes by default). A conditional database update claims each reminder before sending it. A database trigger clears the reminder timestamp when the meeting start or task deadline changes, allowing another reminder for the new schedule. Offline pop-ups are not replayed; the calendar and upcoming list show the current schedule on return. Socket, reminder and real-auth integration tests cover these cases. This is a single-server design, not guaranteed durable notification delivery.

### Limitations

- **One server.** Live updates use Socket.IO rooms inside one Express process; running several servers would need a shared adapter such as Redis.
- **Last save wins.** Two people editing the same item at once do not see a conflict; the later save is kept, and both screens refresh to it.
- **Reminders reach only members who are online.** Missed pop-ups are not replayed, though the "Upcoming in the next 24 hours" list shows them on the next visit.
- **No email verification or password reset.** Better Auth supports both, but they need an email service, which was out of scope.
- **Not deployed.** The app runs locally; only file storage is in the cloud.
- **No calendar (`.ics`) import.** It was a stretch goal, dropped in favour of tests and CI.

## User Guide

- After launching both client and server with the npm run dev commands, localhost:5173 displays the login page
- Click sign up to create a new user and account, or log in with the existing credentials

<details>
  <summary>Click for image of login/signup display</summary>
  <br>
  <img src="docs/images/01-signup.png" width="650">
</details>

- Upon signing up with a new account, the authentication gate is passed, and the root URL displays the Home page with no projects (since the user is not yet authorized on any existing projects)

<details>
  <summary>Click for image initial landing display</summary>
  <br>
  <img src="docs/images/02-landing.png" width="650">
</details>

- To create a new project, click the dropdown in the navigation menu at the upper lefthand corner of the window. A newly created project assigns the session user as the designated “owner” of the project, authorized with delete and edit permissions 

<details>
  <summary>Click for image of project creation sheet</summary>
  <br>
  <img src="docs/images/03-createproject.png" width="650">
</details>

- Refresh the page or click the dropdown to navigate to the newly created project, and you are routed to projects/[id], clicking the dropdown again allows you to edit the current project
- To add a calendar event, right click the day that you want to add to. Select “meeting” or “task” and fill out the required details, optionally inviting members, associating board items, and attaching files

<details>
  <summary>Click for image of generic project homepage</summary>
  <br>
  <img src="docs/images/04-projecthome.png" width="650">
</details>

<details>
  <summary>Click for image of event sheet</summary>
  <br>
  <img src="docs/images/05-selecttime.png" width="650">
</details>

<details>
  <summary>Click for image of event sheet</summary>
  <br>
  <img src="docs/images/06-addmembers.png" width="650">
</details>

<details>
  <summary>Click for image of editing event sheet</summary>
  <br>
  <img src="docs/images/07-addfile.png" width="650">
</details>

- After saving the event, a pop-up will appear in the bottom righthand corner of the window for all members indicating that the calendar has updated
- To view the live pop-ups as another user, open an incognito tab and log in as another user, navigate to the same project, and make a change to the project

<details>
  <summary>Click for image of second live user</summary>
  <br>
  <img src="docs/images/08-seconduser.png" width="650">
</details>

<details>
  <summary>Click for image dual live updates</summary>
  <br>
  <img src="docs/images/09-liveupdates.png" width="650">
</details>

- To edit the event, click it on the calendar and the sheet will open to edit the existing details. Click save to save the changes
- Navigate the board of items below the calendar, and add an item by filling the field at the bottom of each section
- Checkpoints are special board items: they can be associated with a task 

<details>
  <summary>Click for image of live update notifications</summary>
  <br>
  <img src="docs/images/10-boardtaskupdate.png" width="650">
</details>

- Creating a task follows the same method as creating a meeting, but with a single deadline time, no file attachments, and a status
- Tasks may be assigned to a project member, and have status options (todo, in progress, complete)

<details>
  <summary>Click for image of task creation sheet</summary>
  <br>
  <img src="docs/images/11-createtask.png" width="650">
</details>

<details>
  <summary>Click for image task creation sheet</summary>
  <br>
  <img src="docs/images/12-checkpointtask.png" width="650">
</details>

## Development Guide

Requires Node.js (v24 or newer), npm and Docker.

### Environment Setup and Configuration

Copy the template, then fill in the values:

```bash
cp .env.example .env
```

| Variable | Purpose |
| :-- | :-- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DB_PORT` | Postgres container settings (host port 5433 by default) |
| `DATABASE_URL` | Connection string used by the server and Prisma; must match the values above |
| `PORT` | Express server port (default 3000) |
| `BETTER_AUTH_SECRET` | Secret for signing sessions; generate with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Address of the Express server |
| `CLIENT_URL` | Address of the React app; the only origin allowed to sign in and open live connections |
| `SPACES_REGION`, `SPACES_BUCKET`, `SPACES_KEY`, `SPACES_SECRET` | DigitalOcean Spaces bucket and access key |
| `REMINDER_LEAD_MINUTES` | How many minutes before a deadline or meeting the reminder is sent (default 15) |

Credentials sent to TA.

### Database Initialization

```bash
npm run db:up                  # start Postgres in Docker
npm install                    # server dependencies (npm workspace)
npm install --prefix client    # separate frontend dependencies
cd server
npx prisma migrate deploy      # create all tables
npx prisma generate            # generate the Prisma client
cd ..
```

These steps were verified on a fresh clone. To check the result or inspect data:

- List the tables: `docker compose exec db psql -U app -d planner -c "\dt"` (12 tables, plus Prisma's `_prisma_migrations`)
- Open a `psql` shell: `npm run db:psql` (on Windows, if this fails because of the quotes in the script, use `docker compose exec db psql -U app -d planner`)
- Browse the data in the browser: `npm run db:studio -w server` (Prisma Studio)

### Cloud Storage Configuration

1. In DigitalOcean, create a Space in region `tor1` with **file listing restricted** (files stay private; the app only uses signed links).
2. In the Space's **Settings → CORS**, add a rule: origin `http://localhost:5173`, methods `PUT` and `GET`, allowed header `Content-Type`. Without it, the browser blocks uploads.
3. Under **API → Spaces Keys**, create an access key and copy the key and secret (the secret is shown once).
4. Fill these in `.env`:

| Variable | Value |
| :-- | :-- |
| `SPACES_REGION` | `tor1` |
| `SPACES_BUCKET` | the Space's name |
| `SPACES_KEY` / `SPACES_SECRET` | the access key and secret |

The server starts without these values; attachment routes return an error naming the missing variable until they are set.

### Local Development and Testing
In one terminal, run the following from the root directory
```bash
npm run dev:server             # Express on http://localhost:3000 (API docs at /api/docs)
```
In another terminal, run the following from the root directory
```bash
cd client
npm run dev                   # React on http://localhost:5173; /api and /socket.io are proxied to the server
```

Tests:

```bash
npm test -w server             # server unit tests (needs the database running)
cd client && npm test          # frontend tests
```

The end-to-end integration test signs up real accounts and creates records, so run it only against a throwaway database (create it, then run `npx prisma migrate deploy` in `server/` with its URL):

```bash
ECE1724_INTEGRATION_TEST=1 DATABASE_URL=<throwaway database URL> npm run test:integration -w server
```

GitHub Actions (`.github/workflows/ci.yml`) runs all of these on every pull request and every push to `main`: server type-check, unit tests, integration test (against a fresh Postgres) and build, plus the frontend tests and build.

## Deployment Information

The application is not deployed; it runs locally as described in the Development Guide. Only file storage is in the cloud (DigitalOcean Spaces).

## AI Assistance & Verification (Summary)

We used AI to explore implementation options, draft parts of the backend and frontend, debug integration issues, and suggest tests. Our starting point was the team's chosen React/Express architecture, shared database and API contract. Generated suggestions had to fit those decisions and work with the other members' code.

One example was error handling: AI suggested centralized error handling with a nested `error` object, while Better Auth already used `{ "message": "...", "code": "..." }`. We retained the advice about consistent handling and stable codes, but adopted Better Auth’s existing format so the frontend would not need two error shapes. We checked the responses with curl and route tests. For real-time behavior, checking membership only when joining a room was insufficient after a member was removed; the delivered implementation explicitly revokes connected tabs and rechecks access before delivery.

Verification combines route and Socket.IO tests, reminder tests, frontend tests, and an integration suite using real Better Auth sessions and PostgreSQL. GitHub Actions runs these checks and both builds. Passing automated tests does not establish every external behavior: storage tests use a fake Spaces client, and a successful build alone does not prove browser CORS or the complete user flow. [ai-session.md](ai-session.md) records representative interactions, the decisions we made and the supporting checks.

## Individual Contributions

- **Muhammad Ozair:** Prepared the initial proposal draft and supporting documentation (#4, #9), then refined the reasoning, responsibilities and integration plan for submission (#16). Implemented the Socket.IO project-room foundation and integration with Express, Better Auth sessions and Prisma membership checks (#21). Built client refetch/reconnect handling, the reminder scheduler, upcoming endpoint and reminder-reset migration. Added tests for project isolation, unauthorized access, member removal, session expiry, rescheduling and offline recovery, including real-auth PostgreSQL integration. Documented the real-time event contract, setup and integration hooks. Maintained meeting transcripts, prepared and revised the presentation draft, and presented the introduction and advanced-features slides. Drafted the final report’s real-time feature, AI-use summary and representative AI interactions.
- **Hideki Hill:** Frontend UI `client`, socket.io integration, BetterAuth integration, and route integration. Designed the layout, structure, and user interface. Decided on shadcn/ui components and manually constructed components, and final layout and importing to Home.tsx. Wrote board, meetings, and tasks routes. Adapted socket.io live updates to pop-up notifications. Presented live demo during project presentation, recorded video demonstration of core and advanced features, and wrote User Guide section of final report. Finalized the motivation, problem statement, and project objectives.
- **Hira Irfan:** Database and file storage. Designed the eight app tables and their rules, and wrote the first Prisma migration that creates the full schema, including the hand-written `CHECK` constraint (#24). Wrote the OpenAPI contract for all routes and served it with Swagger UI at `/api/docs` (#25). Built the attachments feature end to end on the backend: upload-link, confirm, list, download and delete routes, the DigitalOcean Spaces integration with presigned URLs, file-cleanup helpers, and unit tests with a fake Spaces client (#31). Wrote the database, attachments and API contract parts of the proposal, and presented the data model and core workflow slides.
- **Son Tung Le:** Authentication, authorization and architecture. Wrote the proposal's architecture section and diagram (#7, #10, #11). Set up repository layout, Docker Postgres and the Express server with the shared error format (#17, #18, #20). Integrated Better Auth with Prisma (#19, #27), built the `requireAuth`, `requireMember` and `requireOwner` middleware and the project and member routes (#28, #30), and connected login to the frontend (#32). Structured the final report, synced the API contract and fixed the frontend tests (#38). Added Spaces cleanup on delete, integration tests for the access rules, the responsive header and the CI workflow (#39).

## Lessons Learned and Concluding Remarks

- **Agree on the contract first, then keep it in sync.** Writing `server/openapi.yaml` before the routes let four people build in parallel. It also drifted once the task, meeting and board routes changed shape, and nothing caught it until a manual check before submission. Next time we would check the contract against the routes in CI.
- **Small pull requests, verified as they land.** Each PR did one thing and came with `curl` checks or tests, which made reviews quick and kept `main` working. Adding CI earlier would have caught the stale frontend tests and the broken build on `main` sooner.
- **Feedback is cheapest at the proposal stage.** We addressed the TA's two edge cases, removed members and rescheduled reminders, during integration after the proposal feedback, and added tests to verify both behaviors.

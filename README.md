# Collaborative Project Management Hub

A lightweight project planner for small engineering and student teams: a shared calendar of tasks and meetings, a project board, and file attachments, with live updates for every member.

<!--
Final report for ECE1724 (due Dec 6, 11:59 PM). Limit: 5000 words for this file.
Each section has a "TODO (owner)" line with a word budget. Replace it with the real text, then
delete the TODO line. Before submitting, this must return nothing:  grep -n "TODO" README.md
-->

## Team Information

| Name | Student Number | Email |
| :-- | :-- | :-- |
| Muhammad Ozair | 1003330585 | m.ozair@mail.utoronto.ca |
| Hideki Hill | 1008436088 | hideki.hill@mail.utoronto.ca |
| Hira Irfan | 1008603370 | hira.irfan@mail.utoronto.ca |
| Son Tung Le | 1011809893 | sontung.le@mail.utoronto.ca |

> **TODO (everyone):** confirm your email is the one you check; it may be used for clarification requests.

## Video Demo

> **TODO (Muhammad):** link to the 2–5 minute video (YouTube, Dropbox or Google Drive, viewable without asking for access).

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

> **TODO (Son), ~500 words:**
> - Approach: separate React frontend and Express backend (Option B), and why (long-running server for Socket.IO; parallel work against a shared API contract).
> - Diagram from `docs/proposal.md` (text diagram, or an image stored in this repo).
> - One request end to end: session cookie → `requireAuth` → `requireMember` → Prisma → response → Socket.IO signal → other clients refetch.
> - Table: each required technology and where it is used.

| Layer | Technology |
| :-- | :-- |
| Frontend | React (Vite), TypeScript, Tailwind CSS, shadcn/ui, FullCalendar |
| Backend | Express 5, TypeScript, Better Auth, Socket.IO, zod |
| Database | PostgreSQL 16 (Docker), Prisma ORM with migrations |
| File storage | DigitalOcean Spaces (S3-compatible) with presigned URLs |
| API documentation | OpenAPI (`server/openapi.yaml`), served at `/api/docs` |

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

**Storage keys** look like `projects/<id>/meetings/<id>/<uuid>-<name>`. The random UUID prevents overwrites and guessing, and keeps each project's files under one prefix. Keys are never sent to the browser.

**Download** returns a 5-minute presigned URL after a fresh membership check, and the file saves under its original name. Only the uploader or the project owner can delete a file. **Deleting a project also deletes its files in Spaces.**

## Features

> **TODO (everyone, owner writes their own part), ~700 words.** For each feature: what it does, and which course requirement it meets.
> - Calendar, tasks and meetings, overlap warning (Hideki)
> - Project board with four sections; checkpoint progress from linked tasks (Hideki)
> - **Advanced feature 1: authentication and authorization (Son).** Better Auth email/password sessions; owner/member roles; 401 / 404 / 403 rules; last owner cannot leave (409).
> - **Advanced feature 2: real-time updates and reminders (Muhammad).** One Socket.IO room per project, change signals then refetch, removed members cut off, reminder pop-ups. Adapt `docs/realtime.md`.

- **Attachments on tasks and meetings (core requirement: file handling with cloud storage).** Members can attach notes, slides and other documents to any task or meeting, see each item's files newest first, download them, and delete their own files (owners can delete any). Files go directly from the browser to DigitalOcean Spaces using 5-minute presigned links, and the server confirms each upload against what actually arrived before saving it. The database links every file to exactly one task or meeting, so access follows project membership and files are removed with their project. All attachment routes are documented in the OpenAPI contract and covered by unit tests that use a fake Spaces client.

### Limitations

> **TODO (Son), ~100 words:** single server (no Redis), last save wins on concurrent edits, reminders only reach members who are online, no `.ics` import.

## User Guide ((incomplete))

> **TODO (Hideki), ~600 words with screenshots:** sign up and log in, create a project, add members, add a task or meeting, attach a file, use the board, see a live update in a second browser. Store screenshots under `docs/images/` and link them with relative paths so they show on GitHub.

- After launching both client and server with the npm run dev commands, localhost:5173 displays the login page
- Click sign up to create a new user and account, or log in with the existing credentials show below
![](docs/images/01-signup.png)
- Upon signing up with a new account, the authentication gate is passed, and the root URL displays the Home page with no projects (since the user is not yet authorized on any existing projects)
![](docs/images/02-landing.png)
- To create a new project, click the dropdown in the navigation menu at the upper lefthand corner of the window. A newly created project assigns the session user as the designated “owner” of the project, authorized with delete and edit permissions 
![](docs/images/03-createproject.png)
- Refresh the page or click the dropdown to navigate to the newly created project, and you are routed to projects/[id], clicking the dropdown again allows you to edit the current project
- To add a calendar event, right click the day that you want to add to. Select “meeting” or “task” and fill out the required details, optionally inviting members, associating board items, and attaching files
![](docs/images/04-projecthome.png)
![](docs/images/05-selecttime.png)
![](docs/images/06-addmembers.png)
![](docs/images/07-addfile.png)
- After saving the event, a pop-up will appear in the bottom righthand corner of the window for all members indicating that the calendar has updated
- To view the live pop-ups as another user, open an incognito tab and log in as another user, navigate to the same project, and make a change to the project
![](docs/images/08-seconduser.png)
![](docs/images/09-liveupdates.png)
- To edit the event, click it on the calendar and the sheet will open to edit the existing details. Click save to save the changes
- Navigate the board of items below the calendar, and add an item by filling the field at the bottom of each section
- Checkpoints are special board items: they can be associated with a task 
![](docs/images/10-boardtaskupdate.png)
- Creating a task follows the same method as creating a meeting, but with a single deadline time, no file attachments, and a status
- tasks may be assigned to a project member, and have status options, including todo, in progress, and complete 
![](docs/images/11-createtask.png)
![](docs/images/12-checkpointtask.png)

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

> **TODO (Son):** state "Credentials sent to TA" here once the two emails are sent.

### Database Initialization

```bash
npm run db:up                  # start Postgres in Docker
npm install                    # server dependencies (npm workspace)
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
npm run dev:client             # React on http://localhost:5173; /api and /socket.io are proxied to the server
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

> **TODO (everyone):** update this section if we deploy before Dec 6; otherwise delete this line.

## AI Assistance & Verification (Summary)

> **TODO (Muhammad), ~300 words:** where AI meaningfully helped, one representative mistake or limitation it had (details in `ai-session.md`), and how we checked correctness (unit and integration tests, curl checks, two-browser manual checks). Do not paste prompts here.

## Individual Contributions

> **TODO (each person writes their own), ~100 words each:** main areas and pull requests. This must match the Git history.

- **Muhammad Ozair:**
- **Hideki Hill:** Frontend UI `client`, socket.io integration, BetterAuth integration, and route integration. Designed the layout, structure, and user interface. Decided on shadcn/ui components and manually constructed components, and final layout and importing to Home.tsx. Wrote board, meetings, and tasks routes. Adapted socket.io live updates to pop-up notifications. Presented live demo during project presentation, recorded video demonstration of core and advanced features, and wrote User Guide section of final report. Finalized the motivation, problem statement, and project objectives.
- **Hira Irfan:** Database and file storage. Designed the eight app tables and their rules, and wrote the first Prisma migration that creates the full schema, including the hand-written `CHECK` constraint (#24). Wrote the OpenAPI contract for all routes and served it with Swagger UI at `/api/docs` (#25). Built the attachments feature end to end on the backend: upload-link, confirm, list, download and delete routes, the DigitalOcean Spaces integration with presigned URLs, file-cleanup helpers, and unit tests with a fake Spaces client (#31). Wrote the database, attachments and API contract parts of the proposal, and presented the data model and core workflow slides.
- **Son Tung Le:**

## Lessons Learned and Concluding Remarks

> **TODO (everyone), ~250 words:** what worked (shared API contract first, small PRs), what we would change, and final reflections.

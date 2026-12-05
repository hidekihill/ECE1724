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

> **TODO (Hideki), ~250 words:** the problem (deadlines, files and decisions spread across tools), who it is for, and why existing tools are too heavy for small teams. Adapt section 1 of `docs/proposal.md`.

## Objectives

> **TODO (Hideki), ~150 words:** what we set out to build and what a successful result looks like.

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

> **TODO (Hira), ~300 words:** the tables and how they link (reuse slide 3), and the rules the database enforces (unique memberships, allowed values, cascading deletes, attachment belongs to one task or one meeting).

### File Storage

> **TODO (Hira), ~200 words:** presigned upload and download flow, how a file row links to its task or meeting, type and size limits, and that deleting a project also deletes its files in Spaces.

## Features

> **TODO (everyone, owner writes their own part), ~700 words.** For each feature: what it does, and which course requirement it meets.
> - Calendar, tasks and meetings, overlap warning (Hideki)
> - Project board with four sections; checkpoint progress from linked tasks (Hideki)
> - Attachments on tasks and meetings (Hira)
> - **Advanced feature 1: authentication and authorization (Son).** Better Auth email/password sessions; owner/member roles; 401 / 404 / 403 rules; last owner cannot leave (409).
> - **Advanced feature 2: real-time updates and reminders (Muhammad).** One Socket.IO room per project, change signals then refetch, removed members cut off, reminder pop-ups. Adapt `docs/realtime.md`.

### Limitations

> **TODO (Son), ~100 words:** single server (no Redis), last save wins on concurrent edits, reminders only reach members who are online, no `.ics` import.

## User Guide

> **TODO (Hideki), ~600 words with screenshots:** sign up and log in, create a project, add members, add a task or meeting, attach a file, use the board, see a live update in a second browser. Store screenshots under `docs/images/` and link them with relative paths so they show on GitHub.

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

> **TODO (Hira):** confirm these steps on a fresh clone; mention `npm run db:psql` and `npx prisma studio` for inspecting data.

### Cloud Storage Configuration

> **TODO (Hira), ~120 words:** create the bucket (region `tor1`, file listing restricted), add the CORS rule (origin `http://localhost:5173`, methods `PUT` and `GET`), create a Spaces key, and fill the four `SPACES_*` variables.

### Local Development and Testing

```bash
npm run dev:server             # Express on http://localhost:3000 (API docs at /api/docs)

cd client
npm install
npm run dev                    # React on http://localhost:5173; /api and /socket.io are proxied to the server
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
- **Hideki Hill:**
- **Hira Irfan:**
- **Son Tung Le:**

## Lessons Learned and Concluding Remarks

> **TODO (everyone), ~250 words:** what worked (shared API contract first, small PRs), what we would change, and final reflections.

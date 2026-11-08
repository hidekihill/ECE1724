# Project Proposal - Collaborative Project Management Hub

**Prepared by:**
| Name | Student Number | Email |
| :--: | :---: | :--: |
| Muhammad Ozair | 1003330585 | m.ozair@mail.utoronto.ca |
| Hideki Hill | 1008436088 | hideki.hill@mail.utoronto.ca |
| Hira Irfan | 1008603370 | hira.irfan@mail.utoronto.ca |
| Son Tung Le | 1011809893 | sontung.le@mail.utoronto.ca |

---

## 1. Motivation

### Problem Statement
Engineering and student project teams frequently struggle with fragmented tooling. Deadlines are buried in course management portals like Quercus, file deliverables are scattered across cloud drives, and task assignment boards operate completely isolated from scheduling calendars and real-time team communication. This fragmentation forces continuous context-switching, leading to missed milestones, untracked asset changes, poor visibility of team progress, and overall inefficiency. Furthermore, teams lack a dedicated mechanism to maintain a clear audit trail of structural project decisions over time. Existing tools (e.g. GitHub, Microsoft Outlook) tend to have a plethora of features spanning different project needs; smaller teams and students may become overwhelmed by the number of advanced features and the question of whether to use them. A lean tool consisting of core scheduling, task, and decision-making features is needed for smaller teams and less complicated projects.

Collaboration continues to be fundamental to everyday professional work across industries, and learning to collaborate effectively through team projects at school is critical. Student teams should focus on learning how to collaborate without struggling to navigate advanced tools; a lightweight, core function-focused platform is ideal to support students in collaborative work. While inspired by our team's immediate workflow needs in ECE1724, the platform is designed to scale to general software development and cross-functional team project management.

### Target Users & Scope
- **Student Project Teams:** Core end-users needing an all-in-one workspace to coordinate deliverables, schedule meetings, log architecture decisions, and track tasks within tight term timelines.
- **Software & Engineering Teams:** Professional engineering groups who require a lightweight, stateful dashboard for tracking project checkpoints, decision logs, and shared documentation.


---

## 2. Objectives, Architecture, and Key Features

### Objectives
Our objective is to build a stateful, full-stack web application that unifies interactive calendar scheduling, structured project decision boards, cloud-backed documentation attachments, and real-time status updates across connected clients.

### Technical Stack & Architecture

#### Approach
Separate frontend and backend: React (Vite) runs in the browser and talks to Express through REST APIs.

Two reasons for this:
- **Real-time updates:** Socket.IO needs a long-running server holding open connections, which Express provides.
- **Parallel work:** once API contract is agreed and written down, frontend and backend members can build their parts separately without waiting on each other.

#### System Overview
```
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
#### Main Components
- **Frontend:** React, Tailwind CSS(with shadcn/ui) for styling and components. FullCalendar draws views and handles drag-to-reschedule; the layout is responsive with Tailwind.
- **Backend:** Express routes for projects, tasks, meetings, board items and attachments. Better Auth handles sign-up, login and sessions.
A Socket.IO server runs alongside the routes, socket handshake carries the same session cookie, and a reminder job runs every minute (node-cron)

| Core Technical Requirement | Where it is used |
|---|---|
| TypeScript | Frontend and backend code |
| React | Frontend app, FullCalendar |
| Tailwind + shadcn/ui | Styling, forms, dialogs, pop-ups |
| PostgreSQL | Relational app data through Prisma |
| Cloud storage | Task and meeting attachments in DigitalOcean Spaces |
| Express | REST API, auth, Socket.IO, reminder job |

#### Service Flows

##### Key Data
- **Live updates:** when a member edits a task, meeting or board item, backend saves it and sends a short "this changed" message to everyone viewing that project, using one Socket.IO room per project. Their frontend then reloads just that data. Sending only a signal keeps this simple.
- **Reminders:** every minute, reminder job finds meetings and deadlines starting soon that have not been reminded yet. It sends a pop-up to that project's room and marks them as reminded so they are not sent twice.
- **Access control:** every request checks `project_members`. This one check is reused in three places: API routes, file links, and joining a project's Socket.IO room. Owners can also manage members and delete project.

##### Trade-offs
- **One server, no Redis adapter.** Socket.IO rooms work within a single server, which is enough at our scale. Running several servers would need extra infrastructure, which is out of scope.
- **Last save wins.** If two people edit same item, the later save is kept, and live updates show both people result right away. Full live co-editing is out of scope.
- **Reminders are pop-ups only.** A member who is offline misses pop-up, but sees an "upcoming soon" list when they next open the app.

##### UI/UX
Calendar is the main view, with project board below it. Pop-ups appear in a corner of the screen. Layout uses responsive Tailwind classes so it works on laptops and phones.

##### File Storage
Files do not pass through our server. The server only hands out **temporary links** (presigned URLs), which are valid for a few minutes and work for one file.
1. **Upload:** backend checks user belongs to the project and file's type and size are allowed then return a link; if not, it rejects the request. Browser then sends the file straight to Spaces, then tells the backend it is done, and the backend saves a row in `attachments`.
2. **Download:** backend checks membership again and returns a download link.

DO Spaces must be set up to accept uploads from our frontend's address.

#### Database Design

All app data lives in PostgreSQL, managed with Prisma, and everyone runs the same database in Docker during development. User accounts, passwords and sessions are handled by Better Auth, which creates its own tables, and our tables link to its `user` table. Every item belongs to a project, so each team only sees its own data. Times are stored in UTC.

| Table | Keeps track of |
|---|---|
| projects | Description, start and end dates |
| project_members | Who is in each project, and their role (owner or member) |
| tasks | Title, deadline, status and when a reminder was sent |
| task_assignees | Who works on each task, since a task can be shared |
| meetings | Start and end times, and when a reminder was sent |
| meeting_attendees | Who attends each meeting, used to warn about overlaps |
| board_items | Board entries in four sections: objectives, decisions, checkpoints and open items |
| attachments | File details and where each file is stored |

A decision can point to the meeting where it was made, and a checkpoint's progress ("7 of 10 done") is counted from its linked tasks, so it is never out of date. Each attachment belongs to either one task or one meeting.

The database also blocks common mistakes: no duplicate members, attendees or assignees; only allowed values for roles, statuses and sections; no duplicate events when the same calendar file is imported twice; and deleting a project removes everything inside it.

#### API Contract

The frontend and backend communicate through a REST API under `/api` using JSON. Incoming data is validated before saving, and errors share one format. Requests follow the database's structure; for example, `GET /api/projects/:projectId/tasks` loads a project's tasks. We will document all requests with Swagger, so the frontend and backend can be built at the same time.

### Core Features
1. **Interactive Calendar & Task Manager:** Integrated view for tracking project deadlines and scheduling meetings with selected members, supporting daily/monthly toggle modes, date filtering, attendee overlap warnings, and deadline/meeting reminders.
2. **Structured Project Decision Board:** A structured project tracker divided into four core categories: *Objectives*, *Decisions*, *Checkpoints/Status*, and *Open Items*.
3. **Cloud Asset Attachments:** Direct file upload and linking to specific tasks or meetings, stored securely via DigitalOcean Spaces.

### Advanced Features
1. **User Authentication & Role-Based Access:** Email/password sessions with per-project owner/member roles (see Access control).
2. **Real-Time Live Synchronization (Socket.IO):** Live updates and deadline/meeting reminders, broadcast to one room per project (see Service Flows).
3. **[Stretch Goal] Structured File Processing (`.ics`):** Server-side parsing of uploaded `.ics` calendar files to automatically populate assignment deadlines directly into the shared project calendar.

### Scope and Feasibility
Existing libraries (FullCalendar, Socket.IO, Better Auth) will handle the hardest parts like calendar UI, auth and live connections.
Workload is split among 4 team members, and since `.ics` comes after our 2 required advanced features, it's a stretch goal which we can evaluate during mid-checkin.

---

## 3. Project Plan and Team Responsibilities

### Development Milestones
- **Phase 1 (Week 1):** Repository setup, PostgreSQL database schema modeling via Prisma, Docker local environment configuration, and DigitalOcean Spaces storage endpoint integration.
- **Phase 2 (Week 2):** Backend REST API endpoints, session authentication middleware, and baseline frontend calendar layout setup.
- **Phase 3 (Week 3):** Socket.IO integration for live project rooms, `.ics` file parsing micro-logic (if time permits), and Project Board state management.
- **Phase 4 (Week 4–5):** End-to-end integration, Tailwind CSS styling polish, edge-case testing, and final presentation preparation.

### In-Scope vs. Out-of-Scope
- **In-Scope:** All features in Section 2; `.ics` import is a stretch goal.
- **Out-of-Scope:** Live multi-user text co-editing, external Google/Outlook live API sync, per-user timezone conversions, and built-in video conferencing.

### Detailed Team Responsibilities
- **Hideki Hill:** Frontend calendar UI implementation, component layout design, frontend calendar framework integration, and project board UI.
- **Son Tung Le:** Backend authentication, session security middleware, system architecture coordination, and `.ics` parser implementation (stretch).
- **Hira Irfan:** Database schema design (Prisma/PostgreSQL), API contract specification, and DigitalOcean Spaces cloud backend integration.
- **Muhammad Ozair:** Real-time event architecture, Socket.IO room handling, live notification pop-ups, and project plan tracking.

---

**Integration and risks:** The Prisma schema and Swagger contract come first, so frontend and real-time work proceed in parallel; changes merge through reviewed PRs. Main risks: Socket.IO auth and .ics edge cases, hence .ics as a stretch goal.

## 4. Initial Team Reasoning and AI-Assisted Exploration

### 4.1 Initial Team Reasoning
- **Problem Framing:** Our initial idea came from coordinating our own course project: deadlines, tasks, files, and decisions were scattered across separate tools. We believed a shared calendar linked to a structured project board could give team members a clearer view of responsibilities and progress.
- **Initial Technical Hypotheses:** We proposed separate React and Express applications so members could develop features in parallel against a shared API contract. We initially considered authentication, real-time updates, and `.ics` processing as advanced features, but had not settled their relative priority.
- **Open Questions:** We questioned whether to target academic users or general project teams, how much implementation effort real-time synchronization would require compared with calendar-file processing, and how to divide overlapping frontend, API, database, and attachment work. Further questions included WebSockets versus SSE, consistency between drag-to-reschedule and live updates, and time-zone handling for `.ics` imports.

### 4.2 Exploration and Evaluation
- **Scope and Role Refinement:** Team discussions clarified that the application should support general project teams, so we replaced academic TA/Instructor roles with per-project Owner/Member permissions. We prioritized authentication and real-time synchronization for their collaboration value, moving `.ics` processing to a stretch goal to protect the core implementation within our remaining timeline.
- **AI-Assisted UI Exploration:** The team used Claude to turn a paper UI concept into a prototype, then reviewed whether its calendar and project-details layout supported the intended workflow. We found the direction useful, while noting that notifications were not demonstrated and attachments were placeholders. We treated it as a design reference rather than evidence of working functionality; API, storage, and real-time integration still required implementation and verification.

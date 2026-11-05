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

### Target Users & Scope
- **Student Project Teams:** Core end-users needing an all-in-one workspace to coordinate deliverables, schedule meetings, log architecture decisions, and track tasks within tight term timelines.
- **Software & Engineering Teams:** Professional engineering groups who require a lightweight, stateful dashboard for tracking project checkpoints, decision logs, and shared documentation.
- **Course Instructors & TAs:** Stakeholders who require transparent visibility into team progress, task distribution, and historical decision-making without needing access to private internal chats.

Collaboration continues to be a fundamental and everyday part of professional work, and learning to collaborate effectively through team projects at school is critical. Student teams should focus on learning how to do so without having to allocate significant time and energy to navigating advanced tools; a lightweight, core function-focused platform is ideal to support students in collaborative work. While inspired by our team's immediate workflow needs in ECE1724, the platform is designed to scale to general software development and cross-functional team project management.

---

## 2. Objectives, Architecture, and Key Features

### Objectives
The primary objective of the project is to build a stateful, full-stack web application that unifies interactive calendar scheduling, structured project decision boards, cloud-backed documentation attachments, and real-time status updates across connected clients.

### Technical Stack & Architecture 

#### Approach
React frontend (Vite) runs in the browser and talks to an Express backend through a REST API.

Two reasons for this:
- **Real-time updates:** Socket.IO needs a continuously running server and keeps live connection open to each browser. Express server does this directly.
- **Parallel work:** once API contract is agreed and written down, frontend and backend members can build their parts separately without waiting on each other.

#### System Overview
```
                  ┌──────────────────────────────┐
                  │   Browser: React frontend    │
                  │   Calendar · Board · Files   │
                  └──┬────────────┬───────────┬──┘
       REST API      │            │ Socket.IO │  upload/download
       (JSON)        │            │ (live)    │  using a temporary link
                     ▼            ▼           ▼
          ┌─────────────────────────┐   ┌──────────────────────┐
          │    Express backend      │   │  DigitalOcean Spaces │
          │  create temporary links │──►│   (file storage)     │
          │  Auth · REST · Socket.IO│   └──────────────────────┘
          │  Reminder jobs (1 min)  │   
          └───────────┬─────────────┘   
                      │ Prisma          
                      ▼
          ┌─────────────────────────┐
          │   PostgreSQL database   │
          └─────────────────────────┘
```
#### Main Components
- **Frontend:** React, Tailwind CSS(w/ shadcn/ui) for styling and components. FullCalendar draws views and handles drag-to-reschedule.
- **Backend:** Express routes for projects, tasks, meetings, board items and attachments. Better Auth handles sign-up, login and sessions. 
A Socket.IO server runs alongside the routes, socket handshake carries the same session cookie, and a reminder job runs every minute (node-cron)

| Requirement | Where it is used |
|---|---|
| TypeScript | All frontend and backend code; shared validation rules (zod) |
| React | Frontend app, FullCalendar |
| Tailwind + shadcn/ui | Styling, forms, dialogs, pop-ups |
| PostgreSQL | All app data, through Prisma |
| Cloud storage | Task and meeting attachments in DigitalOcean Spaces |
| Express | REST API, auth, Socket.IO, reminder job |

#### Service Flows

##### Key Data
- **Live updates:** when a member edits a task, meeting or board item, backend saves it and sends a short "this changed" message to everyone viewing that project, using one Socket.IO room per project. Their frontend then reloads just that data. 
Because server only signals what changed and doesn't send the data itself, this stays simple. 
- **Reminders:** every minute, reminder job finds meetings and deadlines starting soon that have not been reminded yet. It sends a pop-up to that project's room and marks them as reminded so they are not sent twice.
- **Access control:** every request checks `project_members`. This one check is reused in three places: API routes, file links, and joining a project's Socket.IO room. Owners can also manage members and delete project.

These come with some trade-offs:
- **One server, no Redis adapter** Socket.IO rooms work within a single server, which is enough at our scale. Running several servers would need extra infrastructure, which is out of scope.
- **Last save wins** If two people edit same item, the later save is kept, and live updates show both people result right away. Full live co-editing is out of scope.
- **Reminders are pop-ups only.** A member who is offline misses pop-up, but sees an "upcoming soon" list when they next open the app.

##### UI/UX
Calendar is the main view, with project board below it. Pop-ups appear in a corner of the screen. Layout uses responsive Tailwind classes so it works on laptops and phones.

##### File Storage
Files do not pass through our server. The server only hands out **temporary links** (presigned URLs), which are valid for a few minutes and work for one file.
1. **Upload:** frontend asks the backend for an upload link. the frontend asks the backend for an upload link. Backend checks that the user belongs to the project and file's type and size are allowed; if not, it rejects the request. Browser then sends the file straight to Spaces, then tells the backend it is done, and the backend saves a row in `attachments`.
2. **Download:** backend checks membership again and returns a download link. 

This keeps large files off our server. DO Spaces must be set up to accept uploads from our frontend's address.

#### Database Design

![Database diagram](docs/database/er_diagram.png)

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

A decision can point to the meeting where it was made, and a checkpoint's progress ("7 of 10 done") is counted from its linked tasks, so it is never out of date. Each attachment belongs to either one task or one meeting. A scheduled job sends reminders and records the time on the task or meeting, so nothing is reminded twice.

The database also blocks common mistakes: no duplicate members, attendees or assignees; only allowed values for roles, statuses and sections; no duplicate events when the same calendar file is imported twice; and deleting a project removes everything inside it. Table names are kept general, so the design works for any team, not just students.

#### API Contract

The frontend and backend communicate through a REST API under `/api` using JSON. A session cookie keeps users logged in, every request inside a project checks membership first, incoming data is validated before saving, and errors share one format. Requests follow the database's structure; for example, `GET /api/projects/:projectId/tasks` loads a project's tasks. We will document all requests with Swagger, so the frontend and backend can be built at the same time.

### Core Features
1. **Interactive Calendar & Task Manager:** Integrated view for tracking project deadlines and scheduling team syncs, supporting daily/monthly toggle modes and date filtering.
2. **Structured Project Decision Board:** A structured project tracker divided into four core categories: *Objectives*, *Decisions*, *Checkpoints/Status*, and *Open Items*.
3. **Cloud Asset Attachments:** Direct file upload and linking to specific tasks or meetings, stored securely via DigitalOcean Spaces.

### Advanced Features
1. **User Authentication & Role-Based Access:** Email/password session-based authentication distinguishing between Member and Owner roles to enforce project access rules.
2. **Real-Time Live Synchronization (Socket.IO):** Live updates and deadline/meeting reminders, broadcast to one room per project (see Service Flows).
3. **[Stretch Goal] Structured File Processing (`.ics`):** Server-side parsing of uploaded `.ics` calendar files to automatically populate assignment deadlines directly into the shared project calendar.

### Scope and Feasibility
Existing libraries (FullCalendar, Socket.IO, Better Auth) will handle the hardest parts like calendar UI, auth and live connections.
Workload is split among 4 team members, and since `.ics` comes after our 2 required advanced features, it's a stretch goal which we can
evaluate during mid-checkin.

---

## 3. Project Plan and Team Responsibilities

### Development Milestones
- **Phase 1 (Week 1):** Repository setup, PostgreSQL database schema modeling via Prisma, Docker local environment configuration, and DigitalOcean Spaces storage endpoint integration.
- **Phase 2 (Week 2):** Backend REST API endpoints, session authentication middleware, and baseline frontend calendar layout setup.
- **Phase 3 (Week 3):** Socket.IO integration for live project rooms, `.ics` file parsing micro-logic (if time permits), and Project Board state management.
- **Phase 4 (Week 4–5):** End-to-end integration, Tailwind CSS styling polish, edge-case testing, and final presentation preparation.

### In-Scope vs. Out-of-Scope
- **In-Scope:** Core calendar views, project decision board, role-based auth, Socket.IO live notifications, DigitalOcean file storage, and `.ics` file ingestion as stretch.
- **Out-of-Scope:** Live multi-user text co-editing, external Google/Outlook live API sync, per-user timezone conversions, and built-in video conferencing.

### Detailed Team Responsibilities
- **Hideki Hill:** Frontend calendar UI implementation, component layout design, and frontend calendar framework integration.
- **Son Tung Le:** Backend authentication, session security middleware, system architecture coordination, and `.ics` parser implementation (stretch).
- **Hira Irfan:** Database schema design (Prisma/PostgreSQL), API contract specification, and DigitalOcean Spaces cloud backend integration.
- **Muhammad Ozair:** Real-time event architecture, Socket.IO room handling, live notification pop-ups, and project plan tracking.

---

## 4. Team Reasoning and AI-Assisted Exploration

### 4.1 Initial Team Reasoning
- **Problem Framing:** We initially understood the problem to be the lack of a simple, yet fully-integrated project dashboard/home/landing for team members to convene, schedule, and divide work. We aim to solve this problem by building an application with a fast backend, and a simple frontend for clarity. Specifically, our solution is a collaborative workspace including a shared calendar, task assignment, file storage, decision tracing, and integration between all components.
- **Architecture Choice:** We selected a decoupled React + Express backend (Option B) rather than a monolithic full-stack framework. Decoupling ensures a clear separation of concerns via a well-defined API contract, giving us granular control over Socket.IO connection persistent rooms and server-side file handling.
- **Scope Discipline:** During team discussions, we explicitly prioritized core usability (task assignment, decision tracking, calendar synchronization) avoiding feature creep including live chat or video conferencing, ensuring high quality on selected deliverables.

### 4.2 AI-Assisted Exploration & Decisions
- **Real-Time Scaling Evaluation:** We consulted AI tools regarding WebSockets vs. Server-Sent Events (SSE) for multi-user project boards. The AI initially suggested incorporating Redis for pub/sub message distribution across socket instances.
- **Team Verification & Decision:** After evaluating our single-instance deployment model on DigitalOcean, the team decided against adding Redis to avoid unnecessary architectural overhead. Native Socket.IO room broadcasting directly coupled with Express satisfies all low-latency synchronization requirements for our target project scale.

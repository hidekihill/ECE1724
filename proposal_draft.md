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

### Technical Stack & Architecture (Option B: Decoupled Frontend & Backend)
- **Frontend:** React (TypeScript) with Tailwind CSS, leveraging modular UI component structures and external calendar rendering frameworks.
- **Backend:** Node.js with Express.js (TypeScript) implementing a RESTful API layer for core CRUD operations alongside Socket.IO for event-driven real-time updates.
- **Database & ORM:** PostgreSQL managed via Prisma ORM for relational schema integrity across users, projects, tasks, meetings, and file metadata.
- **Cloud Storage:** DigitalOcean Spaces (S3-compatible object storage) for hosting shared task attachments, slide decks, and project assets.

### Core Features
1. **Interactive Calendar & Task Manager:** Integrated view for tracking project deadlines and scheduling team syncs, supporting daily/monthly toggle modes and date filtering.
2. **Structured Project Decision Board:** A structured project tracker divided into four core categories: *Objectives*, *Decisions*, *Checkpoints/Status*, and *Open Items*.
3. **Cloud Asset Attachments:** Direct file upload and linking to specific tasks or meetings, stored securely via DigitalOcean Spaces.

### Advanced Features
1. **User Authentication & Role-Based Access:** Email/password session-based authentication distinguishing between Member, TA, and Instructor roles to enforce project access rules.
2. **Real-Time Live Synchronization (Socket.IO):** Event broadcasting scoped per project room, ensuring live updates for task changes, file attachments, and status modifications across active user sessions.
3. **Structured File Processing (`.ics` Calendar Parser):** Server-side parsing of uploaded `.ics` calendar files to automatically populate assignment deadlines directly into the shared project calendar.

---

## 3. Project Plan and Team Responsibilities

### Development Milestones
- **Phase 1 (Week 1):** Repository setup, PostgreSQL database schema modeling via Prisma, Docker local environment configuration, and DigitalOcean Spaces storage endpoint integration.
- **Phase 2 (Week 2):** Backend REST API endpoints, session authentication middleware, and baseline frontend calendar layout setup.
- **Phase 3 (Week 3):** Socket.IO integration for live project rooms, `.ics` file parsing micro-logic, and Project Board state management.
- **Phase 4 (Week 4–5):** End-to-end integration, Tailwind CSS styling polish, edge-case testing, and final presentation preparation.

### In-Scope vs. Out-of-Scope
- **In-Scope:** Core calendar views, project decision board, role-based auth, Socket.IO live notifications, DigitalOcean file storage, and `.ics` file ingestion.
- **Out-of-Scope:** Live multi-user text co-editing, external Google/Outlook live API sync, per-user timezone conversions, and built-in video conferencing.

### Detailed Team Responsibilities
- **Hideki Hill:** Frontend calendar UI implementation, component layout design, and frontend calendar framework integration.
- **Son Tung Le:** Backend authentication, session security middleware, system architecture coordination, and `.ics` parser implementation.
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

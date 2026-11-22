# Real-time updates and reminders

## Implemented

Express and Socket.IO share one HTTP server. Better Auth validates the handshake cookie and Prisma checks `projectMember`. The production server uses the real adapters in `server/src/realtime/access.ts`; no test identities or auth bypasses are installed.

Project/member mutations publish after successful database writes. Removing a member immediately notifies and removes all their connected tabs from the project room. Project deletion sends both `project:deleted` (the API contract) and an access-revoked notice. Delivery also rechecks session/membership as a safety net against expiration or changes outside the member route. Access lookup failure stops delivery and explicitly tells the client to rejoin after recovery.

React joins the selected project, refetches affected resources, rejoins/refetches after reconnects, coalesces event bursts, clears old project data on removal/switch, and renders accessible dismissible reminder pop-ups. Calendar and board receive refetched snapshots. The upcoming list refreshes every minute and on reconnect; it uses current dates independently of reminder state.

## Run locally

From the repo root, install the two dependency sets:

```powershell
npm install
npm install --prefix client
# Configure the existing .env database and Better Auth settings first.
npm run db:generate -w server
npm exec -w server -- prisma migrate deploy
npm run dev:server
```

In another terminal:

```powershell
npm run dev --prefix client
```

Use `CLIENT_URL=http://localhost:5173` (or the exact actual browser origin) and a strong `BETTER_AUTH_SECRET`. Vite proxies REST and Socket.IO, carrying the same session cookie. Production hosting also needs WebSocket proxy support. DigitalOcean Spaces is not needed to run the real-time server.

## Reminder policy and TA feedback

- One single-server scheduler checks every minute, with `REMINDER_LEAD_MINUTES=15` by default.
- It selects future meetings and incomplete tasks inside the lead window. Past items and completed tasks are excluded.
- An atomic claim matches the item ID, scheduled time, and null `remindedAt`. Overlapping ticks are suppressed. A changed/deleted/completed candidate cannot be claimed using an old snapshot.
- Migration `20261122000000_reminder_reschedule` resets `reminded_at` when a task deadline or meeting start time actually changes. Changing only the title or meeting end does not reset it. Thus moving an already-reminded meeting later permits one new reminder at its new time.
- A thrown delivery error releases the matching claim for retry. No clients online is not an error: pop-ups are not queued or replayed. Offline members see the latest calendar and upcoming list on return.
- This favors at-most-once attempts: a process crash after claiming can lose a pop-up. Exactly-once durable notification delivery is out of scope; REST remains the source of truth.

## Event contract

`server/src/realtime/events.ts` is shared as a type-only import with React.

| Event | Direction | Payload |
|---|---|---|
| `project:join` | Client to server | Positive integer project ID; acknowledgement `{ ok, error? }` |
| `project:leave` | Client to server | Project ID; same acknowledgement |
| `project:changed` | Server to client | `{ projectId, resource }` |
| `project:reminder` | Server to client | `{ projectId, kind, itemId, title, startsAt, endsAt? }` |
| `project:access-revoked` | Server to client | `{ projectId, reason: removed/deleted/unavailable }` |
| `project:deleted` | Server to client | `{ projectId }` |

Resources: `project`, `members`, `tasks`, `meetings`, `board`, `attachments`.

## Hooks for teammates

The HTTP-server factory puts the publisher in `app.locals.realtime`. Existing project/member routes use `realtimeFor(req)` from `server/src/realtime/publisher.ts`. Other routes should call the same helper after their write or transaction succeeds:

```ts
await realtimeFor(req).publishChange({ projectId, resource: "tasks" });
```

Use `meetings`, `board`, or `attachments` for the corresponding mutation. Never publish before a commit or on a failed write. The reschedule trigger is automatic once migrated; no custom route reset is required. Keep membership checks on REST reads and writes.

Task/meeting/board routes are not yet on main; Spaces attachments are in a separate PR. Their owners still need to install these publishing calls. Calendar saves/drag-reschedules use the documented REST paths and revert/show an error if unavailable; they no longer pretend to persist local-only edits. The upcoming endpoint supplies near-term calendar data until full calendar reads are available. Login/sign-up form wiring remains Hideki's existing TODO. Project selection uses the real project list; create projects through the existing API until a project-management UI is supplied.

## Checks

```powershell
npm run typecheck -w server
npm test -w server
npm run build -w server
npm test --prefix client
npm run build --prefix client
npm run lint --prefix client
```

Server tests exercise actual Socket.IO clients with test-only access fixtures and PostgreSQL-compatible PGlite tests of the migration and scheduler. Frontend tests cover reconnect/refetch, coalescing, cleanup, revocation, and updated calendar data.

The optional real PostgreSQL suite also verifies Better Auth signup, actual session cookies, Prisma project/member routes, broadcasts, removal, scheduler queries, both migrations, rescheduling and offline recovery. Use ONLY a disposable migrated database: it creates test users and data. Set `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_URL`, and `ECE1724_INTEGRATION_TEST=1`, then run `npm run test:integration -w server`.

## Team demo

1. Authenticate two users and add both to a project through the existing member route.
2. Select that project in two browsers; both show Live.
3. Patch the project name or membership; both refetch without reload.
4. Remove a member: their selected project clears and future reminders stop.
5. Create an upcoming item through the calendar APIs once merged; its pop-up appears once.
6. Move its start later: the database resets reminder state and the new time can remind again.
7. Disconnect one client during these changes; reconnect and confirm current calendar/upcoming data.

No live DigitalOcean access or production database changes are required for the automated tests.

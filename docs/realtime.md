# Real-time integration

## Implemented foundation

The Express app and Socket.IO share one HTTP server (`server/src/httpServer.ts`).
Events are TypeScript types in `server/src/realtime/events.ts`. This is a single-server design without Redis, matching the proposal.

The default entry point deliberately rejects all socket authentication until the real adapters are supplied. REST `/api/health` still works. There are no client-provided user IDs or production fake sessions.

## Connect authentication and membership

Replace the two deny-all functions in `server/src/index.ts` with:

- `getUserId(request)`: look up the Better Auth session using the request headers/cookie; return its user ID or null. Validate expiration using Better Auth, not by trusting the cookie text.
- `isProjectMember(userId, projectId)`: query the application membership table using Prisma; return true only for an existing membership.

These lookups run at room join and again before event delivery. Removed members and expired sessions cannot keep receiving data merely because they joined earlier. Lookup failure suppresses delivery and removes the socket from the room. This favors isolation over delivery guarantees at our small project scale.

`FRONTEND_ORIGIN` contains exact allowed browser origins. Both polling CORS and the WebSocket handshake enforce it. Native clients without Origin still require a real session.

## Event contract

| Direction | Event | Payload/result |
|---|---|---|
| Browser to server | `project:join` | Positive integer project ID; acknowledgement `{ ok: true }` or `{ ok: false, error }` |
| Browser to server | `project:leave` | Same project ID and acknowledgement shape |
| Server to browser | `project:changed` | `{ projectId, resource }`; resource is tasks, meetings, board, or attachments |
| Server to browser | `project:reminder` | `{ projectId, kind, itemId, title, startsAt }`; kind is task or meeting; startsAt is UTC ISO |

Clients cannot publish these server events to other clients. An invalid join returns INVALID_PROJECT; denied access returns FORBIDDEN; failed access lookup returns UNAVAILABLE. Connections without sessions fail with UNAUTHENTICATED.

## Connect REST mutations

Pass the returned `realtime` publisher to the relevant routers/services. After the database transaction succeeds:

```ts
await realtime.publishChange({ projectId, resource: "tasks" });
```

Use the matching resource for meeting, board, and attachment writes. Do not broadcast failed writes or publish inside an uncommitted transaction. The signal carries no record contents; the client refetches through authorized REST routes.

## Connect React

Install `socket.io-client` in the frontend workspace when it exists (the current dependency is test-only in server). Use cookie credentials with `withCredentials: true`.

- Register listeners inside an effect and remove the exact listeners on cleanup.
- Join the selected project and wait for a successful acknowledgement before treating subscriptions as ready.
- On every connection/reconnection, rejoin and refetch current REST data. Room membership does not survive a disconnect; events are not persisted or replayed.
- Refetch the indicated resource on `project:changed`.
- Render `project:reminder` using the application's notification component.
- Leave the previous project when switching; ignore stale events/refetch responses for an inactive project.
- If access checks fail during an outage, reconnect/rejoin after recovery and refetch.

## Remaining implementation

Authentication adapters, application Prisma queries, mutation call sites, the React subscription/pop-ups, and the scheduled reminder job are not implemented here. `publishReminder` is only the delivery mechanism. The job still needs an agreed lead time, a query for upcoming unreminded tasks/meetings, and persisted `reminded_at` handling. Offline users recover calendar data through REST; missed pop-ups are not replayed.

## Verification

From the repository root:

```powershell
npm run typecheck -w server
npm test -w server
npm run build -w server
```

Tests use real HTTP and Socket.IO clients on an ephemeral localhost port. Fake cookie sessions and membership records exist only in tests. They cover health, denied sessions/origins, malformed and non-member joins, two-client delivery, project isolation, reminders, leave/reconnect, revoked membership/session, and membership lookup failure.

# Representative AI Interactions

This record focuses on AI assistance that affected implementation or technical decisions.

## 1. Reusing REST authorization for live updates

### Prompt
How should live updates fit into our existing React/Express application while building on the backend and frontend patterns covered in the assignments? The team has already chosen PostgreSQL/Prisma and project-scoped access, so the integration needs to reuse those decisions.

### AI Response

The simplest way to reuse your existing decisions is to treat the real-time layer as a notification channel, not a second API.

**Core idea:** keep all writes and reads on your REST routes. After a successful write, the server emits a small event such as `{ resource: "task", id, projectId, action: "updated" }`. Clients that receive it refetch through the normal authenticated endpoint. Your validation, Prisma queries, and project-scoped authorization stay in one place.

**Why this fits your setup**
- **Authorization isn't duplicated.** If sockets carried data, you'd need a second copy of the project-membership rules. REST still checks access on every refetch. Project outsiders receive 404; members attempting owner-only actions receive 403.
- **PostgreSQL stays the source of truth.** A client that reconnects after being offline just refetches. You don't need replay logic.
- **Payloads stay small.** Avoid full record contents in change events. Identifiers and activity can still reveal metadata, so room access and event delivery must remain authorized.

**Server wiring**
1. Authenticate at the Socket.IO handshake using the same session mechanism as your REST routes.
2. On `join`, verify project membership with the same membership policy your REST middleware uses, then add the socket to a `project:<id>` room.
3. Emit to the room only after the database write has committed, not before.

```ts
// Emit a change signal after a successful write (call from the REST route)
export function notifyChange(io: Server, projectId: string, resource: string, id: string, action: string) {
  // Keep change payloads small; identifiers still require project authorization
  io.to(`project:${projectId}`).emit("change", { resource, id, action });
}
```

**Client wiring**
- On `change`, invalidate the relevant query (React Query or your fetch layer) so it refetches.
- Debounce or batch events that arrive close together, so a burst of edits triggers one refetch.
- On reconnect, refetch the visible data.

**Tradeoffs**
- You pay extra HTTP requests compared with pushing data over the socket. For a project-management-scale app that's usually fine.
- Events are a hint, not a guarantee. A missed event can leave the view stale until the next successful refetch, such as after reconnecting or reloading.

**Things to test**
- Joining a project room you aren't a member of is rejected.
- Malformed join payloads don't crash the server.
- Events for project A never reach project B's clients.
- Disconnect and reconnect behavior on both sides.

### What we did with it
We kept writes and record retrieval in REST because those routes already handled validation and authorization. Moving those operations into sockets would duplicate logic and create another place where permission checks could become inconsistent.

We chose small change signals followed by refetching. Our event is `project:changed` with `{ projectId, resource }`, rather than the illustrative item/action payload above. This adds HTTP requests, but keeps PostgreSQL as the source of truth and lets reconnecting clients recover the latest state. We grouped closely spaced signals to reduce unnecessary requests. Reminder events separately carry titles and scheduled times for their pop-ups.

### Verification
We checked the implementation against our access rules rather than treating working pop-ups as sufficient. Tests cover unauthorized joins, malformed requests, project isolation and connection lifecycle, alongside frontend reconnect/refetch behavior and real-auth PostgreSQL integration. Test identities remain separate from the production access adapter.

---

## 2. Evaluating member removal and reminder rescheduling after TA feedback

### Prompt
Review our real-time design against two concerns raised by the TA: a member being removed while connected, and a meeting being rescheduled after its reminder was sent. Where could our current access checks and reminder state become inconsistent? Suggest edge cases we should test, including multiple open tabs and offline users, and explain the tradeoffs.

### AI Response

Both concerns come from the same issue: state that was true when something was set up can change afterward.

### Concern 1: member removed while connected

**Where it breaks:** if membership is checked only when the socket joins the project room, a removed user keeps receiving events until they disconnect. Even signal-only events can reveal project activity or identifiers; reminder payloads can also contain a title and scheduled time.

**Complementary safeguards:**
1. **Actively evict on removal.** When the removal route succeeds, find all sockets for that user in that project room and remove them from it (`socketsLeave` or an equivalent), then notify them.
2. **Recheck before delivery.** Before sending an event, verify the session is still valid and the user is still a member. This catches removals made outside your normal route, such as a direct database edit, and expired sessions.
3. **Fail closed.** If the membership lookup errors, don't deliver.

**Tradeoff:** rechecking per event costs a database query per recipient. You can cache briefly (a few seconds) to cut load, but then there's a small window where a removed user still receives events. Decide which risk you prefer.

**Suggested test cases**
- User with three open tabs is removed: all three stop receiving events.
- User removed while one tab is disconnected, then reconnects: the rejoin is refused.
- Session expires mid-connection.
- Removal done directly in the database, bypassing the route.
- Removed user tries to rejoin with a stale client state.
- Membership lookup throws: no event delivered.

### Concern 2: reminder after reschedule

**Where it breaks:** if you track "reminder sent" with a flag or timestamp, rescheduling a meeting to a later time leaves the flag set, so the new time never triggers a reminder. The reverse problem is a scheduler sending duplicates when two workers or two ticks pick up the same item.

**Fixes**
- **Prevent duplicates with an atomic claim.** Use a conditional update such as `UPDATE ... SET reminded_at = now() WHERE id = $1 AND reminded_at IS NULL RETURNING id`. Only the process that gets a row back sends the reminder.
- **Reset when the relevant time changes.** Clear `reminded_at` when the meeting start or task deadline changes, ideally in a database trigger so it applies to every code path, not just your routes. Don't reset it for edits that don't change timing, like titles or a meeting's end time.
- **Don't tie the schedule view to reminder state.** The upcoming list should read from the meetings and tasks themselves, so offline users and reconnecting clients see current data regardless of whether a pop-up fired.

**Tradeoff:** claiming before sending means a crash between the claim and the send loses that reminder. The alternative, sending first and marking afterward, risks duplicates. For pop-up reminders, at-most-once is usually the better failure mode. Document it as a known limitation rather than implying guaranteed delivery.

**Edge cases to test**
- Reschedule after the reminder fired: a new reminder is allowed.
- Reschedule before it fired: still only one reminder.
- Title-only edit: no new reminder.
- Two concurrent scheduler ticks: exactly one sends.
- User offline at fire time: sees the correct upcoming list on return, with no replayed pop-ups.
- Deadline moved earlier but still in the future and inside the lead window: it can be claimed on the next check. If moved into the past, it is excluded; missed pop-ups are not replayed.

### What we did with it
We treated membership as something that can change during a connection, not a permission granted permanently at join time. Explicit removal clears the user's tabs promptly, while checks before delivery also catch expired sessions or membership changes made outside the normal route. Failed lookups stop delivery rather than assume access.

We decided that changing a meeting start or task deadline should allow a new reminder, but editing a title or meeting end should not. We put the reset in a database trigger so the rule also applies to changes outside our routes. We kept the upcoming list independent of reminder state so offline users still see the current schedule. The actual database claim also matches the scheduled time, and checks task completion where applicable, so a candidate selected before a reschedule cannot claim a reminder for an outdated schedule.

### Verification
The automated removal test uses two open tabs and checks that both are revoked. Other Socket.IO tests cover session expiry, denied rejoining and membership-lookup failures in `server/tests/realtime.test.ts`. Reminder tests cover rescheduling after delivery, title-only edits, duplicate prevention and releasing a claim after a delivery failure in `server/tests/reminders.test.ts`. The real-auth PostgreSQL suite in `server/integration/live.test.ts` verifies offline schedule recovery. The suggested cases above are a broader checklist: separate tests for three tabs, meeting-end-only edits, rescheduling before the first reminder and moving a deadline into the past are not claimed here.

**Known limitation:** a crash after claiming a reminder can lose its pop-up, so this is not guaranteed durable delivery.

---

## 3. Making Express errors consistent with Better Auth

### Prompt
What error-response format should our Express routes use so the frontend can handle failures consistently across the application?

### AI Response

Pick one JSON shape, use it for every error, and produce it from a single error-handling middleware so routes can't drift from it.

**A good default shape**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Title is required",
    "details": [{ "field": "title", "issue": "required" }]
  }
}
```

- **`code`** is a stable machine-readable string the frontend can branch on (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`). Don't make the frontend parse message text.
- **`message`** is human-readable and safe to show to the user.
- **`details`** is optional, mainly for field-level validation errors so forms can highlight specific inputs.
- Use correct HTTP status codes alongside the body: 400 validation, 401 unauthenticated, 403 unauthorized, 404 not found, 409 conflict, 500 unexpected.

**Implementation sketch**

```ts
// Central error-handling middleware: must be registered last, with four arguments
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  // Use the status set on the error, defaulting to 500 for unexpected failures
  const status = err.status ?? 500;
  // Fall back to a generic code derived from the status if none was provided
  const code = err.code ?? defaultCodeFor(status);
  // Don't leak internal messages for 500s
  const message = status === 500 ? "Internal server error" : err.message;
  res.status(status).json({ error: { code, message, details: err.details } });
});
```

**Other considerations**
- **Match third-party libraries.** If an auth library or similar returns errors in its own shape, it's usually cheaper to adopt that shape across your app than to maintain two formats and two frontend handlers.
- **Standards option:** RFC 9457 "problem details" (`application/problem+json`) is a formal alternative if you want a standard. For a course project, a simple custom shape is fine as long as it's consistent.
- **Frontend:** write one function that converts any failed response into a typed error object, and use it in all API calls.
- **Document it** in your OpenAPI spec as a shared error schema, and add route tests that assert the body, not just the status code.

### What we did with it
We retained the advice to centralize error handling, use stable codes and match third-party libraries, but did not adopt the suggested nested `error` envelope. Instead, we used Better Auth's existing flat `{ "message": "...", "code": "..." }` shape so the frontend has one consistent interface. We updated `server/src/middleware/errorHandler.ts` with default codes per status, such as `UNAUTHORIZED` and `FORBIDDEN`, and aligned the OpenAPI error schema.

### Verification
curl checks and route tests that assert the error body. The delivered error handler, `server/openapi.yaml` and assertions in `server/tests/projects.test.ts` provide repository evidence of the chosen format.

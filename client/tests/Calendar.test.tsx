// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import Calendar from "../src/components/calendar/Calendar";
import type { ProjectSnapshot } from "../src/realtime/ProjectLive";
vi.mock("../src/components/event-calendar", () => ({ EventCalendar: ({ events }: { events: { id: string; title: string; start: Date }[] }) => <ul>{events.map((event) => <li key={event.id}>{event.title} {event.start.toISOString()}</li>)}</ul> }));
vi.mock("../src/components/calendar/AddEvent", () => ({ default: () => null }));
vi.mock("../src/components/calendar/AddTask", () => ({ default: () => null }));
afterEach(cleanup);
test("calendar follows refetched and rescheduled records, including offline upcoming data", () => {
  const initial: ProjectSnapshot = { projectId: 1, resources: {}, upcoming: [{ projectId: 1, itemId: 3, kind: "meeting", title: "Sync", startsAt: "2026-11-22T12:00:00Z", endsAt: "2026-11-22T13:00:00Z" }] };
  const view = render(<Calendar snapshot={initial} />);
  expect(screen.getByText(/Sync 2026-11-22T12/)).toBeTruthy();
  view.rerender(<Calendar snapshot={{ ...initial, resources: { meetings: [{ id: 3, title: "Moved", startTime: "2026-11-22T14:00:00Z", endTime: "2026-11-22T15:00:00Z" }] } }} />);
  expect(screen.queryByText(/Sync 2026/)).toBeNull();
  expect(screen.getByText(/Moved 2026-11-22T14/)).toBeTruthy();
  view.rerender(<Calendar snapshot={{ projectId: null, resources: {}, upcoming: [] }} />);
  expect(screen.queryByText(/Moved/)).toBeNull();
});

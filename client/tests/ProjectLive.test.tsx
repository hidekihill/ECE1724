// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import ProjectLive from "../src/realtime/ProjectLive";
const callbacks = vi.hoisted(() => ({ refresh: (_resource: string) => {}, revoked: () => {} }));
vi.mock("../src/realtime/useProjectLive", () => ({ useProjectLive: (_id: number | null, refresh: (resource: string) => void, revoked: () => void) => {
  callbacks.refresh = refresh; callbacks.revoked = revoked;
  return { status: "Live", reminders: [], dismiss: () => {} };
} }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
test("upcoming data refreshes independently of missing routes and clears after revocation", async () => {
  const onSnapshot = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async (path: string) => {
    let data: unknown;
    if (path === "/api/projects") data = [{ id: 1, name: "Demo" }];
    else if (path === "/api/projects/1") data = { id: 1, name: "Demo" };
    else if (path.endsWith("/members")) data = [{ id: 1, name: "Alice" }];
    else if (path.endsWith("/upcoming")) data = [{ projectId: 1, itemId: 3, kind: "meeting", title: "Upcoming sync", startsAt: "2026-11-22T14:00:00Z" }];
    else return new Response("{}", { status: 404 });
    return new Response(JSON.stringify(data), { status: 200 });
  }));
  render(<ProjectLive onSnapshot={onSnapshot} />);
  await screen.findByRole("option", { name: "Demo" });
  fireEvent.change(screen.getByLabelText("Project"), { target: { value: "1" } });
  act(() => callbacks.refresh("all"));
  await screen.findByText(/Upcoming sync/);
  await waitFor(() => expect(onSnapshot.mock.calls.at(-1)?.[0].upcoming).toHaveLength(1));
  act(() => callbacks.revoked());
  await waitFor(() => expect(onSnapshot.mock.calls.at(-1)?.[0]).toEqual({ projectId: null, resources: {}, upcoming: [] }));
  expect(screen.queryByText(/Upcoming sync/)).toBeNull();
});

// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useProjectLive } from "../src/realtime/useProjectLive";
const fixture = vi.hoisted(() => ({ sockets: [] as Array<{ fire: (event: string, payload?: unknown) => void; disconnect: ReturnType<typeof vi.fn>; emit: ReturnType<typeof vi.fn> }> }));
vi.mock("socket.io-client", () => ({ io: () => {
  const listeners = new Map<string, Set<(payload?: unknown) => void>>();
  const socket = {
    on: (event: string, callback: (payload?: unknown) => void) => { if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event)!.add(callback); },
    off: (event: string, callback: (payload?: unknown) => void) => { listeners.get(event)?.delete(callback); },
    fire: (event: string, payload?: unknown) => { listeners.get(event)?.forEach((callback) => callback(payload)); },
    connect: vi.fn(), disconnect: vi.fn(),
    emit: vi.fn((event: string, _id: number, callback: (error: null, result: { ok: boolean }) => void) => { if (event === "project:join") callback(null, { ok: true }); }),
    timeout: () => socket,
  };
  fixture.sockets.push(socket);
  return socket;
} }));
beforeEach(() => { vi.useFakeTimers(); fixture.sockets.length = 0; });
afterEach(() => { cleanup(); vi.useRealTimers(); });
test("reconnect refetches all data; bursts coalesce; project changes clean up", () => {
  const refresh = vi.fn(); const revoked = vi.fn();
  const { result, rerender } = renderHook(({ id }) => useProjectLive(id, refresh, revoked), { initialProps: { id: 1 } });
  const first = fixture.sockets[0];
  act(() => { first.fire("connect"); vi.advanceTimersByTime(100); });
  expect(result.current.status).toBe("Live");
  expect(refresh).toHaveBeenLastCalledWith("all");
  refresh.mockClear();
  act(() => { for (let i = 0; i < 5; i++) first.fire("project:changed", { projectId: 1, resource: "tasks" }); vi.advanceTimersByTime(100); });
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledWith("tasks");
  act(() => { first.fire("disconnect"); });
  expect(result.current.status).toBe("Reconnecting…");
  act(() => { first.fire("connect"); vi.advanceTimersByTime(100); });
  expect(refresh).toHaveBeenLastCalledWith("all");
  rerender({ id: 2 });
  expect(first.disconnect).toHaveBeenCalled();
  refresh.mockClear();
  act(() => { first.fire("project:changed", { projectId: 1, resource: "tasks" }); vi.advanceTimersByTime(100); });
  expect(refresh).not.toHaveBeenCalled();
});
test("reminders deduplicate by item and clear on removal; outages rejoin", () => {
  const revoked = vi.fn();
  const { result } = renderHook(() => useProjectLive(1, vi.fn(), revoked));
  const socket = fixture.sockets[0];
  const reminder = { projectId: 1, kind: "meeting", itemId: 2, title: "Sync", startsAt: "2026-11-22T12:00:00Z" };
  act(() => { socket.fire("project:reminder", reminder); socket.fire("project:reminder", reminder); });
  expect(result.current.reminders).toHaveLength(1);
  act(() => { socket.fire("project:changed", { projectId: 1, resource: "meetings" }); });
  expect(result.current.reminders).toHaveLength(0);
  act(() => { socket.fire("project:reminder", reminder); });
  act(() => { socket.fire("project:access-revoked", { projectId: 1, reason: "unavailable" }); vi.advanceTimersByTime(3000); });
  expect(socket.emit).toHaveBeenCalledWith("project:join", 1, expect.any(Function));
  act(() => { socket.fire("project:access-revoked", { projectId: 1, reason: "removed" }); });
  expect(revoked).toHaveBeenCalledTimes(1);
  expect(result.current.reminders).toHaveLength(0);
});

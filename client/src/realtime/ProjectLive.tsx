import { useCallback, useEffect, useRef, useState } from "react";
import { useProjectLive, type RefreshResource } from "./useProjectLive";
import type { Reminder } from "../../../server/src/realtime/events";

export type SharedItem = { id: number; title?: string; text?: string; name?: string; section?: string; deadline?: string; startTime?: string; endTime?: string; description?: string | null; attendeeIds?: string[]; assigneeIds?: string[]; checkpointId?: number | null; boardItemIds?: number[]; taskCount?: number };
export type ProjectSnapshot = { projectId: number | null; resources: Record<string, SharedItem[]>; upcoming: Reminder[] };

export default function ProjectLive({
  onSnapshot,
  onConnectionChange,
}: {
  onSnapshot: (snapshot: ProjectSnapshot) => void;
  onConnectionChange?: (status: string, message: string) => void;
}) {
  const [projectId, setProjectId] = useState<number | null>(() => {
    const match = window.location.pathname.match(/^\/projects\/(\d+)\/?$/);
    return match ? Number(match[1]) : null;
  });
  const [upcoming, setUpcoming] = useState<Reminder[]>([]);
  const [resources, setResources] = useState<Record<string, SharedItem[]>>({});
  const [message, setMessage] = useState("");
  const active = useRef(projectId);
  const controllers = useRef(new Map<string, AbortController>());
  const reset = useCallback(() => {
    controllers.current.forEach((controller) => controller.abort());
    controllers.current.clear();
    setUpcoming([]); setResources({});
  }, []);

  useEffect(() => { active.current = projectId; reset(); return reset; }, [projectId, reset]);
  const revoked = useCallback(() => {
    active.current = null; reset(); setProjectId(null);
    setMessage("Project access changed. Select an available project.");
  }, [reset]);
  const refresh = useCallback((resource: RefreshResource) => {
    const id = active.current;
    if (id === null) return;
    const keys = resource === "all" ? ["project", "members", "tasks", "meetings", "board", "upcoming"]
      : resource === "tasks" || resource === "meetings" ? [resource, "upcoming"]
      : resource === "attachments" ? ["tasks", "meetings"] : [resource];
    for (const key of keys) {
      controllers.current.get(key)?.abort();
      const controller = new AbortController();
      controllers.current.set(key, controller);
      const route = key === "board" ? "board-items" : key;
      const path = `/api/projects/${id}${key === "project" ? "" : `/${route}`}`;
      void fetch(path, { credentials: "include", signal: controller.signal }).then(async (response) => {
        if (controller.signal.aborted || active.current !== id) return;
        if (!response.ok) {
          if (response.status === 401 || (response.status === 404 && key === "project")) { revoked(); return; }
          if (response.status === 404) {
            if (key === "upcoming") setUpcoming([]);
            else if (key !== "project") setResources((current) => ({ ...current, [key]: [] }));
            return;
          }
          throw new Error("Could not refresh project data");
        }
        const data = await response.json();
        if (controller.signal.aborted || active.current !== id) return;
        if (key === "upcoming") setUpcoming(data);
        else if (key !== "project") {
          const list = Array.isArray(data) ? data : data[key];
          if (Array.isArray(list)) setResources((current) => ({ ...current, [key]: list }));
        }
      }).catch((error: unknown) => {
        if (!controller.signal.aborted && active.current === id) setMessage(error instanceof Error ? error.message : "Refresh failed");
      });
    }
  }, [revoked]);
  const live = useProjectLive(projectId, refresh, revoked);
  useEffect(() => { onSnapshot({ projectId, resources, upcoming }); }, [projectId, resources, upcoming, onSnapshot]);
  useEffect(() => { onConnectionChange?.(live.status, message); }, [live.status, message, onConnectionChange]);
  useEffect(() => {
    const saved = () => refresh("all");
    window.addEventListener("project:data-saved", saved);
    return () => window.removeEventListener("project:data-saved", saved);
  }, [refresh]);
  // Keep upcoming accurate as time passes, even without a mutation or reconnect.
  useEffect(() => { if (projectId === null) return; const timer = setInterval(() => refresh("meetings"), 60000); return () => clearInterval(timer); }, [projectId, refresh]);
  return <aside className="fixed bottom-4 right-4 z-50 max-w-sm space-y-2" aria-label="Reminders" aria-live="polite">
    {live.reminders.map((item) => <div className="rounded border bg-background p-4 shadow" key={`${item.kind}-${item.itemId}-${item.startsAt}`}>
      <p>{item.title} is coming up at {new Date(item.startsAt).toLocaleTimeString()}.</p>
      <a className="underline" href={`#upcoming-${item.kind}-${item.itemId}`}>View upcoming item</a>
      <button className="ml-3 underline" onClick={() => live.dismiss(item)} aria-label={`Dismiss reminder for ${item.title}`}>Dismiss</button>
    </div>)}
  </aside>;
}

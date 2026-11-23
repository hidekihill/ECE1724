import { useCallback, useEffect, useRef, useState } from "react";
import { useProjectLive, type RefreshResource } from "./useProjectLive";
import type { Reminder } from "../../../server/src/realtime/events";
type Project = { id: number; name: string };
export type SharedItem = { id: number; title?: string; text?: string; name?: string; section?: string; deadline?: string; startTime?: string; endTime?: string };
export type ProjectSnapshot = { projectId: number | null; resources: Record<string, SharedItem[]>; upcoming: Reminder[] };
type Item = SharedItem;
export default function ProjectLive({ onSnapshot }: { onSnapshot: (snapshot: ProjectSnapshot) => void }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [upcoming, setUpcoming] = useState<Reminder[]>([]);
  const [resources, setResources] = useState<Record<string, Item[]>>({});
  const [message, setMessage] = useState("");
  const active = useRef(projectId);
  const controllers = useRef(new Map<string, AbortController>());
  const reset = useCallback(() => {
    controllers.current.forEach((controller) => controller.abort());
    controllers.current.clear();
    setUpcoming([]); setResources({});
  }, []);
  const loadProjects = useCallback(async () => {
    const response = await fetch("/api/projects", { credentials: "include" });
    if (!response.ok) throw new Error("Could not load projects");
    setProjects(await response.json());
  }, []);
  useEffect(() => { void loadProjects().catch(() => setMessage("Could not load projects")); }, [loadProjects]);
  useEffect(() => { active.current = projectId; reset(); return reset; }, [projectId, reset]);
  const revoked = useCallback(() => {
    active.current = null; reset(); setProjectId(null);
    setMessage("Project access changed. Select an available project.");
    void loadProjects().catch(() => setMessage("Could not reload projects"));
  }, [loadProjects, reset]);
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
      const path = `/api/projects/${id}${key === "project" ? "" : `/${key}`}`;
      void fetch(path, { credentials: "include", signal: controller.signal }).then(async (response) => {
        if (controller.signal.aborted || active.current !== id) return;
        if (!response.ok) {
          // Some calendar/board routes are still being implemented by teammates.
          if (response.status === 401 || (response.status === 404 && (key === "project" || key === "members" || key === "upcoming"))) { revoked(); return; }
          if (response.status === 404) return;
          throw new Error("Could not refresh project data");
        }
        const data = await response.json();
        if (controller.signal.aborted || active.current !== id) return;
        if (key === "upcoming") setUpcoming(data);
        else if (key === "project") setProjects((items) => items.map((item) => item.id === id ? data : item));
        else {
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
  useEffect(() => {
    const saved = () => refresh("all");
    window.addEventListener("project:data-saved", saved);
    return () => window.removeEventListener("project:data-saved", saved);
  }, [refresh]);
  // Keep upcoming accurate as time passes, even without a mutation or reconnect.
  useEffect(() => { if (projectId === null) return; const timer = setInterval(() => refresh("meetings"), 60000); return () => clearInterval(timer); }, [projectId, refresh]);
  return <section className="mx-auto max-w-5xl space-y-3 p-4" aria-label="Live project updates">
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor="live-project">Project</label>
      <select id="live-project" className="rounded border p-2" value={projectId ?? ""} onChange={(event) => {
        active.current = event.target.value ? Number(event.target.value) : null;
        reset(); setMessage(""); setProjectId(active.current);
      }}>
        <option value="">Select a project</option>
        {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
      </select>
      <span role="status">{live.status}</span>
    </div>
    {message && <p role="alert">{message}</p>}
    {projectId !== null && <>
      <h2 className="font-semibold">Upcoming in the next 24 hours</h2>
      <ul>{upcoming.length ? upcoming.map((item) => <li id={`upcoming-${item.kind}-${item.itemId}`} key={`${item.kind}-${item.itemId}`}>
        {item.title} — <time dateTime={item.startsAt}>{new Date(item.startsAt).toLocaleString()}</time>
      </li>) : <li>No upcoming items</li>}</ul>
      <details><summary>Shared project data</summary>
        {Object.entries(resources).map(([key, items]) => <div key={key}><h3 className="font-medium">{key}</h3><ul>{items.map((item, index) => <li key={item.id ?? index}>{item.title ?? item.text ?? (item as Item & { name?: string }).name}</li>)}</ul></div>)}
      </details>
    </>}
    <aside className="fixed bottom-4 right-4 z-50 max-w-sm space-y-2" aria-label="Reminders" aria-live="polite">
      {live.reminders.map((item) => <div className="rounded border bg-background p-4 shadow" key={`${item.kind}-${item.itemId}-${item.startsAt}`}>
        <p>{item.title} is coming up at {new Date(item.startsAt).toLocaleTimeString()}.</p>
        <a className="underline" href={`#upcoming-${item.kind}-${item.itemId}`}>View upcoming item</a>
        <button className="ml-3 underline" onClick={() => live.dismiss(item)} aria-label={`Dismiss reminder for ${item.title}`}>Dismiss</button>
      </div>)}
    </aside>
  </section>;
}

import { useEffect, useRef, useState } from "react";
// import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { io, type Socket } from "socket.io-client";
import type { AccessNotice, ClientToServerEvents, ProjectResource, Reminder, ServerToClientEvents } from "../../../server/src/realtime/events";
export type RefreshResource = ProjectResource | "all";
export function useProjectLive(projectId: number | null, onChanged: (resource: RefreshResource) => void, onRevoked: () => void) {
  const [status, setStatus] = useState("Select a project");
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const callbacks = useRef({ onChanged, onRevoked });
  useEffect(() => { callbacks.current = { onChanged, onRevoked }; }, [onChanged, onRevoked]);
  useEffect(() => {
    setReminders([]);
    if (projectId === null) { setStatus("Select a project"); return; }
    let disposed = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const pending = new Set<RefreshResource>();
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({ withCredentials: true, autoConnect: false });
    const updateMessages: Record<ProjectResource, string> = {
      project: "Project details updated.",
      members: "Project member list updated.",
      tasks: "Tasks updated.",
      meetings: "Calendar events updated.",
      board: "Project board items updated.",
      attachments: "Project attachments updated.",
    };
    function refresh(resource: RefreshResource) {
      pending.add(resource);
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = undefined;
        if (disposed) return;
        if (pending.has("all")) callbacks.current.onChanged("all");
        else pending.forEach((item) => callbacks.current.onChanged(item));
        pending.clear();
      }, 100);
    }
    function join() {
      if (disposed) return;
      if (retry) clearTimeout(retry);
      setStatus("Connecting…");
      socket.timeout(5000).emit("project:join", projectId!, (error, result) => {
        if (disposed) return;
        if (error || (!result.ok && result.error === "UNAVAILABLE")) {
          setStatus("Reconnecting…");
          retry = setTimeout(join, 3000);
        } else if (!result.ok) {
          setStatus("Access removed");
          setReminders([]);
          callbacks.current.onRevoked();
        } else {
          setStatus("Live");
          refresh("all"); // Recover changes and upcoming items missed while offline.
        }
      });
    }
    function changed(change: { projectId: number; resource: ProjectResource }) {
      if (change.projectId !== projectId) return;
      if (change.resource === "tasks" || change.resource === "meetings") {
        const kind = change.resource === "tasks" ? "task" : "meeting";
        setReminders((items) => items.filter((item) => item.kind !== kind));
      }
      toast.info(`${updateMessages[change.resource]}`)
      refresh(change.resource);
  }
    function reminder(item: Reminder) {
      if (item.projectId !== projectId) return;
      setReminders((items) => [...items.filter((old) => !(old.kind === item.kind && old.itemId === item.itemId)), item].slice(-5));
      refresh(item.kind === "task" ? "tasks" : "meetings");
    }
    function revoked(notice: AccessNotice) {
      if (notice.projectId !== projectId) return;
      setReminders([]);
      if (notice.reason === "unavailable") {
        setStatus("Reconnecting…");
        retry = setTimeout(join, 3000);
      } else {
        setStatus(notice.reason === "deleted" ? "Project deleted" : "Access removed");
        callbacks.current.onRevoked();
      }
    }
    const disconnected = () => setStatus("Reconnecting…");
    const failed = () => { setStatus("Connection failed — retrying"); if (retry) clearTimeout(retry); retry = setTimeout(() => socket.connect(), 3000); };
    socket.on("connect", join);
    socket.on("disconnect", disconnected);
    socket.on("connect_error", failed);
    socket.on("project:changed", changed);
    socket.on("project:reminder", reminder);
    socket.on("project:access-revoked", revoked);
    socket.connect();
    return () => {
      disposed = true;
      if (retry) clearTimeout(retry);
      if (refreshTimer) clearTimeout(refreshTimer);
      socket.emit("project:leave", projectId, () => {});
      socket.off("connect", join);
      socket.off("disconnect", disconnected);
      socket.off("connect_error", failed);
      socket.off("project:changed", changed);
      socket.off("project:reminder", reminder);
      socket.off("project:access-revoked", revoked);
      socket.disconnect();
    };
  }, [projectId]);
  return { status, reminders, dismiss: (item: Reminder) => setReminders((items) => items.filter((old) => old !== item)) };
}

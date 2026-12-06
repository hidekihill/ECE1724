
import type { ProjectSnapshot } from "../../realtime/ProjectLive"
import { useMemo, useState } from "react"
import { EventCalendar } from "../event-calendar"
import AddEvent from "./AddEvent"
import AddTask from "./AddTask"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu"
import type { NewEventDetails } from "./AddEventCard"

type CalendarEvent = {
  id: string
  title: string
  start: Date
  end: Date
  extendedProps: { description: string; attendeeIds: string[]; boardItemIds: number[] }
}

export default function Calendar({ snapshot }: { snapshot: ProjectSnapshot }) {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [taskSheetOpen, setTaskSheetOpen] = useState(false)
  const [contextMenuOpen, setContextMenuOpen] = useState(false)
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const events = useMemo(() => {
    const records: CalendarEvent[] = [];
    const tasks = snapshot.resources.tasks;
    const meetings = snapshot.resources.meetings;
    if (tasks) for (const item of tasks) {
      if (item.deadline) records.push({ id: `task:${item.id}`, title: item.title ?? "Task", start: new Date(item.deadline), end: new Date(item.deadline), extendedProps: { description: "", attendeeIds: [], boardItemIds: [] } });
    }
    if (meetings) for (const item of meetings) {
      if (item.startTime) records.push({ id: `meeting:${item.id}`, title: item.title ?? "Meeting", start: new Date(item.startTime), end: new Date(item.endTime ?? item.startTime), extendedProps: { description: item.description ?? "", attendeeIds: item.attendeeIds ?? [], boardItemIds: item.boardItemIds ?? [] } });
    }
    // Upcoming data is available even while the full calendar endpoints are pending.
    for (const item of snapshot.upcoming) {
      if ((item.kind === "task" && tasks) || (item.kind === "meeting" && meetings)) continue;
      const start = new Date(item.startsAt);
      records.push({ id: `${item.kind}:${item.itemId}`, title: item.title, start, end: new Date(item.endsAt ?? item.startsAt), extendedProps: { description: "", attendeeIds: [], boardItemIds: [] } });
    }
    return records;
  }, [snapshot]);
  const selectedEvent = events.find((event) => event.id === selectedEventId) ?? null
  const selectedTask = selectedEventId?.startsWith("task:")
    ? snapshot.resources.tasks?.find((task) => `task:${task.id}` === selectedEventId)
    : null

  function formatTime(date: Date) {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
  }

  async function deleteMeeting() {
    if (snapshot.projectId === null || !selectedEventId?.startsWith("meeting:") || saving) return false
    const meetingId = selectedEventId.split(":")[1]
    setSaving(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${snapshot.projectId}/meetings/${meetingId}`, {
        method: "DELETE",
        credentials: "include",
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null
        throw new Error(result?.message ?? `Could not delete meeting (HTTP ${response.status}).`)
      }
      window.dispatchEvent(new Event("project:data-saved"))
      setSelectedDate(null)
      setSelectedEventId(null)
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete meeting.")
      return false
    } finally {
      setSaving(false)
    }
  }

  async function addTask(title: string, deadline: string, checkpointId: number | null, assigneeIds: string[], status: "todo" | "in_progress" | "done", taskId: number | null) {
    if (!selectedDate || snapshot.projectId === null || saving) return false
    setSaving(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${snapshot.projectId}/tasks${taskId === null ? "" : `/${taskId}`}`, {
        method: taskId === null ? "POST" : "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, deadline, checkpointId, assigneeIds, status }),
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null
        throw new Error(result?.message ?? `Could not create task (HTTP ${response.status}).`)
      }
      window.dispatchEvent(new Event("project:data-saved"))
      setSelectedDate(null)
      setSelectedEventId(null)
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save task.")
      return false
    } finally {
      setSaving(false)
    }
  }

  async function addEvent(details: NewEventDetails) {
    if (!selectedDate || saving) return false

    const [startHour, startMinute] = details.startTime.split(":").map(Number)
    const [endHour, endMinute] = details.endTime.split(":").map(Number)
    const start = new Date(selectedDate)
    start.setHours(startHour, startMinute, 0, 0)
    const end = new Date(selectedDate)
    end.setHours(endHour, endMinute, 0, 0)

    if (snapshot.projectId !== null) {
      const projectId = snapshot.projectId;
      const [kind, itemId] = (selectedEventId ?? "meeting:").split(":");
      const path = `/api/projects/${projectId}/${kind === "task" ? "tasks" : "meetings"}${selectedEventId ? `/${itemId}` : ""}`;
      const body = kind === "task"
        ? { title: details.title, deadline: start.toISOString() }
        : { title: details.title, description: details.description || null, startTime: start.toISOString(), endTime: end.toISOString(), attendeeIds: details.attendeeIds, boardItemIds: details.boardItemIds };
      if (kind !== "task" && end <= start) { setError("Meeting end must be after its start."); return false; }
      setSaving(true); setError("");
      try {
        const response = await fetch(path, { method: selectedEventId ? "PATCH" : "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!response.ok) {
          const result = await response.json().catch(() => null) as { message?: string } | null
          throw new Error(result?.message ?? `Could not save the calendar item (HTTP ${response.status}).`)
        }
        const savedItem = await response.json() as { id: number }
        const parentId = selectedEventId ? Number(itemId) : savedItem.id
        let uploadFailure: string | null = null
        for (const file of details.files ?? []) {
          try {
            const parent = kind === "task" ? { taskId: parentId } : { meetingId: parentId }
            const uploadResponse = await fetch("/api/attachments/upload-url", {
              method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...parent, fileName: file.name, fileType: file.type, fileSize: file.size }),
            })
            if (!uploadResponse.ok) throw new Error("Could not prepare file upload")
            const upload = await uploadResponse.json() as { uploadUrl: string; storageKey: string }
            const putResponse = await fetch(upload.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
            if (!putResponse.ok) throw new Error("Could not upload file to storage")
            const confirmResponse = await fetch("/api/attachments", {
              method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...parent, fileName: file.name, fileType: file.type, fileSize: file.size, storageKey: upload.storageKey }),
            })
            if (!confirmResponse.ok) throw new Error("Could not save uploaded file")
          } catch (error) {
            uploadFailure = error instanceof Error ? error.message : "File upload failed"
            break
          }
        }
        if (uploadFailure) setError(`Calendar item saved, but ${uploadFailure}. Reopen it to retry attachments.`)
        window.dispatchEvent(new Event("project:data-saved"));
      } catch (error) { setError(error instanceof Error ? error.message : "Save failed"); return false; }
      finally { setSaving(false); }
    } else {
      setError("Select a project before saving an event."); return false;
    }
    setSelectedDate(null)
    setSelectedEventId(null)
    return true
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      {saving && <p role="status">Saving…</p>}
      <ContextMenu open={contextMenuOpen} onOpenChange={setContextMenuOpen}>
        <ContextMenuTrigger asChild>
          <div onContextMenu={(event) => {
            const dayCell = (event.target as HTMLElement).closest<HTMLElement>("[data-date]")
            const dateValue = dayCell?.dataset.date
            if (!dateValue) return
            const date = new Date(`${dateValue}T00:00:00`)
            if (!Number.isNaN(date.getTime())) {
              setSelectedEventId(null)
              setSelectedDate(date)
              setTaskSheetOpen(false)
            }
          }}>
      <EventCalendar
        availableViews={["dayGridMonth", "listWeek"]}
        fixedWeekCount={false}
        editable={snapshot.projectId !== null && !saving}
        eventDurationEditable={false}
        eventDrop={async ({ event, revert }) => {
          if (!event.start || saving) { revert(); return; }
          const [kind, itemId] = event.id.split(":");
          const body = kind === "task" ? { deadline: event.start.toISOString() }
            : { startTime: event.start.toISOString(), endTime: (event.end ?? event.start).toISOString() };
          setSaving(true); setError("");
          try {
            const response = await fetch(`/api/projects/${snapshot.projectId}/${kind === "task" ? "tasks" : "meetings"}/${itemId}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            if (!response.ok) throw new Error("Could not reschedule. The change was reverted.");
            window.dispatchEvent(new Event("project:data-saved"));
          } catch (error) { revert(); setError(error instanceof Error ? error.message : "Reschedule failed"); }
          finally { setSaving(false); }
        }}
        // selectable
        events={events}

        eventClick={({ event }) => {
          const clickedEvent = events.find((item) => item.id === event.id)
          if (!clickedEvent) return
          setSelectedEventId(clickedEvent.id)
          setSelectedDate(clickedEvent.start)
          setTaskSheetOpen(clickedEvent.id.startsWith("task:"))
        }}
      />
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem disabled={snapshot.projectId === null} onSelect={() => setTaskSheetOpen(false)}>
            Add meeting
          </ContextMenuItem>
          <ContextMenuItem disabled={snapshot.projectId === null} onSelect={() => setTaskSheetOpen(true)}>
            Add task
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <AddEvent
        date={selectedDate}
        open={selectedDate !== null && !taskSheetOpen && !contextMenuOpen}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedDate(null)
            setSelectedEventId(null)
            setTaskSheetOpen(false)
          }
        }}
        deadlineOnly={selectedEventId?.startsWith("task:") ?? false}
        attachmentParent={selectedEventId ? {
          kind: selectedEventId.startsWith("task:") ? "task" : "meeting",
          id: Number(selectedEventId.split(":")[1]),
        } : null}
        onAddEvent={addEvent}
        onDeleteMeeting={deleteMeeting}
        eventTitle={selectedEvent?.title ?? null}
        initialValues={selectedEvent ? {
          title: selectedEvent.title,
          description: selectedEvent.extendedProps.description,
          startTime: formatTime(selectedEvent.start),
          endTime: formatTime(selectedEvent.end),
          attendeeIds: selectedEvent.extendedProps.attendeeIds,
          boardItemIds: selectedEvent.extendedProps.boardItemIds,
        } : null}
      />
      <AddTask
        date={selectedDate}
        projectId={snapshot.projectId}
        taskId={selectedEventId?.startsWith("task:") ? Number(selectedEventId.split(":")[1]) : null}
        initialValues={selectedTask && selectedEvent ? {
          title: selectedTask.title ?? selectedEvent.title,
          deadline: selectedEvent.start,
          checkpointId: selectedTask.checkpointId ?? null,
          assigneeIds: selectedTask.assigneeIds ?? [],
          status: selectedTask.status ?? "todo",
        } : null}
        open={selectedDate !== null && taskSheetOpen}
        onOpenChange={(open) => {
          setTaskSheetOpen(open)
          if (!open) setSelectedDate(null)
        }}
        onSubmit={addTask}
        onDelete={async () => {
          if (snapshot.projectId === null || !selectedEventId?.startsWith("task:") || saving) return false
          setSaving(true)
          setError("")
          try {
            const response = await fetch(`/api/projects/${snapshot.projectId}/tasks/${selectedEventId.split(":")[1]}`, { method: "DELETE", credentials: "include" })
            if (!response.ok) throw new Error("Could not delete task.")
            window.dispatchEvent(new Event("project:data-saved"))
            setSelectedDate(null)
            setSelectedEventId(null)
            return true
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Could not delete task.")
            return false
          } finally { setSaving(false) }
        }}
      />
    </>
  )
}

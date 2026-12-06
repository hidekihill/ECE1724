import { useEffect, useState, type FormEvent } from "react"
import { Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { BoardItem, ProjectMember } from "../event/types"
import EventTimeFields from "../event/EventTimeFields"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type AddTaskProps = {
  date: Date | null
  projectId: number | null
  taskId: number | null
  initialValues: { title: string; deadline: Date; checkpointId: number | null; assigneeIds: string[]; status: "todo" | "in_progress" | "done" } | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (title: string, deadline: string, checkpointId: number | null, assigneeIds: string[], status: "todo" | "in_progress" | "done", taskId: number | null) => Promise<boolean>
  onDelete: () => Promise<boolean>
}

function toLocalTime(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

export default function AddTask({ date, projectId, taskId, initialValues, open, onOpenChange, onSubmit, onDelete }: AddTaskProps) {
  const [title, setTitle] = useState("")
  const [deadline, setDeadline] = useState("")
  const [saving, setSaving] = useState(false)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [checkpoints, setCheckpoints] = useState<BoardItem[]>([])
  const [checkpointId, setCheckpointId] = useState<number | null>(null)
  const [assigneeIds, setAssigneeIds] = useState<string[]>([])
  const [status, setStatus] = useState<"todo" | "in_progress" | "done">("todo")
  const [optionsError, setOptionsError] = useState<string | null>(null)
  const [optionsContainer, setOptionsContainer] = useState<HTMLFormElement | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState("")

  useEffect(() => {
    if (!open || projectId === null) return
    const controller = new AbortController()
    setOptionsError(null)
    Promise.all([
      fetch(`/api/projects/${projectId}/members`, { credentials: "include", signal: controller.signal }),
      fetch(`/api/projects/${projectId}/board-items`, { credentials: "include", signal: controller.signal }),
    ]).then(async ([membersResponse, boardResponse]) => {
      if (!membersResponse.ok || !boardResponse.ok) throw new Error("Could not load project members or checkpoints.")
      const [projectMembers, boardItems] = await Promise.all([
        membersResponse.json() as Promise<ProjectMember[]>,
        boardResponse.json() as Promise<BoardItem[]>,
      ])
      setMembers(projectMembers)
      setCheckpoints(boardItems.filter((item) => item.section === "checkpoint"))
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setOptionsError("Could not load task options.")
    })
    return () => controller.abort()
  }, [open, projectId])

  useEffect(() => {
    if (!open || !date) return
    setTitle(initialValues?.title ?? "")
    setDeadline(toLocalTime(initialValues?.deadline ?? date))
    setCheckpointId(initialValues?.checkpointId ?? null)
    setAssigneeIds(initialValues?.assigneeIds ?? [])
    setStatus(initialValues?.status ?? "todo")
  }, [open, date, taskId, initialValues?.title, initialValues?.deadline, initialValues?.checkpointId, initialValues?.assigneeIds, initialValues?.status])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !title.trim() || !deadline || !date) return
    const [hours, minutes] = deadline.split(":").map(Number)
    const deadlineDate = new Date(date)
    deadlineDate.setHours(hours, minutes, 0, 0)
    setSaving(true)
      try {
          if (await onSubmit(title.trim(), deadlineDate.toISOString(), checkpointId, assigneeIds, status, taskId)) onOpenChange(false)
      } finally { setSaving(false) }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:sm:max-w-xs">
        <SheetHeader>
          <SheetTitle>Task</SheetTitle>
          <SheetDescription>{date ? date.toLocaleDateString() : "Add a task to the calendar."}</SheetDescription>
        </SheetHeader>
        <form ref={setOptionsContainer} onSubmit={submit} className="space-y-4 p-4 pt-0">
          <div>
            <label htmlFor="calendar-task-title" className="mb-1 block text-sm font-medium">Title</label>
            <Input id="calendar-task-title" value={title} onChange={(event) => setTitle(event.target.value)} required />
          </div>
          <EventTimeFields
            deadlineOnly
            startTime={deadline || null}
            endTime={null}
            onStartTimeChange={(time) => setDeadline(time ?? "")}
            onEndTimeChange={() => {}}
            comboboxContainer={optionsContainer}
          />
          <div>
            <label htmlFor="calendar-task-status" className="mb-1 block text-sm font-medium">Status</label>
            <Select value={status} onValueChange={(value) => setStatus(value as "todo" | "in_progress" | "done")}>
              <SelectTrigger id="calendar-task-status" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todo">To do</SelectItem>
                <SelectItem value="in_progress">In progress</SelectItem>
                <SelectItem value="done">Complete</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="calendar-task-checkpoint" className="mb-1 block text-sm font-medium">Checkpoint (optional)</label>
            <Combobox items={checkpoints.map((item) => item.id)} value={checkpointId} onValueChange={(value) => setCheckpointId(value as number | null)} itemToStringLabel={(id: number) => checkpoints.find((item) => item.id === id)?.text ?? String(id)}>
              <ComboboxInput id="calendar-task-checkpoint" placeholder="Select a checkpoint" showTrigger showClear className="w-full" />
              <ComboboxContent container={optionsContainer}><ComboboxEmpty>No checkpoints found.</ComboboxEmpty><ComboboxList>{(id: number) => {
                const checkpoint = checkpoints.find((item) => item.id === id)
                return checkpoint ? <ComboboxItem key={id} value={id}>{checkpoint.text}</ComboboxItem> : null
              }}</ComboboxList></ComboboxContent>
            </Combobox>
          </div>
          <div>
            <label htmlFor="calendar-task-assignees" className="mb-1 block text-sm font-medium">Assign members (optional)</label>
            <Combobox items={members.map((member) => member.userId)} value={assigneeIds} onValueChange={(value) => setAssigneeIds(value as string[])} multiple itemToStringLabel={(userId: string) => members.find((member) => member.userId === userId)?.name ?? userId}>
              <ComboboxInput id="calendar-task-assignees" placeholder="Select members" showTrigger className="w-full" />
              <ComboboxContent container={optionsContainer}><ComboboxEmpty>No project members found.</ComboboxEmpty><ComboboxList>{(userId: string) => {
                const member = members.find((item) => item.userId === userId)
                return member ? <ComboboxItem key={userId} value={userId}>{member.name} ({member.email})</ComboboxItem> : null
              }}</ComboboxList></ComboboxContent>
            </Combobox>
          </div>
          {optionsError && <p role="alert" className="text-sm text-destructive">{optionsError}</p>}
          <div className="flex justify-between gap-2">
            {taskId !== null && <Button type="button" variant="destructive" onClick={() => { setDeleteError(""); setDeleteOpen(true) }}>
              <Trash2Icon aria-hidden="true" className="size-3.5" /> Delete task
            </Button>}
            <Button type="submit" className="ml-auto" disabled={saving || !title.trim() || !deadline}>Save</Button>
          </div>
        </form>
        <AlertDialog open={deleteOpen} onOpenChange={(value) => { if (!value && !deleting) setDeleteOpen(false) }}>
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete task?</AlertDialogTitle>
              <AlertDialogDescription>This will permanently delete the task and associated meetings and files.</AlertDialogDescription>
              {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel variant="outline" disabled={deleting}>Cancel</AlertDialogCancel>
              <Button type="button" variant="destructive" disabled={deleting} onClick={async () => {
                setDeleting(true)
                try {
                  if (await onDelete()) { setDeleteOpen(false); onOpenChange(false) }
                } catch (cause) {
                  setDeleteError("Could not delete task.")
                } finally { setDeleting(false) }
              }}>Delete</Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}

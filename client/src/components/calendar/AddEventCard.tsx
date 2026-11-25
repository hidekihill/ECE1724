import { useEffect, useState, type FormEvent } from "react"
import { Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import EventAssociations from "../event/EventAssociations"
import EventAttachments from "../event/EventAttachments"
import EventTimeFields from "../event/EventTimeFields"
import type { BoardItem, NewEventDetails, ProjectMember } from "../event/types"
import type { AttachmentParent } from "../event/types"

export type { NewEventDetails } from "../event/types"

type AddEventCardProps = {
  onSubmit: (details: NewEventDetails) => Promise<boolean>
  onDeleteMeeting: () => Promise<boolean>
  deadlineOnly: boolean
  comboboxContainer: HTMLElement | null
  initialValues: NewEventDetails | null
  open: boolean
  attachmentParent: AttachmentParent | null
}

export default function AddEventCard({
  onSubmit,
  onDeleteMeeting,
  deadlineOnly,
  comboboxContainer,
  initialValues,
  open,
  attachmentParent,
}: AddEventCardProps) {
  const [submitting, setSubmitting] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [startTime, setStartTime] = useState<string | null>(null)
  const [endTime, setEndTime] = useState<string | null>(null)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [boardItems, setBoardItems] = useState<BoardItem[]>([])
  const [selectedBoardItemIds, setSelectedBoardItemIds] = useState<number[]>([])
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([])
  const [membersError, setMembersError] = useState<string | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [deleteMeetingOpen, setDeleteMeetingOpen] = useState(false)
  const [deletingMeeting, setDeletingMeeting] = useState(false)
  const [deleteMeetingError, setDeleteMeetingError] = useState("")

  useEffect(() => {
    const match = window.location.pathname.match(/^\/projects\/(\d+)\/?$/)
    if (!match) {
      setMembers([])
      setBoardItems([])
      return
    }

    const controller = new AbortController()
    setMembersError(null)
    Promise.all([
      fetch(`/api/projects/${match[1]}/members`, { signal: controller.signal }),
      fetch(`/api/projects/${match[1]}/board-items`, { signal: controller.signal }),
    ])
      .then(async ([membersResponse, boardResponse]) => {
        if (!membersResponse.ok) throw new Error("Could not load project members")
        if (!boardResponse.ok) throw new Error("Could not load project board items")
        return Promise.all([
          membersResponse.json() as Promise<ProjectMember[]>,
          boardResponse.json() as Promise<BoardItem[]>,
        ])
      })
      .then(([projectMembers, projectBoardItems]) => {
        setMembers(projectMembers)
        setBoardItems(projectBoardItems)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error("Could not load project meeting options", error)
          setMembersError("Could not load project members or board items.")
        }
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!open) return
    setTitle(initialValues?.title ?? "")
    setDescription(initialValues?.description ?? "")
    setStartTime(initialValues?.startTime ?? null)
    setEndTime(initialValues?.endTime ?? null)
    setSelectedMemberIds(initialValues?.attendeeIds ?? [])
    setSelectedBoardItemIds(initialValues?.boardItemIds ?? [])
    setSelectedFiles([])
  }, [open, initialValues?.title, initialValues?.description, initialValues?.startTime, initialValues?.endTime, initialValues?.attendeeIds, initialValues?.boardItemIds])

  async function handleDeleteMeeting() {
    if (deletingMeeting) return
    setDeletingMeeting(true)
    setDeleteMeetingError("")
    try {
      if (await onDeleteMeeting()) setDeleteMeetingOpen(false)
    } catch (cause) {
      setDeleteMeetingError(cause instanceof Error ? cause.message : "Could not delete meeting.")
    } finally {
      setDeletingMeeting(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || !title.trim() || !startTime || (!deadlineOnly && (!endTime || endTime <= startTime))) return

    setSubmitting(true)
    let saved = false
    try {
      saved = await onSubmit({
        title: title.trim(),
        description: description.trim(),
        startTime,
        endTime: endTime ?? startTime,
        attendeeIds: selectedMemberIds,
        boardItemIds: selectedBoardItemIds,
        files: selectedFiles,
      })
    } catch (error) {
      console.error("Could not save event", error)
    } finally {
      setSubmitting(false)
    }
    if (!saved) return

    setTitle("")
    setDescription("")
    setStartTime(null)
    setEndTime(null)
    setSelectedMemberIds([])
    setSelectedBoardItemIds([])
    setSelectedFiles([])
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label htmlFor="event-title" className="mb-1 block text-sm font-medium">Title</label>
        <Input id="event-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Group meeting, project submission, etc." required />
      </div>

      {/*<div>
        <label htmlFor="event-description" className="mb-1 block text-sm font-medium">Description</label>
        <textarea
          id="event-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="min-h-20 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          placeholder="Optional extended description. What do you want to discuss or accomplish?"
        />
      </div>*/}

      <EventTimeFields
        deadlineOnly={deadlineOnly}
        startTime={startTime}
        endTime={endTime}
        onStartTimeChange={setStartTime}
        onEndTimeChange={setEndTime}
        comboboxContainer={comboboxContainer}
      />

      {!deadlineOnly && <EventAssociations
        boardItems={boardItems}
        members={members}
        selectedBoardItemIds={selectedBoardItemIds}
        selectedMemberIds={selectedMemberIds}
        onBoardItemIdsChange={setSelectedBoardItemIds}
        onMemberIdsChange={setSelectedMemberIds}
        membersError={membersError}
        comboboxContainer={comboboxContainer}
      />}

      <EventAttachments
        parent={attachmentParent}
        selectedFiles={selectedFiles}
        onSelectedFilesChange={setSelectedFiles}
        open={open}
      />

      <div className="flex justify-between">
        {attachmentParent?.kind === "meeting" && <Button type="button" variant="destructive" onClick={() => {
          setDeleteMeetingError("")
          setDeleteMeetingOpen(true)
        }}>
          <Trash2Icon aria-hidden="true" className="size-3.5" />
          Delete meeting
        </Button>}
        <Button type="submit" className="ml-auto" disabled={submitting || !title.trim() || !startTime || (!deadlineOnly && (!endTime || endTime <= startTime))}>
          Save
        </Button>
      </div>
      <AlertDialog open={deleteMeetingOpen} onOpenChange={(open) => {
        if (!open && !deletingMeeting) setDeleteMeetingOpen(false)
      }}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete meeting?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete “{title || "this meeting"}”.</AlertDialogDescription>
            {deleteMeetingError && <p role="alert" className="text-sm text-destructive">{deleteMeetingError}</p>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="outline" disabled={deletingMeeting}>Cancel</AlertDialogCancel>
            <Button type="button" variant="destructive" onClick={() => void handleDeleteMeeting()} disabled={deletingMeeting}>
              {deletingMeeting ? "Deleting…" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  )
}

import { useEffect, useState } from "react"
import { FilePlus2, Paperclip, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  Attachment,
  AttachmentAction,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
import type { AttachmentParent, AttachmentRecord } from "./types"

type EventAttachmentsProps = {
  parent: AttachmentParent | null
  selectedFiles: File[]
  onSelectedFilesChange: (files: File[]) => void
  open: boolean
}

export default function EventAttachments({ parent, selectedFiles, onSelectedFilesChange, open }: EventAttachmentsProps) {
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const projectMatch = window.location.pathname.match(/^\/projects\/(\d+)\/?$/)
    if (!open || !projectMatch || !parent) {
      setAttachments([])
      return
    }

    const controller = new AbortController()
    const collection = parent.kind === "task" ? "tasks" : "meetings"
    fetch(`/api/${collection}/${parent.id}/attachments`, { signal: controller.signal, credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load attachments")
        return response.json() as Promise<AttachmentRecord[]>
      })
      .then(setAttachments)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load attachments")
      })

    return () => controller.abort()
  }, [open, parent?.kind, parent?.id])

  async function removeAttachment(attachment: AttachmentRecord) {
    try {
      const response = await fetch(`/api/attachments/${attachment.id}`, {
        method: "DELETE",
        credentials: "include",
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null
        throw new Error(result?.message ?? "Could not delete attachment")
      }
      setAttachments((current) => current.filter((item) => item.id !== attachment.id))
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete attachment")
    }
  }

  async function download(attachment: AttachmentRecord) {
    try {
      const response = await fetch(`/api/attachments/${attachment.id}/download-url`, { credentials: "include" })
      if (!response.ok) throw new Error("Could not get download link")
      const { downloadUrl } = await response.json() as { downloadUrl: string }
      window.open(downloadUrl, "_blank", "noopener,noreferrer")
    } catch (reason) {
      setError("Download failed")
    }
  }

  function addFiles(files: File[]) {
    const invalid = files.find((file) => file.size < 1 || file.size > 10 * 1024 * 1024)
    if (invalid) {
      setError("Choose a valid file type and size.")
      return
    }
    setError(null)
    onSelectedFilesChange([...selectedFiles, ...files])
  }

  return (
    <section className="space-y-2">
      <label
        htmlFor="event-files"
        className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-secondary p-2 text-sm transition-colors hover:bg-secondary/80"
      >
        Add a file
      </label>
      <Input id="event-files" type="file" className="sr-only" multiple accept=".pdf,.png,.jpg,.jpeg,.docx,.pptx,.txt,.md" onChange={(event) => {
        addFiles(Array.from(event.target.files ?? []))
        event.target.value = ""
      }} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {(attachments.length > 0 || selectedFiles.length > 0) && <AttachmentGroup className="flex-wrap overflow-visible">
        {attachments.map((attachment) => <Attachment key={attachment.id}>
          <AttachmentMedia><Paperclip /></AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{attachment.fileName}</AttachmentTitle>
            <AttachmentDescription>{(attachment.fileSize / 1024).toFixed(1)} KB</AttachmentDescription>
          </AttachmentContent>
          <AttachmentAction type="button" onClick={() => void download(attachment)}><FilePlus2 /></AttachmentAction>
          <AttachmentAction type="button" onClick={() => void removeAttachment(attachment)}><X /></AttachmentAction>
        </Attachment>)}
        {selectedFiles.map((file, index) => <Attachment key={`${file.name}-${index}`} state="idle">
          <AttachmentMedia><Paperclip /></AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{file.name}</AttachmentTitle>
          </AttachmentContent>
          <AttachmentAction type="button" onClick={() => onSelectedFilesChange(selectedFiles.filter((_, fileIndex) => fileIndex !== index))}><X /></AttachmentAction>
        </Attachment>)}
      </AttachmentGroup>}
    </section>
  )
}

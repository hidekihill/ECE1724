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

const allowedTypes = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
])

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

  async function download(attachment: AttachmentRecord) {
    try {
      const response = await fetch(`/api/attachments/${attachment.id}/download-url`, { credentials: "include" })
      if (!response.ok) throw new Error("Could not get download link")
      const { downloadUrl } = await response.json() as { downloadUrl: string }
      window.open(downloadUrl, "_blank", "noopener,noreferrer")
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Download failed")
    }
  }

  function addFiles(files: File[]) {
    const invalid = files.find((file) => !allowedTypes.has(file.type) || file.size < 1 || file.size > 10 * 1024 * 1024)
    if (invalid) {
      setError(`${invalid.name}: choose a PDF, PNG, JPEG, DOCX, PPTX, or TXT file up to 10 MB.`)
      return
    }
    setError(null)
    onSelectedFilesChange([...selectedFiles, ...files])
  }

  return (
    <section className="space-y-2">
      <label htmlFor="event-files" className="block text-sm font-medium">Attachments</label>
      <Input id="event-files" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.docx,.pptx,.txt" onChange={(event) => {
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
          <AttachmentAction aria-label={`Download ${attachment.fileName}`} onClick={() => void download(attachment)}><FilePlus2 /></AttachmentAction>
        </Attachment>)}
        {selectedFiles.map((file, index) => <Attachment key={`${file.name}-${index}`} state="idle">
          <AttachmentMedia><Paperclip /></AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{file.name}</AttachmentTitle>
            {/*<AttachmentDescription>{(file.size / 1024).toFixed(1)} KB · waiting to save</AttachmentDescription>*/}
          </AttachmentContent>
          <AttachmentAction aria-label={`Remove ${file.name}`} onClick={() => onSelectedFilesChange(selectedFiles.filter((_, fileIndex) => fileIndex !== index))}><X /></AttachmentAction>
        </Attachment>)}
      </AttachmentGroup>}
    </section>
  )
}

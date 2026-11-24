import { useEffect, useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

type ProjectMember = {
  userId: string
  name: string
  email: string
  role: "owner" | "member"
}

export type CreatedProject = {
  id: number
  name: string
  description: string | null
  startDate: string | null
  endDate: string | null
  myRole: "owner" | "member"
}

type NewProjectSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId?: number | null
  onCreated?: (project: CreatedProject) => void
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body: { message?: string } = await response.json()
    return body.message ?? fallback
  } catch {
    return fallback
  }
}

export default function NewProjectSheet({
  open,
  onOpenChange,
  projectId = null,
  onCreated,
}: NewProjectSheetProps) {
  const [title, setTitle] = useState("")
  const [memberEmails, setMemberEmails] = useState("")
  const [existingMembers, setExistingMembers] = useState<ProjectMember[]>([])
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const isEditing = projectId !== null

  useEffect(() => {
    if (!open) return
    setError("")
    if (projectId === null) {
      setTitle("")
      setMemberEmails("")
      setExistingMembers([])
      return
    }

    const controller = new AbortController()
    setIsLoading(true)
    Promise.all([
      fetch(`/api/projects/${projectId}`, { signal: controller.signal }),
      fetch(`/api/projects/${projectId}/members`, { signal: controller.signal }),
    ])
      .then(async ([projectResponse, membersResponse]) => {
        if (!projectResponse.ok) throw new Error(await readError(projectResponse, "Could not load project."))
        if (!membersResponse.ok) throw new Error(await readError(membersResponse, "Could not load project members."))
        const project = await projectResponse.json() as CreatedProject
        const members = await membersResponse.json() as ProjectMember[]
        if (controller.signal.aborted) return
        setTitle(project.name)
        setExistingMembers(members)
        setMemberEmails(members.map((member) => member.email).join("\n"))
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load project.")
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [open, projectId])

  function resetForm() {
    setTitle("")
    setMemberEmails("")
    setExistingMembers([])
    setError("")
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && !isSubmitting) resetForm()
    onOpenChange(nextOpen)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const projectName = title.trim()
    if (!projectName) {
      setError("Enter a project title.")
      return
    }

    const emails = [...new Set(
      memberEmails
        .split(/[\n,;]/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    )]

    setError("")
    setIsSubmitting(true)

    let savedProject: CreatedProject | null = null
    try {
      if (isEditing && projectId !== null) {
        const response = await fetch(`/api/projects/${projectId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: projectName }),
        })
        if (!response.ok) throw new Error(await readError(response, "Could not update project."))
        savedProject = await response.json() as CreatedProject

        const wantedEmails = new Set(emails)
        const currentEmails = new Set(existingMembers.map((member) => member.email.toLowerCase()))
        for (const member of existingMembers) {
          if (member.role !== "owner" && !wantedEmails.has(member.email.toLowerCase())) {
            const response = await fetch(`/api/projects/${projectId}/members/${encodeURIComponent(member.userId)}`, { method: "DELETE" })
            if (!response.ok) throw new Error(`Project updated, but could not remove ${member.email}: ${await readError(response, "Request failed.")}`)
          }
        }
        for (const email of emails) {
          if (!currentEmails.has(email)) {
            const response = await fetch(`/api/projects/${projectId}/members`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email, role: "member" }),
            })
            if (!response.ok) throw new Error(`Project updated, but could not add ${email}: ${await readError(response, "Request failed.")}`)
          }
        }
      } else {
        const response = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: projectName }),
        })
        if (!response.ok) throw new Error(await readError(response, "Could not create project."))
        savedProject = await response.json() as CreatedProject

        for (const email of emails) {
          const response = await fetch(`/api/projects/${savedProject.id}/members`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, role: "member" }),
          })
          if (!response.ok) throw new Error(`Project created, but could not add ${email}: ${await readError(response, "Request failed.")}`)
        }
      }

      if (savedProject) onCreated?.(savedProject)
      resetForm()
      onOpenChange(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong.")
      if (savedProject) onCreated?.(savedProject)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{isEditing ? "Edit project" : "New project"}</SheetTitle>
          <SheetDescription>
            {isEditing ? "Update the project title and its members." : "Create a project and optionally add existing users by email."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5 p-4 pt-0">
          <div className="grid gap-2">
            <Label htmlFor="new-project-title">Project title</Label>
            <Input
              id="new-project-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Project name"
              autoFocus
              required
              disabled={isSubmitting || isLoading}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="new-project-members">Member emails (optional)</Label>
            <textarea
              id="new-project-members"
              value={memberEmails}
              onChange={(event) => setMemberEmails(event.target.value)}
              placeholder="teammate@example.com, another@example.com"
              disabled={isSubmitting || isLoading}
              rows={4}
              className="w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
            />
            <p className="text-xs text-muted-foreground">
                          Separate addresses with commas, semicolons, or new lines.
                          Emails must be associated with existing accounts.
            </p>
          </div>

          {isLoading && <p role="status" className="text-sm text-muted-foreground">Loading project details…</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <SheetFooter className="mt-auto p-0">
            <Button type="submit" disabled={isSubmitting || isLoading || !title.trim()}>
              {isSubmitting ? (isEditing ? "Saving…" : "Creating…") : (isEditing ? "Save changes" : "Create project")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

import { useState, type FormEvent } from "react"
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
  onCreated,
}: NewProjectSheetProps) {
  const [title, setTitle] = useState("")
  const [memberEmails, setMemberEmails] = useState("")
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  function resetForm() {
    setTitle("")
    setMemberEmails("")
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

    let createdProject: CreatedProject | null = null
    try {
      const projectResponse = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName }),
      })

      if (!projectResponse.ok) {
        throw new Error(await readError(projectResponse, "Could not create project."))
      }

      createdProject = (await projectResponse.json()) as CreatedProject

      for (const email of emails) {
        const response = await fetch(`/api/projects/${createdProject.id}/members`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, role: "member" }),
        })

        if (!response.ok) {
          const message = await readError(response, "Request failed.")
          setError(`Project created, but could not add ${email}: ${message}`)
          onCreated?.(createdProject)
          return
        }
      }

      onCreated?.(createdProject)
      resetForm()
      onOpenChange(false)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Something went wrong."
      setError(
        createdProject
          ? `Project created, but an error occurred while adding members: ${message}`
          : message,
      )
      if (createdProject) onCreated?.(createdProject)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>New project</SheetTitle>
          <SheetDescription>
            Create a project and optionally add existing users by email.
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
              disabled={isSubmitting}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="new-project-members">Member emails (optional)</Label>
            <textarea
              id="new-project-members"
              value={memberEmails}
              onChange={(event) => setMemberEmails(event.target.value)}
              placeholder="teammate@example.com, another@example.com"
              disabled={isSubmitting}
              rows={4}
              className="w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
            />
            <p className="text-xs text-muted-foreground">
                          Separate addresses with commas, semicolons, or new lines.
                          Emails must be associated with existing accounts.
            </p>
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <SheetFooter className="mt-auto p-0">
            <Button type="submit" disabled={isSubmitting || !title.trim()}>
              {isSubmitting ? "Creating…" : "Create project"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

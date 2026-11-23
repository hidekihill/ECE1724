import { useState, type MouseEvent } from "react"
import { Trash2Icon } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

type DeleteProjectAlertProps = {
  projectId: number
  projectName: string
  isSoleProject: boolean
  onDeleted: () => void
}

export function DeleteProjectAlert({
  projectId,
  projectName,
  isSoleProject,
  onDeleted,
}: DeleteProjectAlertProps) {
  const [open, setOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState("")

  async function deleteProject(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    if (isDeleting) return

    setIsDeleting(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${projectId}`, { method: "DELETE" })
      if (!response.ok) {
        let message = "Could not delete project."
        try {
          const body: { message?: string } = await response.json()
          message = body.message ?? message
        } catch {
          // Keep the generic error if the response has no JSON body.
        }
        throw new Error(message)
      }

      setOpen(false)
      onDeleted()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete project.")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" onClick={() => setError("")}>
          <Trash2Icon aria-hidden="true" className="size-3.5" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
                  <AlertDialogTitle>
                    {!isSoleProject && (<p>Delete project?</p>)}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {isSoleProject && (
                      <p className="font-bold">
                        You can’t delete your only project.
                      </p>
                      )}
                      {!isSoleProject && (<p>
                          This will permanently delete “{projectName}” and all associated data.
                      </p>)}

                  </AlertDialogDescription>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant="outline" disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={deleteProject}
            disabled={isDeleting || isSoleProject}
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

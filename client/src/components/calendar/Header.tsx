import { useCallback, useEffect, useState } from "react"

import NewProjectSheet from "./NewProjectSheet"
import { DeleteProjectAlert } from "./DeleteProjectAlert"
import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"

type Project = {
  id: number
  name: string
  myRole: "owner" | "member"
}
function getProjectIdFromPath() {
  const match = window.location.pathname.match(/^\/projects\/(\d+)\/?$/)
  return match ? Number(match[1]) : null
}


export default function Header({ liveStatus, liveMessage }: { liveStatus?: string; liveMessage?: string }) {
  const [newProjectOpen, setNewProjectOpen] = useState(false)
  const [editingProjectId, setEditingProjectId] = useState<number | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [projectsError, setProjectsError] = useState("")
  const currentProject = projects.find((project) => project.id === getProjectIdFromPath())
  const { data: session } = authClient.useSession()
  const sessionName = (session as unknown as { user?: { name?: string } } | null)?.user?.name

  const loadProjects = useCallback(async () => {
    try {
      const response = await fetch("/api/projects")
      if (!response.ok) {
        throw new Error("Could not load projects")
      }
      setProjects((await response.json()) as Project[])
      setProjectsError("")
    } catch (error) {
      setProjectsError(error instanceof Error ? error.message : "Could not load projects")
    }
  }, [])

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  return (
    // On phones the title takes its own row and the menu and user box wrap below it;
    // from the sm breakpoint up, all three sit in one row.
    <header className="backdrop-blur-lg flex flex-wrap items-center justify-between w-full border-b">
      <NavigationMenu className="max-w-none flex-none justify-start m-2 sm:m-5">
        <NavigationMenuList className="flex-none justify-start">
          {/*Project List dropdown*/}
          <NavigationMenuItem>
            <NavigationMenuTrigger>Projects</NavigationMenuTrigger>
            <NavigationMenuContent>
              <ul className="m-1.5 w-60 text-sm">
                {projectsError ? (
                  <li className="p-2 text-destructive">{projectsError}</li>
                ) : projects.length === 0 ? (
                  <li className="p-2 text-muted-foreground">No projects yet</li>
                ) : (
                    projects.map((project) =>
                        <li key={project.id} className="flex items-center gap-2 p-2">
                            <a className="min-w-0 flex-1" href={`/projects/${project.id}`}>
                              {project.name}
                            </a>
                            <DeleteProjectAlert
                              projectId={project.id}
                              projectName={project.name}
                              isSoleProject={projects.length === 1}
                              onDeleted={() => {
                                void loadProjects()
                                if (getProjectIdFromPath() === project.id) {
                                  window.location.assign("/")
                                }
                              }}
                            />
                        </li>
                    )
                )}
              {currentProject?.myRole === "owner" && <li>
                <Button variant="ghost" onClick={() => {
                  setEditingProjectId(currentProject.id)
                  setNewProjectOpen(true)
                }}>
                  Edit current project
                </Button>
              </li>}
              <li>
                <Button variant="ghost" onClick={() => {
                  setEditingProjectId(null)
                  setNewProjectOpen(true)
                }}>
                  New project
                </Button>
              </li>
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>

          {/*Docs dropdown, TBC after DO implementation*/}
          <NavigationMenuItem>
            <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
            <NavigationMenuContent>
                <ul className="w-60 text-sm m-1.5">
                    <li>PDFs</li>
                    <li>Slides</li>
                </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink href="https://github.com/hidekihill/ECE1724">GitHub</NavigationMenuLink>
          </NavigationMenuItem>

        </NavigationMenuList>
        </NavigationMenu>

          <NewProjectSheet
            open={newProjectOpen}
            onOpenChange={(open) => {
              setNewProjectOpen(open)
              if (!open) setEditingProjectId(null)
            }}
            projectId={editingProjectId}
            onCreated={() => void loadProjects()}
          />
          <div className="order-first flex w-full flex-col items-center justify-center px-4 py-3 text-center sm:order-none sm:w-auto">
            <div className="text-xl font-semibold sm:text-2xl">
              {currentProject?.name}
            </div>
            {liveStatus && <div className="text-xs text-muted-foreground" role="status">Realtime: {liveStatus}</div>}
            {liveMessage && <div className="text-xs text-destructive" role="alert">{liveMessage}</div>}
          </div>

          {/*display current user session*/}
          <div className="p-2 text-sm sm:p-5 sm:text-base">
            <div className="flex flex-col">
                Logged in as {sessionName}
              </div>
              <div className="flex flex-col">
                  <Button type="button" onClick={() => {
                      authClient.signOut()
                      window.location.replace(`/`)}}
                  >Log out
                  </Button>
              </div>
          </div>
    </header>
  )
}

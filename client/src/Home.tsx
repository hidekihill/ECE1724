import { useEffect, useState } from "react"

import Calendar from "./components/calendar/Calendar"
import Header from "./components/calendar/Header"
import Board from "./components/calendar/Board"
import ProjectLive, { type ProjectSnapshot } from "./realtime/ProjectLive"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

type Project = { id: number }

export default function Home() {
    const [notFound, setNotFound] = useState(false)
    const [noProjects, setNoProjects] = useState(false)
    const [liveStatus, setLiveStatus] = useState("Select a project")
    const [liveMessage, setLiveMessage] = useState("")
    const [snapshot, setSnapshot] = useState<ProjectSnapshot>({
        projectId: null,
        resources: {},
        upcoming: [],
    })

    useEffect(() => {
        let cancelled = false
        const projectMatch = window.location.pathname.match(/^\/projects\/(\d+)\/?$/)
        // fetch the current url project id
        if (projectMatch) {
            fetch(`/api/projects/${projectMatch[1]}`)
                .then((response) => {
                    if (response.status === 404) {
                        if (!cancelled) setNotFound(true)
                        return null
                    }
                    if (!response.ok) throw new Error("Could not load project")
                    return response.json() as Promise<Project>
                })
                .catch((error) => {
                    console.error("Could not load project", error)
                })

            return () => { cancelled = true }
        }

        fetch("/api/projects")
            .then((response) => {
                if (!response.ok) throw new Error("Could not load projects")
                return response.json() as Promise<Project[]>
            })
            // Check if the session user has no projects; otherwise navigate to the first project.
            .then((projects) => {
                if (cancelled) return
                if (projects.length === 0) {
                    setNoProjects(true)
                    return
                }
                window.location.replace(`/projects/${projects[0].id}`)
            })
            .catch((error) => {
                console.error("Could not find the user's first project", error)
            })

        return () => { cancelled = true }
    }, [])

    // display if project id issue
    if (notFound || noProjects) {
        return (
            <>
                <Header />
                <main className="flex h-screen items-center justify-center text-balance">
                    <h1>
                    {noProjects
                        ? "You are not a member of any projects yet. Create a project or ask a project owner to invite you."
                        : "Project not found. Select a project from the dropdown navigation menu."}
                    </h1>
                </main>
            </>
        )
    }


    return (
        <>
            <div className="sticky top-0 z-10 bg-background">
                <Header liveStatus={liveStatus} liveMessage={liveMessage} />
            </div>

            <ProjectLive
                onSnapshot={setSnapshot}
                onConnectionChange={(status, message) => {
                    setLiveStatus(status)
                    setLiveMessage(message)
                }}
            />

            {snapshot.projectId !== null && <main className="mx-auto w-full max-w-5xl space-y-4 px-5 py-4">
                <Card>
                    <CardHeader className="pb-2"><CardTitle>Upcoming in the next 24 hours</CardTitle></CardHeader>
                    <CardContent>
                        {snapshot.upcoming.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No tasks or meetings scheduled in the next 24 hours.</p>
                        ) : (
                            <ul className="space-y-2">
                                {snapshot.upcoming.map((item) => (
                                    <li id={`upcoming-${item.kind}-${item.itemId}`} key={`${item.kind}-${item.itemId}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                        <span><span className="font-medium">{item.title}</span><span className="ml-2 text-sm text-muted-foreground">{item.kind}</span></span>
                                        <time className="text-sm text-muted-foreground" dateTime={item.startsAt}>
                                          {new Date(item.startsAt).toLocaleTimeString([], {
                                              hour: "2-digit",
                                              minute: "2-digit",
                                            })}
                                        </time>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>
                <Calendar key={snapshot.projectId} snapshot={snapshot} />
            </main>}

            <div className="flex justify-center w-full p-5">
                <Board items={snapshot.resources.board} projectId={snapshot.projectId} />
            </div>
        </>
    )
}

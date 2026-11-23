import { useEffect, useState } from "react"
import Calendar from "./components/calendar/Calendar"
import Header from "./components/calendar/Header"
import Boxes from "./components/calendar/Boxes"
import ProjectLive, { type ProjectSnapshot } from "./realtime/ProjectLive"
type Project = { id: number }

export default function Home() {
    const [notFound, setNotFound] = useState(false)
    const [snapshot, setSnapshot] = useState<ProjectSnapshot>({
        projectId: null,
        resources: {},
        upcoming: [],
    })

    useEffect(() => {
        let cancelled = false
        const projectMatch = window.location.pathname.match(/^\/projects\/(\d+)\/?$/)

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

            return () => {
                cancelled = true
            }
        }

        fetch("/api/projects")
            .then((response) => {
                if (!response.ok) throw new Error("Could not load projects")
                return response.json() as Promise<Project[]>
            })
            .then((projects) => {
                if (!cancelled && projects.length > 0) {
                    const firstProject = projects.reduce((first, project) =>
                        project.id < first.id ? project : first,
                    )
                    window.location.replace(`/projects/${firstProject.id}`)
                }
            })
            .catch((error) => {
                console.error("Could not find the user's first project", error)
            })

        return () => {
            cancelled = true
        }
    }, [])

    if (notFound) {
        return (
            <>
                <Header />
                <main className="flex h-screen items-center justify-center text-balance"><h1>
                    Project not found. Select a project from the dropdown navigation menu.
                </h1></main>
            </>
        )
    }


    return (
        <>
            <div className="sticky top-0 z-10 bg-background">
                <Header />
            </div>

            <ProjectLive onSnapshot={setSnapshot} />

            <div className="flex-2 justify-self-center-safe w-350 p-5">
                <Calendar key={snapshot.projectId ?? "none"} snapshot={snapshot} />
            </div>

            <div className="flex justify-center w-full p-5">
                <Boxes items={snapshot.resources.board ?? []} />
            </div>
        </>
    )
}

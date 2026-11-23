import { useState } from "react"
import ProjectLive, { type ProjectSnapshot } from "./realtime/ProjectLive"
import Calendar from "./calendar/Calendar"
import Header from "./calendar/Header"
import Boxes from "./calendar/Boxes"

export default function Home() {
    const [snapshot, setSnapshot] = useState<ProjectSnapshot>({ projectId: null, resources: {}, upcoming: [] })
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
              <Boxes items={snapshot.resources.board} />
            </div>
        </>
    )
}

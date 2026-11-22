import Calendar from "./calendar/Calendar"
import Header from "./calendar/Header"
import Boxes from "./calendar/Boxes"

export default function Home() {
    return (
        <>
            <div className="sticky top-0 z-10 bg-background">
                <Header />
            </div>

            <div className="flex-2 justify-self-center-safe w-350 p-5">
                <Calendar />
            </div>

            <div className="flex justify-center w-full p-5">
              <Boxes />
            </div>
        </>
    )
}

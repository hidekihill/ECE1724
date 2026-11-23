import { useState } from "react"
import { EventCalendar } from "../event-calendar"
import AddEvent from "./AddEvent"
import type { NewEventDetails } from "./AddEventCard"

type CalendarEvent = {
  id: string
  title: string
  start: Date
  end: Date
  extendedProps: { description: string }
}

export default function Calendar() {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const selectedEvent = events.find((event) => event.id === selectedEventId) ?? null

  function formatTime(date: Date) {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
  }

  function addEvent(details: NewEventDetails) {
    if (!selectedDate) return

    const [startHour, startMinute] = details.startTime.split(":").map(Number)
    const [endHour, endMinute] = details.endTime.split(":").map(Number)
    const start = new Date(selectedDate)
    start.setHours(startHour, startMinute, 0, 0)
    const end = new Date(selectedDate)
    end.setHours(endHour, endMinute, 0, 0)

    const updatedEvent: CalendarEvent = {
      id: selectedEventId ?? crypto.randomUUID(),
      title: details.title,
      start,
      end,
      extendedProps: { description: details.description },
    }

    setEvents((current) =>
      selectedEventId
        ? current.map((event) => event.id === selectedEventId ? updatedEvent : event)
        : [...current, updatedEvent]
    )
    setSelectedDate(null)
    setSelectedEventId(null)
  }

  return (
    <>
      <EventCalendar
        availableViews={["dayGridMonth", "listWeek"]}
        fixedWeekCount={false}
        editable
        selectable
        events={events}
        dateClick={({ date }) => {
          setSelectedEventId(null)
          setSelectedDate(date)
        }}
        eventClick={({ event }) => {
          const clickedEvent = events.find((item) => item.id === event.id)
          if (!clickedEvent) return
          setSelectedEventId(clickedEvent.id)
          setSelectedDate(clickedEvent.start)
        }}
      />
      <AddEvent
        date={selectedDate}
        open={selectedDate !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedDate(null)
            setSelectedEventId(null)
          }
        }}
        onAddEvent={addEvent}
        eventTitle={selectedEvent?.title ?? null}
        initialValues={selectedEvent ? {
          title: selectedEvent.title,
          description: selectedEvent.extendedProps.description,
          startTime: formatTime(selectedEvent.start),
          endTime: formatTime(selectedEvent.end),
          attendeeIds: [],
        } : null}
      />
    </>
  )
}

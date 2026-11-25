import { useState } from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import AddEventCard, { type NewEventDetails } from "./AddEventCard"

type AddEventProps = {
  date: Date | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onAddEvent: (details: NewEventDetails) => Promise<boolean>
  onDeleteMeeting: () => Promise<boolean>
  deadlineOnly: boolean
  eventTitle: string | null
  initialValues: NewEventDetails | null
  attachmentParent: { kind: "task" | "meeting"; id: number } | null
}

export default function AddEvent({
  date,
  open,
  onOpenChange,
  onAddEvent,
  onDeleteMeeting,
  deadlineOnly,
  eventTitle,
  initialValues,
  attachmentParent,
}: AddEventProps) {
  const [comboboxContainer, setComboboxContainer] = useState<HTMLDivElement | null>(null)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:sm:max-w-xs">
        <SheetHeader>
          <SheetTitle>{eventTitle ?? "Add meeting"}</SheetTitle>
          <SheetDescription>
            {date ? date.toLocaleDateString() : "Add an event to the calendar."}
          </SheetDescription>
        </SheetHeader>
        <div ref={setComboboxContainer} className="p-4 pt-0">
          <AddEventCard
            onSubmit={onAddEvent}
            onDeleteMeeting={onDeleteMeeting}
            deadlineOnly={deadlineOnly}
            comboboxContainer={comboboxContainer}
            initialValues={initialValues}
            open={open}
            attachmentParent={attachmentParent}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}

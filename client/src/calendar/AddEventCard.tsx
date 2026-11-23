import { useEffect, useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"

export type NewEventDetails = {
  title: string
  description: string
  startTime: string
  endTime: string
}

type AddEventCardProps = {
  onSubmit: (details: NewEventDetails) => Promise<boolean>
  deadlineOnly: boolean
  comboboxContainer: HTMLElement | null
  initialValues: NewEventDetails | null
  open: boolean
}

export default function AddEventCard({
  onSubmit,
  deadlineOnly,
  comboboxContainer,
  initialValues,
  open,
}: AddEventCardProps) {
  const [submitting, setSubmitting] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [startTime, setStartTime] = useState<string | null>(null)
  const [endTime, setEndTime] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle(initialValues?.title ?? "")
    setDescription(initialValues?.description ?? "")
    setStartTime(initialValues?.startTime ?? null)
    setEndTime(initialValues?.endTime ?? null)
  }, [open, initialValues?.title, initialValues?.description, initialValues?.startTime, initialValues?.endTime])

  const items = Array.from({ length: 65 }, (_, index) => {
    const totalMinutes = 8 * 60 + index * 15
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
  })

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || !title.trim() || !startTime || (!deadlineOnly && (!endTime || endTime <= startTime))) return

    setSubmitting(true)
    let saved = false
    try { saved = await onSubmit({ title: title.trim(), description: description.trim(), startTime, endTime: endTime ?? startTime }) }
    finally { setSubmitting(false) }
    if (!saved) return
    setTitle("")
    setDescription("")
    setStartTime(null)
    setEndTime(null)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label htmlFor="event-title" className="mb-1 block text-sm font-medium">Title</label>
        <Input
          id="event-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Group meeting, project submission, etc."
          required
        />
      </div>

      <div>
        <label htmlFor="event-description" className="mb-1 block text-sm font-medium">Description</label>
        <textarea
          id="event-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="min-h-20 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          placeholder="Optional extended description. What do you want to discuss or accomplish?"
        />
      </div>

      <div>
        <h2 className="mb-1 text-sm font-medium">Time</h2>
        <div className="flex gap-3">
          {[
            { label: deadlineOnly ? "Deadline" : "Start", value: startTime, onChange: setStartTime },
            { label: "End", value: endTime, onChange: setEndTime },
          ].filter(({ label }) => !deadlineOnly || label !== "End").map(({ label, value, onChange }) => (
            <div key={label} className="min-w-0 flex-1">
              <label className="mb-1 block text-sm">{label}</label>
              <Combobox
                items={items}
                value={value}
                onValueChange={(time) => onChange(time ?? null)}
              >
                <ComboboxInput placeholder={label} showTrigger className="w-full" />
                <ComboboxContent container={comboboxContainer}>
                  <ComboboxEmpty>No matching time.</ComboboxEmpty>
                  <ComboboxList>
                    {(time: string) => (
                      <ComboboxItem key={time} value={time}>{time}</ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </div>
          ))}
        </div>
        {!deadlineOnly && startTime && endTime && endTime <= startTime && (
          <p className="mt-1 text-sm text-destructive">End time must be after start time.</p>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting || !title.trim() || !startTime || (!deadlineOnly && (!endTime || endTime <= startTime))}>
          Save
        </Button>
      </div>
    </form>
  )
}

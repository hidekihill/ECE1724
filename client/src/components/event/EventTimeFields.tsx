import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"

type EventTimeFieldsProps = {
  deadlineOnly: boolean
  startTime: string | null
  endTime: string | null
  onStartTimeChange: (value: string | null) => void
  onEndTimeChange: (value: string | null) => void
  comboboxContainer: HTMLElement | null
}

const times = Array.from({ length: 65 }, (_, index) => {
  const totalMinutes = 8 * 60 + index * 15
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`
})

export default function EventTimeFields({
  deadlineOnly,
  startTime,
  endTime,
  onStartTimeChange,
  onEndTimeChange,
  comboboxContainer,
}: EventTimeFieldsProps) {
  const fields = [
    { label: deadlineOnly ? "Deadline" : "Start", value: startTime, onChange: onStartTimeChange },
    { label: "End", value: endTime, onChange: onEndTimeChange },
  ].filter(({ label }) => !deadlineOnly || label !== "End")

  return (
    <div>
      <h2 className="mb-1 text-sm font-medium">Time</h2>
      <div className="flex gap-3">
        {fields.map(({ label, value, onChange }) => (
          <div key={label} className="min-w-0 flex-1">
            <label className="mb-1 block text-sm">{label}</label>
            <Combobox items={times} value={value} onValueChange={(time) => onChange(time ?? null)}>
              <ComboboxInput placeholder={label} showTrigger className="w-full" />
              <ComboboxContent container={comboboxContainer}>
                <ComboboxEmpty>No matching time.</ComboboxEmpty>
                <ComboboxList>{(time: string) => <ComboboxItem key={time} value={time}>{time}</ComboboxItem>}</ComboboxList>
              </ComboboxContent>
            </Combobox>
          </div>
        ))}
      </div>
      {!deadlineOnly && startTime && endTime && endTime <= startTime && (
        <p className="mt-1 text-sm text-destructive">End time must be after start time.</p>
      )}
    </div>
  )
}

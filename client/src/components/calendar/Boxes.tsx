import { useState, type FormEvent } from "react"
import type { SharedItem } from "../../realtime/ProjectLive"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const sections = [
  { key: "objective", tab: "objectives", label: "Objectives" },
  { key: "decision", tab: "decisions", label: "Decisions" },
  { key: "open_item", tab: "open-items", label: "Open Items" },
  { key: "checkpoint", tab: "checkpoints", label: "Checkpoints" },
] as const

export default function Boxes({ items, projectId }: { items?: SharedItem[]; projectId: number | null }) {
  const [section, setSection] = useState<(typeof sections)[number]["key"]>("objective")
  const [text, setText] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [editingItemId, setEditingItemId] = useState<number | null>(null)
  const [editText, setEditText] = useState("")

  async function editItem(event: FormEvent<HTMLFormElement>, itemId: number) {
    event.preventDefault()
    if (projectId === null || !editText.trim() || saving) return
    setSaving(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${projectId}/board-items/${itemId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: editText.trim() }),
      })
      if (!response.ok) throw new Error("Could not update board item")
      setEditingItemId(null)
      setEditText("")
      window.dispatchEvent(new Event("project:data-saved"))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update board item")
    } finally {
      setSaving(false)
    }
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (projectId === null || !text.trim() || saving) return
    setSaving(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${projectId}/board-items`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, text: text.trim() }),
      })
      if (!response.ok) throw new Error("Could not save board item")
      setText("")
      window.dispatchEvent(new Event("project:data-saved"))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save board item")
    } finally {
      setSaving(false)
    }
  }

  const content = (key: string) => items === undefined
    ? <p>Select a project to view its board.</p>
    : <ul className="space-y-2">{items.filter((item) => item.section === key).map((item) => (
      <li key={item.id} className="flex items-center justify-between gap-3">
        {editingItemId === item.id ? (
          <form onSubmit={(event) => void editItem(event, item.id)} className="flex w-full gap-2">
            <Input aria-label={`Edit board item ${item.id}`} value={editText} onChange={(event) => setEditText(event.target.value)} autoFocus />
            <Button type="submit" disabled={saving || !editText.trim()}>{saving ? "Saving…" : "Save"}</Button>
            <Button type="button" variant="outline" disabled={saving} onClick={() => {
              setEditingItemId(null)
              setEditText("")
              setError("")
            }}>Cancel</Button>
          </form>
        ) : (
          <>
            <span>{item.text}</span>
            <div className="flex items-center gap-3">
              {item.taskCount !== undefined && key === "checkpoint" && <span className="text-muted-foreground">{item.taskCount} tasks</span>}
              {projectId !== null && <Button type="button" variant="outline" size="sm" onClick={() => {
                setEditingItemId(item.id)
                setEditText(item.text ?? "")
                setError("")
              }}>Edit</Button>}
            </div>
          </>
        )}
      </li>
    ))}</ul>

  return (
    <Tabs value={sections.find((item) => item.key === section)?.tab} onValueChange={(tab) => {
      const selected = sections.find((item) => item.tab === tab)
      if (selected) setSection(selected.key)
    }}>
      <TabsList>{sections.map((item) => <TabsTrigger key={item.key} value={item.tab}>{item.label}</TabsTrigger>)}</TabsList>
      {sections.map((item) => <TabsContent key={item.key} value={item.tab}>
        <Card className="max-w-150 text-balance">
          <CardHeader><CardTitle>{item.label}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {content(item.key)}
            {projectId !== null && <form onSubmit={addItem} className="flex gap-2">
              <Input aria-label={`${item.label} text`} value={text} onChange={(event) => setText(event.target.value)} placeholder={`Add ${item.label.toLowerCase()}…`} />
              <Button type="submit" disabled={saving || !text.trim()}>{saving ? "Saving…" : "Add"}</Button>
            </form>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </CardContent>
        </Card>
      </TabsContent>)}
    </Tabs>
  )
}

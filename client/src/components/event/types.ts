export type NewEventDetails = {
  title: string
  description: string
  startTime: string
  endTime: string
  attendeeIds: string[]
  boardItemIds: number[]
  files?: File[]
}

export type BoardItem = {
  id: number
  section: "objective" | "decision" | "checkpoint" | "open_item"
  text: string
}

export type ProjectMember = {
  userId: string
  name: string
  email: string
  role: "owner" | "member"
}

export type AttachmentRecord = {
  id: number
  fileName: string
  fileType: string
  fileSize: number
  uploadedAt: string
}

export type AttachmentParent = { kind: "task" | "meeting"; id: number }

// Rules for attachment files: which files we accept, and where each one lives in Spaces.
//
// Every file is stored under its project, then its task or meeting:
//   projects/<projectId>/tasks/<taskId>/<random id>-<file name>
//   projects/<projectId>/meetings/<meetingId>/<random id>-<file name>
// Keeping the project first means all of a project's files can be deleted in one go.
import { randomUUID } from "node:crypto";
import { spaces } from "./spaces.js";

// Allowed file types (as in the API contract): PDF, PNG, JPEG, Word, PowerPoint and plain text.
export const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
] as const;

// 10 MB.
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

// What an attachment hangs off: a task or a meeting.
export type ParentKind = "tasks" | "meetings";

// The folder for one task's or meeting's files. Ends with "/" so task 1 never matches task 10.
export function parentPrefix(projectId: number, kind: ParentKind, parentId: number): string {
  return `projects/${projectId}/${kind}/${parentId}/`;
}

// Keep the name readable but safe to use in a link: no folders, spaces or unusual characters.
export function safeFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-.]+/, "");
  return cleaned.slice(-100) || "file";
}

// A new, unique place to store one file. The random id stops two files with the same name
// from overwriting each other, and makes the key impossible to guess.
export function buildStorageKey(projectId: number, kind: ParentKind, parentId: number, fileName: string): string {
  return `${parentPrefix(projectId, kind, parentId)}${randomUUID()}-${safeFileName(fileName)}`;
}

// Delete all of a project's files from Spaces. Call this before deleting the project itself:
// the database removes the attachment rows on its own, but not the files.
export async function deleteProjectFiles(projectId: number): Promise<number> {
  return spaces.deleteFilesWithPrefix(`projects/${projectId}/`);
}

// Delete all of one task's files from Spaces. Call this before deleting the task itself.
export async function deleteTaskFiles(projectId: number, taskId: number): Promise<number> {
  return spaces.deleteFilesWithPrefix(parentPrefix(projectId, "tasks", taskId));
}

// Delete all of one meeting's files from Spaces. Call this before deleting the meeting itself.
export async function deleteMeetingFiles(projectId: number, meetingId: number): Promise<number> {
  return spaces.deleteFilesWithPrefix(parentPrefix(projectId, "meetings", meetingId));
}

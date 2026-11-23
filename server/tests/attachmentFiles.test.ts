// Unit tests for the attachment file rules. No database or Spaces needed.
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import {
  buildStorageKey,
  deleteMeetingFiles,
  deleteProjectFiles,
  deleteTaskFiles,
  parentPrefix,
  safeFileName,
} from "../src/lib/attachmentFiles.js";
import { spaces } from "../src/lib/spaces.js";

afterEach(() => mock.restoreAll());

test("files are stored under their project, then their task or meeting", () => {
  assert.equal(parentPrefix(7, "tasks", 12), "projects/7/tasks/12/");
  assert.equal(parentPrefix(7, "meetings", 3), "projects/7/meetings/3/");
});

test("a storage key keeps the file name and is different every time", () => {
  const first = buildStorageKey(7, "tasks", 12, "notes.pdf");
  const second = buildStorageKey(7, "tasks", 12, "notes.pdf");

  assert.match(first, /^projects\/7\/tasks\/12\/[0-9a-f-]{36}-notes\.pdf$/);
  assert.notEqual(first, second);
});

test("file names are made safe for storage", () => {
  assert.equal(safeFileName("Meeting notes (final).pdf"), "Meeting-notes-final-.pdf");
  assert.equal(safeFileName("../../etc/passwd"), "passwd");
  assert.equal(safeFileName("C:\\Users\\me\\report.docx"), "report.docx");
  assert.equal(safeFileName("..."), "file");
  assert.equal(safeFileName("a".repeat(300) + ".txt").length, 100);
});

test("deleteProjectFiles removes only that project's folder", async () => {
  const remove = mock.method(spaces, "deleteFilesWithPrefix", async () => 4);

  assert.equal(await deleteProjectFiles(1), 4);
  // The trailing slash matters: "projects/1/" must not match project 10.
  assert.deepEqual(remove.mock.calls[0].arguments, ["projects/1/"]);
});

test("deleteTaskFiles and deleteMeetingFiles remove only that task's or meeting's folder", async () => {
  const remove = mock.method(spaces, "deleteFilesWithPrefix", async () => 2);

  assert.equal(await deleteTaskFiles(7, 12), 2);
  assert.equal(await deleteMeetingFiles(7, 3), 2);
  // The trailing slash matters: task 12 must not match task 120.
  assert.deepEqual(remove.mock.calls[0].arguments, ["projects/7/tasks/12/"]);
  assert.deepEqual(remove.mock.calls[1].arguments, ["projects/7/meetings/3/"]);
});

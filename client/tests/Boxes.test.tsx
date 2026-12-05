// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Boxes from "../src/components/calendar/Boxes";

const items = [
  { id: 1, section: "objective", text: "Ship a lightweight planner" },
  { id: 2, section: "decision", text: "Use PostgreSQL" },
];

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn(async () => new Response("{}", { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test("without a project the board asks the user to pick one and hides the form", () => {
  render(<Boxes items={undefined} projectId={null} />);
  expect(screen.getByText("Select a project to view its board.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Add" })).toBeNull();
});

test("each section only lists its own items", () => {
  render(<Boxes items={items} projectId={7} />);
  expect(screen.getByText("Ship a lightweight planner")).toBeTruthy();
  expect(screen.queryByText("Use PostgreSQL")).toBeNull();
});

test("adding an item posts it to the project's board and asks the page to reload", async () => {
  const saved = vi.fn();
  window.addEventListener("project:data-saved", saved);
  render(<Boxes items={items} projectId={7} />);

  fireEvent.change(screen.getByLabelText("Objectives text"), { target: { value: "  Pass the final review  " } });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));

  await waitFor(() => expect(saved).toHaveBeenCalled());
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/projects/7/board-items");
  expect(options.method).toBe("POST");
  expect(JSON.parse(options.body)).toEqual({ section: "objective", text: "Pass the final review" });
  window.removeEventListener("project:data-saved", saved);
});

test("the Add button stays disabled for blank text", () => {
  render(<Boxes items={items} projectId={7} />);
  fireEvent.change(screen.getByLabelText("Objectives text"), { target: { value: "   " } });
  expect((screen.getByRole("button", { name: "Add" }) as HTMLButtonElement).disabled).toBe(true);
});

test("a failed save shows an error and keeps the typed text", async () => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
  render(<Boxes items={items} projectId={7} />);

  fireEvent.change(screen.getByLabelText("Objectives text"), { target: { value: "Pass the final review" } });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));

  expect((await screen.findByRole("alert")).textContent).toBe("Could not save board item");
  expect((screen.getByLabelText("Objectives text") as HTMLInputElement).value).toBe("Pass the final review");
});

test("editing an item sends only the new text", async () => {
  render(<Boxes items={items} projectId={7} />);
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  fireEvent.change(screen.getByLabelText("Edit board item 1"), { target: { value: "Ship it" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/projects/7/board-items/1");
  expect(options.method).toBe("PATCH");
  expect(JSON.parse(options.body)).toEqual({ text: "Ship it" });
});

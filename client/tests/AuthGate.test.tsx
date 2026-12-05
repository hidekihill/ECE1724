// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import AuthGate from "../src/AuthGate";

// The session that useSession() reports, set by each test.
const session = vi.hoisted(() => ({ value: { data: null as unknown, isPending: false } }));
vi.mock("../src/lib/auth-client", () => ({ authClient: { useSession: () => session.value } }));
vi.mock("../src/Home", () => ({ default: () => <p>Project home</p> }));
vi.mock("../src/components/calendar/Login", () => ({ Login: () => <p>Login form</p> }));

afterEach(cleanup);

test("shows a loading message while the session is being checked", () => {
  session.value = { data: null, isPending: true };
  render(<AuthGate />);
  expect(screen.getByText("Loading...")).toBeTruthy();
});

test("shows the login form when nobody is logged in", () => {
  session.value = { data: null, isPending: false };
  render(<AuthGate />);
  expect(screen.getByText("Login form")).toBeTruthy();
  expect(screen.queryByText("Project home")).toBeNull();
});

test("shows the app once a user is logged in", () => {
  session.value = { data: { user: { id: "u1", name: "Son" } }, isPending: false };
  render(<AuthGate />);
  expect(screen.getByText("Project home")).toBeTruthy();
  expect(screen.queryByText("Login form")).toBeNull();
});

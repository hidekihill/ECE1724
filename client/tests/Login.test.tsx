// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Login } from "../src/components/calendar/Login";

// A fake Better Auth client, so no request reaches a server.
const auth = vi.hoisted(() => ({ signIn: vi.fn(), signUp: vi.fn() }));
vi.mock("../src/lib/auth-client", () => ({
  authClient: { signIn: { email: auth.signIn }, signUp: { email: auth.signUp } },
}));

beforeEach(() => {
  auth.signIn.mockResolvedValue({ data: {}, error: null });
  auth.signUp.mockResolvedValue({ data: {}, error: null });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("logging in sends the email and password to Better Auth", async () => {
  render(<Login />);
  fill("Email", "son@example.com");
  fill("Password", "password123");
  fireEvent.click(screen.getByRole("button", { name: "Login" }));

  await waitFor(() => expect(auth.signIn).toHaveBeenCalledWith({ email: "son@example.com", password: "password123" }));
  expect(auth.signUp).not.toHaveBeenCalled();
});

test("a failed login shows Better Auth's error message", async () => {
  auth.signIn.mockResolvedValue({ data: null, error: { message: "Invalid email or password" } });
  render(<Login />);
  fill("Email", "son@example.com");
  fill("Password", "wrong-password");
  fireEvent.click(screen.getByRole("button", { name: "Login" }));

  expect((await screen.findByRole("alert")).textContent).toBe("Invalid email or password");
});

test("an unreachable server shows a clear message", async () => {
  auth.signIn.mockRejectedValue(new Error("Failed to fetch"));
  render(<Login />);
  fill("Email", "son@example.com");
  fill("Password", "password123");
  fireEvent.click(screen.getByRole("button", { name: "Login" }));

  expect((await screen.findByRole("alert")).textContent).toMatch(/Could not reach the server/);
});

test("switching to sign up adds the name field and does not submit the form", async () => {
  render(<Login />);
  fill("Email", "new@example.com");
  fill("Password", "password123");
  fireEvent.click(screen.getByRole("button", { name: "Click to sign up." }));

  expect(screen.getByLabelText("Name")).toBeTruthy();
  expect(auth.signIn).not.toHaveBeenCalled();

  fill("Name", "New Member");
  fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
  await waitFor(() =>
    expect(auth.signUp).toHaveBeenCalledWith({ name: "New Member", email: "new@example.com", password: "password123" }),
  );
});

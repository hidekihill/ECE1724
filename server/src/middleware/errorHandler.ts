// Shared error handling, so every error response has the same shape as Better Auth's errors:
//   { "message": "Not a member of this project", "code": "FORBIDDEN" }
import type { NextFunction, Request, Response } from "express";
import type { z } from "zod";

// Default code for each status, so routes only need to pass a status and a message.
const codes: Record<number, string> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  500: "INTERNAL_SERVER_ERROR",
};

// Throw this from any route to return a specific status code, e.g.
//   throw new HttpError(403, "Not a member of this project");
// Pass a code only when the frontend needs to tell two errors apart, e.g.
//   throw new HttpError(409, "The last owner cannot leave", "LAST_OWNER");
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = codes[status] ?? "ERROR",
  ) {
    super(message);
  }
}

export function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);

  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join(".");
    throw new HttpError(400, field ? `${field}: ${issue.message}` : issue.message);
  }

  return result.data;
}

// Runs when no route matched the request.
export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new HttpError(404, "Not found"));
}

// Runs when a route throws or calls next(err). Express requires all four arguments.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message, code: err.code });
    return;
  }

  // Malformed JSON bodies and similar errors raised by Express itself carry a 4xx status.
  const status = (err as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    res.status(status).json({ message: "Bad request", code: codes[400] });
    return;
  }

  console.error(err);
  res.status(500).json({ message: "Internal server error", code: codes[500] });
}

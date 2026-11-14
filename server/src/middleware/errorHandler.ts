// Shared error handling, so every error response has the same shape:
//   { "error": "message" }
import type { NextFunction, Request, Response } from "express";

// Throw this from any route to return a specific status code, e.g.
//   throw new HttpError(403, "Not a member of this project");
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Runs when no route matched the request.
export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new HttpError(404, "Not found"));
}

// Runs when a route throws or calls next(err). Express requires all four arguments.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  // Malformed JSON bodies and similar errors raised by Express itself carry a 4xx status.
  const status = (err as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    res.status(status).json({ error: "Bad request" });
    return;
  }

  console.error(err);
  res.status(500).json({ error: "Internal server error" });
}

import { Response } from 'express';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface ApiErrorPayload {
  error: string;
  code: ErrorCode;
  details?: unknown;
}

export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  error: string,
  details?: unknown
): void {
  const body: ApiErrorPayload = { error, code };
  if (details !== undefined) {
    body.details = details;
  }
  res.status(status).json(body);
}

export function handleRouteError(
  res: Response,
  err: unknown,
  fallbackMessage: string,
  status = 500,
  code: ErrorCode = 'INTERNAL_ERROR'
): void {
  const message = err instanceof Error ? err.message : fallbackMessage;
  if (status >= 500) {
    console.error(`[API Error] ${fallbackMessage}:`, err);
  }
  sendError(res, status, code, message);
}

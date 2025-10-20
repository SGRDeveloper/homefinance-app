export class HttpError extends Error {
  status: number;
  code?: string | undefined;
  details?: unknown;
  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message); this.status = status; this.code = code; this.details = details;
  }
}
export const NotFound = (msg = "Not found") => new HttpError(404, msg);
export const BadRequest = (msg = "Bad request", d?: unknown) => new HttpError(400, msg, undefined, d);
export const Conflict = (msg = "Conflict") => new HttpError(409, msg);

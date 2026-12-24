import 'server-only';

/** An error whose Hebrew message is meant to be shown on the screen. */
export class SiteError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export class AuthorizationError extends Error {
  readonly status: 401 | 403;
  readonly code?: string;

  constructor(status: 401 | 403, message: string, code?: string) {
    super(message);
    this.name = 'AuthorizationError';
    this.status = status;
    this.code = code;
  }
}

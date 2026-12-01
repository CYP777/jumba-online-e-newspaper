import type { Role } from "../common/roles";

declare global {
  namespace Express {
    interface Request {
      /** Set by the authenticate middleware from a verified access token. */
      user?: { id: string; role: Role };
    }
  }
}

export {};

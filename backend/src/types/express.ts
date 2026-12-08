// Adds the authenticated user, set only by the authenticate middleware, to Express requests.
declare global {
  namespace Express {
    interface Request {
      user?: { id: string };
    }
  }
}

export {};

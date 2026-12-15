// Ajoute aux requêtes Express l'utilisateur authentifié, renseigné uniquement par le middleware authenticate.
declare global {
  namespace Express {
    interface Request {
      user?: { id: string };
    }
  }
}

export {};

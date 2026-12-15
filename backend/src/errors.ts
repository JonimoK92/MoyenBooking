/** Erreur portant un statut HTTP et un code stable lisible par machine, rendue par le gestionnaire d'erreurs. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

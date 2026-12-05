import "server-only";

/** Erreur d'import présentée telle quelle à l'utilisateur, avec son code HTTP. */
export class CvImportError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

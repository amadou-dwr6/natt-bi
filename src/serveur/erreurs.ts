export type CodeErreur = "INVALIDE" | "INTERDIT" | "INTROUVABLE" | "DOUBLE_PAIEMENT" | "CONFLIT";

/** Erreur attendue, dont le message est destiné à la personne qui utilise l'application. */
export class ErreurMetier extends Error {
  override name = "ErreurMetier";
  constructor(
    readonly code: CodeErreur,
    message: string,
  ) {
    super(message);
  }
}

/** Volontairement identique pour « n'existe pas » et « pas membre » : on ne révèle rien. */
export const introuvable = () => new ErreurMetier("INTROUVABLE", "Cette tontine est introuvable.");
export const interdit = () => new ErreurMetier("INTERDIT", "Votre rôle ne permet pas cette action.");
export const invalide = (message: string) => new ErreurMetier("INVALIDE", message);

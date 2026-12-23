import { joursEntre, type DateCivile } from "./dates";
import { exigerEntier, formaterFCFA, pourcentageEntier } from "./montants";

export const TYPES_PENALITE = ["aucune", "fixe", "pourcentage", "par_jour"] as const;
export type TypePenalite = (typeof TYPES_PENALITE)[number];

export type ReglePenalite = {
  type: TypePenalite;
  /** FCFA pour « fixe » et « par_jour », points de pourcentage pour « pourcentage ». */
  valeur: number;
  /** Jours de grâce après l'échéance, pendant lesquels aucune pénalité ne court. */
  grace: number;
};

/**
 * Pénalité due pour un paiement fait le `jour`. La pénalité journalière est plafonnée
 * au montant de la cotisation : un retard ne peut pas coûter plus que la part elle-même.
 */
export function calculerPenalite(
  regle: ReglePenalite,
  montant: number,
  echeance: DateCivile,
  jour: DateCivile,
): number {
  exigerEntier(montant);
  exigerEntier(regle.valeur, "pénalité");
  exigerEntier(regle.grace, "délai de grâce");
  const joursPenalises = joursEntre(echeance, jour) - regle.grace;
  if (joursPenalises <= 0) return 0;
  switch (regle.type) {
    case "aucune":
      return 0;
    case "fixe":
      return regle.valeur;
    case "pourcentage":
      return pourcentageEntier(montant, regle.valeur);
    case "par_jour":
      return Math.min(exigerEntier(regle.valeur * joursPenalises), montant);
  }
}

export function decrirePenalite(regle: ReglePenalite): string {
  if (regle.type === "aucune") return "Aucune pénalité";
  const grace =
    regle.grace === 0 ? "dès le lendemain de l’échéance" : `après ${regle.grace} jour${regle.grace > 1 ? "s" : ""} de grâce`;
  const quoi =
    regle.type === "fixe"
      ? `${formaterFCFA(regle.valeur)} par retard`
      : regle.type === "pourcentage"
        ? `${regle.valeur} % de la cotisation`
        : `${formaterFCFA(regle.valeur)} par jour de retard`;
  return `${quoi}, ${grace}`;
}

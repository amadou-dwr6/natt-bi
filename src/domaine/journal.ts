import { createHash } from "node:crypto";
import { calculerPenalite, type ReglePenalite } from "./penalites";
import type { DateCivile } from "./dates";

export const TYPES_ECRITURE = ["cotisation", "penalite", "versement", "annulation", "evenement"] as const;
export type TypeEcriture = (typeof TYPES_ECRITURE)[number];
export type Compte = "cagnotte" | "penalites" | "aucun";

export const MODES = ["especes", "mobile", "virement"] as const;
export type Mode = (typeof MODES)[number];
export const LIBELLE_MODE: Record<Mode, string> = {
  especes: "Espèces (simulé)",
  mobile: "Mobile money (simulé)",
  virement: "Virement (simulé)",
};

/** Montant signé : positif quand la caisse reçoit, négatif quand elle verse. */
export type Ecriture = {
  id: string;
  tontineId: string;
  rang: number;
  type: TypeEcriture;
  compte: Compte;
  montant: number;
  tourId: string | null;
  membreId: string | null;
  acteurId: string;
  annuleId: string | null;
  mode: Mode | null;
  note: string;
  creeLe: number;
  empreintePrecedente: string;
  empreinte: string;
};

export const EMPREINTE_ORIGINE = "0".repeat(64);

export function calculerEmpreinte(e: Omit<Ecriture, "empreinte">): string {
  // Tableau et non objet : l'ordre des champs doit être stable pour toujours.
  const contenu = JSON.stringify([
    e.empreintePrecedente, e.id, e.tontineId, e.rang, e.type, e.compte, e.montant,
    e.tourId, e.membreId, e.acteurId, e.annuleId, e.mode, e.note, e.creeLe,
  ]);
  return createHash("sha256").update(contenu).digest("hex");
}

export type Verification = { integre: true } | { integre: false; rang: number };

/** Relit la chaîne depuis l'origine. `ecritures` doit être triée par rang croissant. */
export function verifierChaine(ecritures: readonly Ecriture[]): Verification {
  let precedente = EMPREINTE_ORIGINE;
  let rang = 1;
  for (const e of ecritures) {
    if (e.rang !== rang || e.empreintePrecedente !== precedente || calculerEmpreinte(e) !== e.empreinte) {
      return { integre: false, rang };
    }
    precedente = e.empreinte;
    rang++;
  }
  return { integre: true };
}

/** Écritures d'argent encore en vigueur, c'est-à-dire non compensées par une écriture inverse. */
export function ecrituresActives(ecritures: readonly Ecriture[]): Ecriture[] {
  const annulees = new Set(ecritures.map((e) => e.annuleId).filter((id) => id !== null));
  return ecritures.filter((e) => e.type !== "annulation" && e.type !== "evenement" && !annulees.has(e.id));
}

export function solde(ecritures: readonly Ecriture[], compte: Exclude<Compte, "aucun">): number {
  return ecritures.reduce((s, e) => (e.compte === compte ? s + e.montant : s), 0);
}

export type StatutCotisation = "paye" | "en_attente" | "en_retard" | "a_venir";
export const LIBELLE_STATUT: Record<StatutCotisation, string> = {
  paye: "Payé",
  en_attente: "En attente",
  en_retard: "En retard",
  a_venir: "À venir",
};

export function statutCotisation(p: {
  payee: boolean;
  ouvert: boolean;
  echeance: DateCivile;
  aujourdhui: DateCivile;
}): StatutCotisation {
  if (p.payee) return "paye";
  if (p.aujourdhui > p.echeance) return "en_retard";
  return p.ouvert ? "en_attente" : "a_venir";
}

export type LigneCotisation = {
  membreId: string;
  statut: StatutCotisation;
  /** Écriture de cotisation en vigueur, si payé. */
  cotisation: Ecriture | null;
  penalite: Ecriture | null;
  /** Pénalité qui serait ajoutée si le paiement avait lieu aujourd'hui. */
  penaliteDue: number;
};

export function lignesDuTour(p: {
  tour: { id: string; echeance: DateCivile };
  membres: readonly { id: string }[];
  actives: readonly Ecriture[];
  montant: number;
  regle: ReglePenalite;
  ouvert: boolean;
  aujourdhui: DateCivile;
}): LigneCotisation[] {
  const trouver = (type: TypeEcriture, membreId: string) =>
    p.actives.find((e) => e.type === type && e.tourId === p.tour.id && e.membreId === membreId) ?? null;
  return p.membres.map(({ id }) => {
    const cotisation = trouver("cotisation", id);
    return {
      membreId: id,
      cotisation,
      penalite: trouver("penalite", id),
      statut: statutCotisation({
        payee: cotisation !== null,
        ouvert: p.ouvert,
        echeance: p.tour.echeance,
        aujourdhui: p.aujourdhui,
      }),
      penaliteDue: cotisation ? 0 : calculerPenalite(p.regle, p.montant, p.tour.echeance, p.aujourdhui),
    };
  });
}

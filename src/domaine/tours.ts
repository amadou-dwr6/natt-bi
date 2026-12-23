import { createHash } from "node:crypto";
import { echeanceDuTour, type DateCivile, type Frequence } from "./dates";

export const ORDRES = ["tirage", "tirage_par_tour", "fixe"] as const;
export type Ordre = (typeof ORDRES)[number];
export const LIBELLE_ORDRE: Record<Ordre, string> = {
  tirage: "Tiré au sort au démarrage",
  tirage_par_tour: "Tiré au sort à chaque tour",
  fixe: "Fixé par le gérant",
};

/** `beneficiaireId` vaut null tant que le tirage du tour n'a pas eu lieu. */
export type TourPlanifie = { numero: number; beneficiaireId: string | null; echeance: DateCivile };

/**
 * Tirage vérifiable : les membres sont triés par sha256(graine:membre). La graine est tirée
 * une seule fois au démarrage puis publiée, donc n'importe qui peut refaire le calcul.
 */
export function tirerOrdre(graine: string, membres: readonly string[]): string[] {
  const cle = (id: string) => createHash("sha256").update(`${graine}:${id}`).digest("hex");
  return membres
    .map((id) => ({ id, cle: cle(id) }))
    .sort((a, b) => (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0))
    .map((m) => m.id);
}

export function planifierTours(
  ordre: readonly (string | null)[],
  premiere: DateCivile,
  frequence: Frequence,
): TourPlanifie[] {
  const connus = ordre.filter((id) => id !== null);
  if (new Set(connus).size !== connus.length) {
    throw new Error("Un membre ne peut être bénéficiaire que d’un seul tour");
  }
  return ordre.map((beneficiaireId, i) => ({
    numero: i + 1,
    beneficiaireId,
    echeance: echeanceDuTour(premiere, frequence, i + 1),
  }));
}

/** Membres qui peuvent encore être tirés au tour `numero` : ceux qu'aucun autre tour n'a désignés. */
export function membresATirer(
  membres: readonly string[],
  tours: readonly { numero: number; beneficiaireId: string | null }[],
  numero: number,
): string[] {
  const servis = new Set(tours.filter((t) => t.numero !== numero).map((t) => t.beneficiaireId));
  return membres.filter((id) => !servis.has(id));
}

/** Le tour courant est le premier dont la cagnotte n'est pas versée ; null si tout est versé. */
export function numeroTourCourant(nombreTours: number, verses: ReadonlySet<number>): number | null {
  for (let n = 1; n <= nombreTours; n++) if (!verses.has(n)) return n;
  return null;
}

/**
 * Un tour accepte des cotisations dès que le précédent est échu, même si celui-ci attend
 * encore un retardataire : les autres membres ne doivent pas être bloqués.
 */
export function tourOuvert(
  tours: readonly { numero: number; echeance: DateCivile }[],
  numero: number,
  courant: number | null,
  aujourdhui: DateCivile,
): boolean {
  if (courant === null) return true;
  if (numero <= courant) return true;
  const precedent = tours.find((t) => t.numero === numero - 1);
  return precedent !== undefined && precedent.echeance < aujourdhui;
}

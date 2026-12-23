import { createHash } from "node:crypto";
import { echeanceDuTour, type DateCivile, type Frequence } from "./dates";

export type TourPlanifie = { numero: number; beneficiaireId: string; echeance: DateCivile };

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
  ordre: readonly string[],
  premiere: DateCivile,
  frequence: Frequence,
): TourPlanifie[] {
  if (new Set(ordre).size !== ordre.length) {
    throw new Error("Un membre ne peut être bénéficiaire que d’un seul tour");
  }
  return ordre.map((beneficiaireId, i) => ({
    numero: i + 1,
    beneficiaireId,
    echeance: echeanceDuTour(premiere, frequence, i + 1),
  }));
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

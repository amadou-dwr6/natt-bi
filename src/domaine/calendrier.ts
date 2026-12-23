import { ajouterJours, ajouterMois, joursEntre, type DateCivile } from "./dates";

/** Semaines du mois, du lundi au dimanche ; null hors du mois. `premier` est le 1er du mois. */
export function grilleDuMois(premier: DateCivile): (DateCivile | null)[][] {
  const decalage = (new Date(`${premier}T00:00:00Z`).getUTCDay() + 6) % 7;
  const jours = joursEntre(premier, ajouterMois(premier, 1));
  const cases = Math.ceil((decalage + jours) / 7) * 7;
  const plates = Array.from({ length: cases }, (_, i) =>
    i < decalage || i >= decalage + jours ? null : ajouterJours(premier, i - decalage),
  );
  return Array.from({ length: cases / 7 }, (_, s) => plates.slice(s * 7, s * 7 + 7));
}

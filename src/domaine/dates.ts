/** Dates civiles « AAAA-MM-JJ », sans heure ni fuseau : une échéance est un jour, pas un instant. */
export type DateCivile = string;

export const FREQUENCES = ["hebdomadaire", "quinzaine", "mensuelle"] as const;
export type Frequence = (typeof FREQUENCES)[number];

export const LIBELLE_FREQUENCE: Record<Frequence, string> = {
  hebdomadaire: "Chaque semaine",
  quinzaine: "Toutes les deux semaines",
  mensuelle: "Chaque mois",
};

const JOUR_MS = 86_400_000;

function versUTC(date: DateCivile): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new RangeError(`Date invalide : ${date}`);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.toISOString().slice(0, 10) !== date) throw new RangeError(`Date invalide : ${date}`);
  return d;
}

export function estDateCivile(date: string): boolean {
  try {
    versUTC(date);
    return true;
  } catch {
    return false;
  }
}

export function ajouterJours(date: DateCivile, jours: number): DateCivile {
  return new Date(versUTC(date).getTime() + jours * JOUR_MS).toISOString().slice(0, 10);
}

/** Ajoute des mois en se calant sur le dernier jour si besoin (31 janvier + 1 → 28 ou 29 février). */
export function ajouterMois(date: DateCivile, mois: number): DateCivile {
  const d = versUTC(date);
  const annee = d.getUTCFullYear();
  const cible = d.getUTCMonth() + mois;
  const dernierJour = new Date(Date.UTC(annee, cible + 1, 0)).getUTCDate();
  return new Date(Date.UTC(annee, cible, Math.min(d.getUTCDate(), dernierJour)))
    .toISOString()
    .slice(0, 10);
}

/** Nombre de jours de `debut` à `fin` (négatif si `fin` est avant). */
export function joursEntre(debut: DateCivile, fin: DateCivile): number {
  return Math.round((versUTC(fin).getTime() - versUTC(debut).getTime()) / JOUR_MS);
}

/**
 * Échéance du tour `numero` (à partir de 1). Toujours calculée depuis la première date :
 * enchaîner les ajouts ferait dériver une échéance du 31 vers le 28.
 */
export function echeanceDuTour(premiere: DateCivile, frequence: Frequence, numero: number): DateCivile {
  if (!Number.isInteger(numero) || numero < 1) throw new RangeError(`Tour invalide : ${numero}`);
  const pas = numero - 1;
  switch (frequence) {
    case "hebdomadaire":
      return ajouterJours(premiere, 7 * pas);
    case "quinzaine":
      return ajouterJours(premiere, 14 * pas);
    case "mensuelle":
      return ajouterMois(premiere, pas);
  }
}

export function dateDuJour(maintenant: Date, fuseau: string): DateCivile {
  const parties = new Intl.DateTimeFormat("en-US", {
    timeZone: fuseau,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(maintenant);
  const lire = (type: string) => parties.find((p) => p.type === type)?.value ?? "";
  return `${lire("year")}-${lire("month")}-${lire("day")}`;
}

function formater(date: DateCivile, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" }).format(versUTC(date));
}

export const formaterDate = (d: DateCivile) => formater(d, { day: "numeric", month: "long", year: "numeric" });
export const formaterDateCourte = (d: DateCivile) => formater(d, { day: "numeric", month: "short" });
export const formaterMois = (d: DateCivile) => formater(d, { month: "long", year: "numeric" });
export const formaterJourLong = (d: DateCivile) =>
  formater(d, { weekday: "long", day: "numeric", month: "long" });

export function formaterInstant(instant: Date, fuseau: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: fuseau,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(instant);
}

/** « aujourd'hui », « demain », « dans 3 jours », « il y a 2 jours » */
export function delaiRelatif(aujourdhui: DateCivile, date: DateCivile): string {
  const j = joursEntre(aujourdhui, date);
  if (j === 0) return "aujourd’hui";
  if (j === 1) return "demain";
  if (j === -1) return "hier";
  return j > 0 ? `dans ${j} jours` : `il y a ${-j} jours`;
}

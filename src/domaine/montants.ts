/** Montants en FCFA : toujours des entiers, le franc CFA n'a pas de subdivision en usage. */

export const MONTANT_MIN = 100;
export const MONTANT_MAX = 10_000_000;

export function exigerEntier(valeur: number, nom = "montant"): number {
  if (!Number.isSafeInteger(valeur)) throw new RangeError(`${nom} doit être un entier : ${valeur}`);
  return valeur;
}

/** « 10 000 », « 10000 F CFA » → 10000. Toute écriture décimale ou ambiguë renvoie null. */
export function lireMontant(saisie: string): number | null {
  const net = saisie
    .trim()
    .replace(/\s*(f\s*cfa|fcfa|xof|xaf|f)$/i, "")
    .replace(/\s/g, "");
  if (!/^\d{1,12}$/.test(net)) return null;
  return Number(net);
}

export function formaterNombre(valeur: number): string {
  exigerEntier(valeur);
  const chiffres = Math.abs(valeur).toString().replace(/\B(?=(\d{3})+$)/g, "\u00a0");
  return valeur < 0 ? `−${chiffres}` : chiffres;
}

export function formaterFCFA(valeur: number): string {
  return `${formaterNombre(valeur)}\u00a0F\u00a0CFA`;
}

/** Cagnotte d'un tour : chaque membre cotise, bénéficiaire compris. */
export function calculerCagnotte(montant: number, nombreMembres: number): number {
  exigerEntier(montant);
  exigerEntier(nombreMembres, "nombre de membres");
  return exigerEntier(montant * nombreMembres, "cagnotte");
}

/** Pourcentage arrondi au franc inférieur, en arithmétique entière. */
export function pourcentageEntier(montant: number, pourcent: number): number {
  const produit = exigerEntier(exigerEntier(montant) * exigerEntier(pourcent, "pourcentage"));
  return (produit - (produit % 100)) / 100;
}

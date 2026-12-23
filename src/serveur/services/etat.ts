import { asc, eq } from "drizzle-orm";
import type { DateCivile } from "../../domaine/dates";
import { ecrituresActives, lignesDuTour, solde, type Ecriture, type LigneCotisation } from "../../domaine/journal";
import { calculerCagnotte } from "../../domaine/montants";
import { peut, type Action } from "../../domaine/permissions";
import type { ReglePenalite } from "../../domaine/penalites";
import { numeroTourCourant, tourOuvert } from "../../domaine/tours";
import type { Lecteur } from "../base";
import { introuvable } from "../erreurs";
import { ecritures, membres, tontines, tours, utilisateurs } from "../schema";
import { aujourdhui, exigerDroit, type Contexte } from "./contexte";

export type Tontine = typeof tontines.$inferSelect;
export type MembreVue = typeof membres.$inferSelect & { nom: string };
export type TourVue = typeof tours.$inferSelect & {
  /** Null tant que le tirage du tour n'a pas eu lieu. */
  beneficiaire: MembreVue | null;
  ouvert: boolean;
  lignes: LigneCotisation[];
  payes: number;
  collecte: number;
  complet: boolean;
  versement: Ecriture | null;
};
export type EtatTontine = {
  tontine: Tontine;
  regle: ReglePenalite;
  cagnotte: number;
  membres: MembreVue[];
  tours: TourVue[];
  courant: TourVue | null;
  /** Par rang croissant. */
  journal: Ecriture[];
  soldeCagnotte: number;
  soldePenalites: number;
};
export type VueTontine = EtatTontine & { moi: MembreVue; peut: (a: Action) => boolean };

/** Reconstruit l'état complet d'une tontine à partir du journal. Ne vérifie aucun droit. */
export async function lireEtat(l: Lecteur, tontineId: string, jour: DateCivile): Promise<EtatTontine> {
  const [tontine] = await l.select().from(tontines).where(eq(tontines.id, tontineId));
  if (!tontine) throw introuvable();
  const lignesMembres = await l
    .select({ membre: membres, nom: utilisateurs.nom })
    .from(membres)
    .innerJoin(utilisateurs, eq(utilisateurs.id, membres.utilisateurId))
    .where(eq(membres.tontineId, tontineId))
    .orderBy(asc(membres.position));
  const lesMembres = lignesMembres.map((m) => ({ ...m.membre, nom: m.nom }));
  const lesTours = await l.select().from(tours).where(eq(tours.tontineId, tontineId)).orderBy(asc(tours.numero));
  const journal: Ecriture[] = await l
    .select()
    .from(ecritures)
    .where(eq(ecritures.tontineId, tontineId))
    .orderBy(asc(ecritures.rang));

  const actives = ecrituresActives(journal);
  const versementDe = new Map(actives.filter((e) => e.type === "versement").map((e) => [e.tourId, e]));
  const verses = new Set(lesTours.filter((t) => versementDe.has(t.id)).map((t) => t.numero));
  const numeroCourant = numeroTourCourant(lesTours.length, verses);
  const regle: ReglePenalite = {
    type: tontine.penaliteType,
    valeur: tontine.penaliteValeur,
    grace: tontine.penaliteGrace,
  };
  const parId = new Map(lesMembres.map((m) => [m.id, m]));

  const vues = lesTours.map((t): TourVue => {
    const beneficiaire = t.beneficiaireId === null ? null : parId.get(t.beneficiaireId);
    if (beneficiaire === undefined) throw new Error(`Bénéficiaire absent du tour ${t.id}`);
    const ouvert = tourOuvert(lesTours, t.numero, numeroCourant, jour);
    const lignes = lignesDuTour({
      tour: t,
      membres: lesMembres,
      actives,
      montant: tontine.montant,
      regle,
      ouvert,
      aujourdhui: jour,
    });
    const payes = lignes.filter((x) => x.cotisation).length;
    return {
      ...t,
      beneficiaire,
      ouvert,
      lignes,
      payes,
      collecte: lignes.reduce((s, x) => s + (x.cotisation?.montant ?? 0), 0),
      complet: payes === lesMembres.length,
      versement: versementDe.get(t.id) ?? null,
    };
  });

  return {
    tontine,
    regle,
    cagnotte: calculerCagnotte(tontine.montant, tontine.nombreMembres),
    membres: lesMembres,
    tours: vues,
    courant: vues.find((t) => t.numero === numeroCourant) ?? null,
    journal,
    soldeCagnotte: solde(journal, "cagnotte"),
    soldePenalites: solde(journal, "penalites"),
  };
}

/** Lecture d'une tontine par l'un de ses membres. */
export async function consulterTontine(c: Contexte, tontineId: string): Promise<VueTontine> {
  const { membre } = await exigerDroit(c.base, c.utilisateurId, tontineId, "consulter");
  const etat = await lireEtat(c.base, tontineId, aujourdhui(c));
  const moi = etat.membres.find((m) => m.id === membre.id);
  if (!moi) throw introuvable();
  return { ...etat, moi, peut: (a) => peut(moi.role, a) };
}

export async function mesTontines(c: Contexte): Promise<VueTontine[]> {
  const ids = await c.base
    .select({ id: membres.tontineId })
    .from(membres)
    .innerJoin(tontines, eq(tontines.id, membres.tontineId))
    .where(eq(membres.utilisateurId, c.utilisateurId))
    .orderBy(asc(tontines.creeLe));
  return Promise.all(ids.map(({ id }) => consulterTontine(c, id)));
}

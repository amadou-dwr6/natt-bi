import { eq } from "drizzle-orm";
import { dateDuJour } from "../../domaine/dates";
import { calculerRappels, type Rappel, type SituationTontine } from "../../domaine/rappels";
import { rappelsLus } from "../schema";
import { mesRelances } from "./caisse";
import { aujourdhui, type Contexte } from "./contexte";
import { mesTontines, type VueTontine } from "./etat";

export type RappelVue = Rappel & { lu: boolean };

export function situationDe(v: VueTontine, relances: ReadonlyMap<string, string>, fuseau: string): SituationTontine {
  return {
    id: v.tontine.id,
    nom: v.tontine.nom,
    statut: v.tontine.statut,
    montant: v.tontine.montant,
    cagnotte: v.cagnotte,
    placesLibres: v.tontine.nombreMembres - v.membres.length,
    role: v.moi.role,
    moiId: v.moi.id,
    courant: v.courant?.numero ?? null,
    tours: v.tours.map((t) => {
      const ligne = t.lignes.find((l) => l.membreId === v.moi.id);
      return {
        id: t.id,
        numero: t.numero,
        echeance: t.echeance,
        beneficiaireId: t.beneficiaireId,
        beneficiaire: t.beneficiaire?.nom ?? null,
        complet: t.complet,
        versement: t.versement && { id: t.versement.id, jour: dateDuJour(new Date(t.versement.creeLe), fuseau) },
        monStatut: ligne?.statut ?? "a_venir",
        maPenalite: ligne?.penaliteDue ?? 0,
        retardataires: t.lignes.filter((l) => l.statut === "en_retard" && l.membreId !== v.moi.id).length,
        relance: relances.get(t.id) ?? null,
      };
    }),
  };
}

export async function rappelsDe(c: Contexte, vues?: VueTontine[]): Promise<RappelVue[]> {
  const [tontines, relances, lus] = await Promise.all([
    vues ?? mesTontines(c),
    mesRelances(c),
    c.base.select({ cle: rappelsLus.cle }).from(rappelsLus).where(eq(rappelsLus.utilisateurId, c.utilisateurId)),
  ]);
  const derniere = new Map<string, string>();
  for (const r of relances.sort((a, b) => a.jour.localeCompare(b.jour))) derniere.set(r.tourId, r.id);
  const cles = new Set(lus.map((l) => l.cle));
  return calculerRappels(tontines.map((v) => situationDe(v, derniere, c.fuseau)), aujourdhui(c)).map((r) => ({
    ...r,
    lu: cles.has(r.cle),
  }));
}

/** Marque comme lus les rappels actuels ; les clés viennent du serveur, jamais du formulaire. */
export async function marquerLus(c: Contexte): Promise<void> {
  const nouveaux = (await rappelsDe(c)).filter((r) => !r.lu);
  if (nouveaux.length === 0) return;
  await c.base
    .insert(rappelsLus)
    .values(nouveaux.map((r) => ({ utilisateurId: c.utilisateurId, cle: r.cle })))
    .onConflictDoNothing();
}

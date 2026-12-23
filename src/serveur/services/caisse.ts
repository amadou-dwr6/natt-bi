import { randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { peut } from "../../domaine/permissions";
import { membresATirer, tirerOrdre } from "../../domaine/tours";
import { ecrire, erreurContient, type Tx } from "../base";
import { ErreurMetier, interdit, invalide } from "../erreurs";
import { ecritures, membres, relances, tontines, tours } from "../schema";
import { schemaMode, schemaMotif, valider } from "../validation";
import { aujourdhui, exigerDroit, type Contexte } from "./contexte";
import { lireEtat, type EtatTontine, type TourVue } from "./etat";
import { ajouterEcritures, type NouvelleEcriture } from "./journal";

const doublePaiement = (message: string) => new ErreurMetier("DOUBLE_PAIEMENT", message);

/** Traduit le refus du déclencheur SQL, dernier rempart si les contrôles applicatifs étaient contournés. */
async function sansDouble<T>(travail: Promise<T>): Promise<T> {
  try {
    return await travail;
  } catch (e) {
    if (!(e instanceof ErreurMetier) && erreurContient(e, "DOUBLE_PAIEMENT")) throw doublePaiement("Ce paiement est déjà enregistré.");
    throw e;
  }
}

async function chargerTour(tx: Tx, c: Contexte, tontineId: string, tourId: string): Promise<{ etat: EtatTontine; tour: TourVue }> {
  const etat = await lireEtat(tx, tontineId, aujourdhui(c));
  const tour = etat.tours.find((t) => t.id === tourId);
  if (!tour) throw new ErreurMetier("INTROUVABLE", "Ce tour est introuvable.");
  return { etat, tour };
}

/**
 * Enregistre une cotisation simulée, avec sa pénalité éventuelle, en une seule transaction.
 * `totalAttendu` est le total affiché à l'écran : s'il a changé entre-temps, on refuse.
 */
export async function payerCotisation(
  c: Contexte,
  p: { tontineId: string; tourId: string; membreId: string; mode: string; totalAttendu: number },
): Promise<{ total: number }> {
  const mode = valider(schemaMode, p.mode);
  return sansDouble(
    ecrire(c.base, async (tx) => {
      const { membre: moi } = await exigerDroit(tx, c.utilisateurId, p.tontineId, "payer_sa_part");
      if (moi.id !== p.membreId && !peut(moi.role, "encaisser_pour_autrui")) throw interdit();

      const { etat, tour } = await chargerTour(tx, c, p.tontineId, p.tourId);
      const ligne = tour.lignes.find((l) => l.membreId === p.membreId);
      if (!ligne) throw new ErreurMetier("INTROUVABLE", "Ce membre est introuvable.");
      if (ligne.cotisation) throw doublePaiement("Cette cotisation est déjà payée.");
      if (!tour.ouvert) throw new ErreurMetier("CONFLIT", "Ce tour n’est pas encore ouvert.");

      const total = etat.tontine.montant + ligne.penaliteDue;
      if (p.totalAttendu !== total) {
        throw new ErreurMetier("CONFLIT", "Le montant dû a changé depuis l’affichage. Rechargez la page et vérifiez.");
      }
      const commun = { tourId: tour.id, membreId: p.membreId, mode };
      const lignes: NouvelleEcriture[] = [
        { ...commun, type: "cotisation", compte: "cagnotte", montant: etat.tontine.montant },
      ];
      if (ligne.penaliteDue > 0) {
        lignes.push({ ...commun, type: "penalite", compte: "penalites", montant: ligne.penaliteDue });
      }
      await ajouterEcritures(tx, { tontineId: p.tontineId, acteurId: c.utilisateurId, maintenant: c.maintenant }, lignes);
      return { total };
    }),
  );
}

export async function verserCagnotte(
  c: Contexte,
  p: { tontineId: string; tourId: string; mode: string },
): Promise<{ montant: number; beneficiaire: string }> {
  const mode = valider(schemaMode, p.mode);
  return sansDouble(
    ecrire(c.base, async (tx) => {
      await exigerDroit(tx, c.utilisateurId, p.tontineId, "verser_cagnotte");
      const { etat, tour } = await chargerTour(tx, c, p.tontineId, p.tourId);
      if (tour.versement) throw doublePaiement("La cagnotte de ce tour est déjà versée.");
      if (etat.courant?.id !== tour.id) {
        throw new ErreurMetier("CONFLIT", "Les cagnottes se versent dans l’ordre des tours.");
      }
      if (!tour.complet) {
        const reste = etat.membres.length - tour.payes;
        throw new ErreurMetier("CONFLIT", `La cagnotte n’est pas complète : ${reste} cotisation${reste > 1 ? "s" : ""} manquante${reste > 1 ? "s" : ""}.`);
      }
      const { beneficiaire } = tour;
      if (!beneficiaire) throw new ErreurMetier("CONFLIT", "Tirez d’abord au sort le bénéficiaire de ce tour.");
      await ajouterEcritures(tx, { tontineId: p.tontineId, acteurId: c.utilisateurId, maintenant: c.maintenant }, [
        { type: "versement", compte: "cagnotte", montant: -tour.collecte, tourId: tour.id, membreId: beneficiaire.id, mode },
      ]);
      if (tour.numero === etat.tours.length) {
        await tx.update(tontines).set({ statut: "terminee" }).where(eq(tontines.id, p.tontineId));
      }
      return { montant: tour.collecte, beneficiaire: beneficiaire.nom };
    }),
  );
}

/**
 * Tire au sort le bénéficiaire du tour courant, une fois la cagnotte complète. Le résultat est
 * définitif : ni un second appel, ni l'annulation d'une écriture ne permettent de retirer.
 */
export async function tirerBeneficiaire(
  c: Contexte,
  p: { tontineId: string; tourId: string },
): Promise<{ beneficiaire: string }> {
  return ecrire(c.base, async (tx) => {
    await exigerDroit(tx, c.utilisateurId, p.tontineId, "verser_cagnotte");
    const { etat, tour } = await chargerTour(tx, c, p.tontineId, p.tourId);
    if (etat.tontine.ordre !== "tirage_par_tour") throw invalide("L’ordre de cette tontine est déjà connu.");
    if (tour.beneficiaire) {
      throw new ErreurMetier("CONFLIT", `Le tirage a déjà eu lieu : ${tour.beneficiaire.nom} recevra la cagnotte.`);
    }
    if (etat.courant?.id !== tour.id) throw new ErreurMetier("CONFLIT", "Les tirages se font dans l’ordre des tours.");
    if (!tour.complet) throw new ErreurMetier("CONFLIT", "Le tirage a lieu quand toutes les parts sont réunies.");

    const graine = randomBytes(16).toString("hex");
    const candidats = membresATirer(etat.membres.map((m) => m.id), etat.tours, tour.numero);
    const elu = etat.membres.find((m) => m.id === tirerOrdre(graine, candidats)[0]);
    if (!elu) throw new Error(`Aucun candidat pour le tour ${tour.id}`);
    await tx.update(tours).set({ beneficiaireId: elu.id, graine }).where(eq(tours.id, tour.id));
    const n = candidats.length;
    await ajouterEcritures(tx, { tontineId: p.tontineId, acteurId: c.utilisateurId, maintenant: c.maintenant }, [
      {
        type: "evenement", compte: "aucun", montant: 0, tourId: tour.id, membreId: elu.id,
        note: `${elu.nom}, parmi ${n} candidat${n > 1 ? "s" : ""} (graine ${graine})`,
      },
    ]);
    return { beneficiaire: elu.nom };
  });
}

/** Corrige une erreur en ajoutant l'écriture inverse. L'écriture d'origine reste visible. */
export async function annulerEcriture(
  c: Contexte,
  p: { tontineId: string; ecritureId: string; motif: string },
): Promise<void> {
  const motif = valider(schemaMotif, p.motif);
  await ecrire(c.base, async (tx) => {
    await exigerDroit(tx, c.utilisateurId, p.tontineId, "annuler_ecriture");
    const [cible] = await tx
      .select()
      .from(ecritures)
      .where(and(eq(ecritures.id, p.ecritureId), eq(ecritures.tontineId, p.tontineId)));
    if (!cible) throw new ErreurMetier("INTROUVABLE", "Cette écriture est introuvable.");
    if (cible.type === "annulation" || cible.type === "evenement") {
      throw invalide("Cette écriture ne s’annule pas. Enregistrez de nouveau le paiement si besoin.");
    }
    const etat = await lireEtat(tx, p.tontineId, aujourdhui(c));
    if (etat.journal.some((e) => e.annuleId === cible.id)) {
      throw new ErreurMetier("CONFLIT", "Cette écriture est déjà annulée.");
    }
    const tour = etat.tours.find((t) => t.id === cible.tourId);
    if (!tour) throw new ErreurMetier("INTROUVABLE", "Ce tour est introuvable.");

    const aInverser = [cible];
    if (cible.type === "cotisation") {
      if (tour.versement) {
        throw new ErreurMetier("CONFLIT", "La cagnotte de ce tour est déjà versée. Annulez d’abord le versement.");
      }
      const penalite = tour.lignes.find((l) => l.membreId === cible.membreId)?.penalite;
      if (penalite) aInverser.push(penalite);
    }
    if (cible.type === "versement" && etat.tours.some((t) => t.numero > tour.numero && t.versement)) {
      throw new ErreurMetier("CONFLIT", "Un tour suivant est déjà versé. Annulez les versements en partant du dernier.");
    }

    await ajouterEcritures(
      tx,
      { tontineId: p.tontineId, acteurId: c.utilisateurId, maintenant: c.maintenant },
      aInverser.map((e) => ({
        type: "annulation", compte: e.compte, montant: -e.montant,
        tourId: e.tourId, membreId: e.membreId, annuleId: e.id, note: motif,
      })),
    );
    if (cible.type === "versement" && etat.tontine.statut === "terminee") {
      await tx.update(tontines).set({ statut: "active" }).where(eq(tontines.id, p.tontineId));
    }
  });
}

/** Rappel dans l'application, une fois par jour et par membre au plus. */
export async function relancer(
  c: Contexte,
  p: { tontineId: string; tourId: string; membreId: string },
): Promise<void> {
  await ecrire(c.base, async (tx) => {
    await exigerDroit(tx, c.utilisateurId, p.tontineId, "relancer");
    const { tour } = await chargerTour(tx, c, p.tontineId, p.tourId);
    const ligne = tour.lignes.find((l) => l.membreId === p.membreId);
    if (!ligne) throw new ErreurMetier("INTROUVABLE", "Ce membre est introuvable.");
    if (ligne.cotisation) throw invalide("Ce membre a déjà payé.");
    if (!tour.ouvert) throw invalide("Ce tour n’est pas encore ouvert.");
    const r = await tx
      .insert(relances)
      .values({ id: randomUUID(), tourId: tour.id, membreId: p.membreId, acteurId: c.utilisateurId, jour: aujourdhui(c) })
      .onConflictDoNothing();
    if (r.rowsAffected === 0) throw new ErreurMetier("CONFLIT", "Ce membre a déjà été relancé aujourd’hui.");
  });
}

export async function mesRelances(c: Contexte) {
  return c.base
    .select({ id: relances.id, tourId: relances.tourId, jour: relances.jour, membreId: relances.membreId })
    .from(relances)
    .innerJoin(membres, eq(membres.id, relances.membreId))
    .innerJoin(tours, eq(tours.id, relances.tourId))
    .where(eq(membres.utilisateurId, c.utilisateurId));
}


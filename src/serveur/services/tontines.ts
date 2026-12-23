import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gt, isNull, max } from "drizzle-orm";
import { formaterDate } from "../../domaine/dates";
import { LIBELLE_ROLE, ROLES, type Role } from "../../domaine/permissions";
import { planifierTours, tirerOrdre } from "../../domaine/tours";
import { ecrire, type Lecteur, type Tx } from "../base";
import { ErreurMetier, invalide } from "../erreurs";
import { invitations, membres, tontines, tours, utilisateurs } from "../schema";
import { schemaTontine, valider } from "../validation";
import { aujourdhui, exigerDroit, type Contexte } from "./contexte";
import { ajouterEcritures } from "./journal";
import type { Tontine } from "./etat";

const DUREE_INVITATION = 14 * 86_400_000;

function exigerConstitution(t: Tontine): void {
  if (t.statut !== "constitution") {
    throw new ErreurMetier("CONFLIT", "La tontine a démarré : ses règles et ses membres sont figés.");
  }
}

function exigerDateFuture(c: Contexte, date: string): void {
  if (date < aujourdhui(c)) throw invalide("La première échéance ne peut pas être dans le passé.");
}

async function compterMembres(l: Lecteur, tontineId: string): Promise<number> {
  const [r] = await l.select({ n: count() }).from(membres).where(eq(membres.tontineId, tontineId));
  return r?.n ?? 0;
}

async function lireMembre(tx: Tx, tontineId: string, membreId: string) {
  const [m] = await tx
    .select({ membre: membres, nom: utilisateurs.nom })
    .from(membres)
    .innerJoin(utilisateurs, eq(utilisateurs.id, membres.utilisateurId))
    .where(and(eq(membres.id, membreId), eq(membres.tontineId, tontineId)));
  if (!m) throw new ErreurMetier("INTROUVABLE", "Ce membre est introuvable.");
  return { ...m.membre, nom: m.nom };
}

export async function creerTontine(c: Contexte, donnees: unknown): Promise<string> {
  const d = valider(schemaTontine, donnees);
  exigerDateFuture(c, d.premiereEcheance);
  const id = randomUUID();
  const creeLe = c.maintenant.getTime();
  await ecrire(c.base, async (tx) => {
    await tx.insert(tontines).values({ id, ...d, creeLe });
    await tx.insert(membres).values({
      id: randomUUID(), tontineId: id, utilisateurId: c.utilisateurId, role: "gerant", position: 1, rejointLe: creeLe,
    });
  });
  return id;
}

export async function modifierTontine(c: Contexte, tontineId: string, donnees: unknown): Promise<void> {
  const d = valider(schemaTontine, donnees);
  exigerDateFuture(c, d.premiereEcheance);
  await ecrire(c.base, async (tx) => {
    const { tontine } = await exigerDroit(tx, c.utilisateurId, tontineId, "configurer");
    exigerConstitution(tontine);
    const n = await compterMembres(tx, tontineId);
    if (d.nombreMembres < n) throw invalide(`Le cercle compte déjà ${n} membres.`);
    await tx.update(tontines).set(d).where(eq(tontines.id, tontineId));
  });
}

/** Possible seulement avant le démarrage : ensuite le journal existe et doit rester. */
export async function supprimerTontine(c: Contexte, tontineId: string): Promise<void> {
  await ecrire(c.base, async (tx) => {
    const { tontine } = await exigerDroit(tx, c.utilisateurId, tontineId, "configurer");
    exigerConstitution(tontine);
    await tx.delete(invitations).where(eq(invitations.tontineId, tontineId));
    await tx.delete(membres).where(eq(membres.tontineId, tontineId));
    await tx.delete(tontines).where(eq(tontines.id, tontineId));
  });
}

// ─── Invitations ────────────────────────────────────────────────────────────

/** Crée un lien et révoque les précédents : un seul lien circule à la fois. */
export async function creerInvitation(c: Contexte, tontineId: string): Promise<string> {
  const jeton = randomBytes(24).toString("base64url");
  await ecrire(c.base, async (tx) => {
    const { tontine } = await exigerDroit(tx, c.utilisateurId, tontineId, "inviter");
    exigerConstitution(tontine);
    await tx
      .update(invitations)
      .set({ revoqueLe: c.maintenant.getTime() })
      .where(and(eq(invitations.tontineId, tontineId), isNull(invitations.revoqueLe)));
    await tx.insert(invitations).values({
      jeton, tontineId, creePar: c.utilisateurId, expireLe: c.maintenant.getTime() + DUREE_INVITATION,
    });
  });
  return jeton;
}

export async function revoquerInvitation(c: Contexte, tontineId: string): Promise<void> {
  await ecrire(c.base, async (tx) => {
    await exigerDroit(tx, c.utilisateurId, tontineId, "inviter");
    await tx
      .update(invitations)
      .set({ revoqueLe: c.maintenant.getTime() })
      .where(and(eq(invitations.tontineId, tontineId), isNull(invitations.revoqueLe)));
  });
}

export async function invitationEnCours(c: Contexte, tontineId: string) {
  await exigerDroit(c.base, c.utilisateurId, tontineId, "inviter");
  const [i] = await c.base
    .select()
    .from(invitations)
    .where(
      and(
        eq(invitations.tontineId, tontineId),
        isNull(invitations.revoqueLe),
        gt(invitations.expireLe, c.maintenant.getTime()),
      ),
    )
    .orderBy(desc(invitations.expireLe))
    .limit(1);
  return i ?? null;
}

async function lireInvitation(l: Lecteur, jeton: string, maintenant: Date) {
  const [i] = await l
    .select({ invitation: invitations, tontine: tontines, invitant: utilisateurs.nom })
    .from(invitations)
    .innerJoin(tontines, eq(tontines.id, invitations.tontineId))
    .innerJoin(utilisateurs, eq(utilisateurs.id, invitations.creePar))
    .where(eq(invitations.jeton, jeton));
  if (!i || i.invitation.revoqueLe !== null || i.invitation.expireLe <= maintenant.getTime()) {
    throw new ErreurMetier("INTROUVABLE", "Ce lien d’invitation n’est plus valable. Demandez-en un nouveau au gérant.");
  }
  return i;
}

/** Accessible sans compte : le jeton tient lieu d'autorisation, on ne montre que les règles. */
export async function apercuInvitation(l: Lecteur, jeton: string, maintenant: Date) {
  const { tontine, invitant } = await lireInvitation(l, jeton, maintenant);
  return { tontine, invitant, inscrits: await compterMembres(l, tontine.id) };
}

export async function rejoindre(c: Contexte, jeton: string): Promise<string> {
  return ecrire(c.base, async (tx) => {
    const { tontine } = await lireInvitation(tx, jeton, c.maintenant);
    const [deja] = await tx
      .select({ id: membres.id })
      .from(membres)
      .where(and(eq(membres.tontineId, tontine.id), eq(membres.utilisateurId, c.utilisateurId)));
    if (deja) return tontine.id;
    if (tontine.statut !== "constitution") {
      throw new ErreurMetier("CONFLIT", "Cette tontine a déjà démarré, elle n’accepte plus de membres.");
    }
    if ((await compterMembres(tx, tontine.id)) >= tontine.nombreMembres) {
      throw new ErreurMetier("CONFLIT", "Le cercle est complet.");
    }
    const [r] = await tx.select({ p: max(membres.position) }).from(membres).where(eq(membres.tontineId, tontine.id));
    await tx.insert(membres).values({
      id: randomUUID(),
      tontineId: tontine.id,
      utilisateurId: c.utilisateurId,
      role: "membre",
      position: (r?.p ?? 0) + 1,
      rejointLe: c.maintenant.getTime(),
    });
    return tontine.id;
  });
}

// ─── Membres ────────────────────────────────────────────────────────────────

export async function changerRole(c: Contexte, tontineId: string, membreId: string, role: string): Promise<void> {
  if (!(ROLES as readonly string[]).includes(role)) throw invalide("Rôle inconnu.");
  const nouveau = role as Role;
  await ecrire(c.base, async (tx) => {
    const { tontine } = await exigerDroit(tx, c.utilisateurId, tontineId, "gerer_membres");
    const cible = await lireMembre(tx, tontineId, membreId);
    if (cible.role === nouveau) return;
    if (cible.role === "gerant") {
      const [g] = await tx
        .select({ n: count() })
        .from(membres)
        .where(and(eq(membres.tontineId, tontineId), eq(membres.role, "gerant")));
      if ((g?.n ?? 0) <= 1) {
        throw new ErreurMetier("CONFLIT", "Une tontine garde toujours au moins un gérant. Nommez-en un autre d’abord.");
      }
    }
    await tx.update(membres).set({ role: nouveau }).where(eq(membres.id, membreId));
    if (tontine.statut !== "constitution") {
      await ajouterEcritures(tx, { tontineId, acteurId: c.utilisateurId, maintenant: c.maintenant }, [
        {
          type: "evenement", compte: "aucun", montant: 0, membreId,
          note: `Rôle de ${cible.nom} : ${LIBELLE_ROLE[cible.role]} → ${LIBELLE_ROLE[nouveau]}`,
        },
      ]);
    }
  });
}

export async function deplacerMembre(
  c: Contexte, tontineId: string, membreId: string, sens: "monter" | "descendre",
): Promise<void> {
  await ecrire(c.base, async (tx) => {
    const { tontine } = await exigerDroit(tx, c.utilisateurId, tontineId, "configurer");
    exigerConstitution(tontine);
    const liste = await tx.select().from(membres).where(eq(membres.tontineId, tontineId)).orderBy(asc(membres.position));
    const i = liste.findIndex((m) => m.id === membreId);
    const membre = liste[i];
    if (!membre) throw new ErreurMetier("INTROUVABLE", "Ce membre est introuvable.");
    const voisin = liste[sens === "monter" ? i - 1 : i + 1];
    if (!voisin) return;
    await tx.update(membres).set({ position: voisin.position }).where(eq(membres.id, membre.id));
    await tx.update(membres).set({ position: membre.position }).where(eq(membres.id, voisin.id));
  });
}

export async function retirerMembre(c: Contexte, tontineId: string, membreId: string): Promise<void> {
  await ecrire(c.base, async (tx) => {
    const { tontine, membre: moi } = await exigerDroit(tx, c.utilisateurId, tontineId, "gerer_membres");
    exigerConstitution(tontine);
    if (membreId === moi.id) throw invalide("Vous ne pouvez pas vous retirer vous-même.");
    await lireMembre(tx, tontineId, membreId);
    await tx.delete(membres).where(eq(membres.id, membreId));
  });
}

// ─── Démarrage ──────────────────────────────────────────────────────────────

export async function demarrerTontine(c: Contexte, tontineId: string): Promise<void> {
  await ecrire(c.base, async (tx) => {
    const { tontine } = await exigerDroit(tx, c.utilisateurId, tontineId, "demarrer");
    if (tontine.statut !== "constitution") throw new ErreurMetier("CONFLIT", "La tontine a déjà démarré.");
    exigerDateFuture(c, tontine.premiereEcheance);
    const liste = await tx
      .select({ id: membres.id, nom: utilisateurs.nom })
      .from(membres)
      .innerJoin(utilisateurs, eq(utilisateurs.id, membres.utilisateurId))
      .where(eq(membres.tontineId, tontineId))
      .orderBy(asc(membres.position));
    if (liste.length !== tontine.nombreMembres) {
      const reste = tontine.nombreMembres - liste.length;
      throw new ErreurMetier("CONFLIT", `Il manque encore ${reste} membre${reste > 1 ? "s" : ""} pour démarrer.`);
    }

    const ids = liste.map((m) => m.id);
    const graine = tontine.ordre === "tirage" ? randomBytes(16).toString("hex") : null;
    const parTour = tontine.ordre === "tirage_par_tour";
    const ordre = parTour ? ids.map(() => null) : graine ? tirerOrdre(graine, ids) : ids;
    const plan = planifierTours(ordre, tontine.premiereEcheance, tontine.frequence);
    await tx.insert(tours).values(plan.map((t) => ({ id: randomUUID(), tontineId, ...t })));
    await tx.update(tontines).set({ statut: "active", graineTirage: graine }).where(eq(tontines.id, tontineId));

    const noms = new Map(liste.map((m) => [m.id, m.nom]));
    const suite = ordre.map((id, i) => `${i + 1}. ${noms.get(id ?? "")}`).join(", ");
    const detail = parTour
      ? "Le bénéficiaire de chaque tour sera tiré au sort une fois la cagnotte complète"
      : `Ordre ${graine ? `tiré au sort (graine ${graine})` : "fixé par le gérant"} : ${suite}`;
    await ajouterEcritures(tx, { tontineId, acteurId: c.utilisateurId, maintenant: c.maintenant }, [
      {
        type: "evenement", compte: "aucun", montant: 0,
        note: `Premier tour le ${formaterDate(tontine.premiereEcheance)}. ${detail}`,
      },
    ]);
  });
}


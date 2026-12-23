import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { erreurContient, type Base } from "@/serveur/base";
import { ErreurMetier, type CodeErreur } from "@/serveur/erreurs";
import { ecritures, tontines, tours, utilisateurs } from "@/serveur/schema";
import type { Contexte } from "@/serveur/services/contexte";
import { consulterTontine, mesTontines } from "@/serveur/services/etat";
import {
  apercuInvitation, changerRole, creerInvitation, creerTontine, demarrerTontine, deplacerMembre, invitationEnCours,
  modifierTontine, rejoindre, retirerMembre, revoquerInvitation, supprimerTontine,
} from "@/serveur/services/tontines";
import { annulerEcriture, mesRelances, payerCotisation, relancer, tirerBeneficiaire, verserCagnotte } from "@/serveur/services/caisse";
import { verifierChaine } from "@/domaine/journal";
import { membresATirer, tirerOrdre } from "@/domaine/tours";
import { baseDeTest } from "./outils";

let base: Base;
let fermer: () => void;
/** Horloge du test, déplacée au besoin. */
let jour = "2027-01-01";

const c = (utilisateurId: string): Contexte => ({
  base, utilisateurId, maintenant: new Date(`${jour}T12:00:00Z`), fuseau: "Africa/Abidjan",
});
const FORM = {
  nom: "Les Amies", description: "", montant: "10 000", frequence: "mensuelle", nombreMembres: "3", ordre: "fixe",
  premiereEcheance: "2027-01-31", penaliteType: "fixe", penaliteValeur: "500", penaliteGrace: "2",
};

async function refus(p: Promise<unknown>, code: CodeErreur) {
  const e = await p.then(() => null, (x: unknown) => x);
  expect(e, "l'opération aurait dû être refusée").toBeInstanceOf(ErreurMetier);
  expect((e as ErreurMetier).code, (e as Error).message).toBe(code);
}

beforeAll(async () => {
  ({ base, fermer } = await baseDeTest());
  await base.insert(utilisateurs).values(
    ["gerant", "tresorier", "membre", "etranger", "autre"].map((id) => ({
      id, nom: id[0]!.toUpperCase() + id.slice(1), email: `${id}@x.test`, motDePasse: "x", creeLe: 0,
    })),
  );
});
afterAll(() => fermer());
beforeEach(() => { jour = "2027-01-01"; });

/** Cercle de trois : gérant (tour 1), trésorier (tour 2), membre (tour 3). */
async function cercle(options: Partial<typeof FORM> = {}, demarrer = true) {
  const id = await creerTontine(c("gerant"), { ...FORM, ...options });
  const jeton = await creerInvitation(c("gerant"), id);
  await rejoindre(c("tresorier"), jeton);
  await rejoindre(c("membre"), jeton);
  const vue = await consulterTontine(c("gerant"), id);
  const m = Object.fromEntries(vue.membres.map((x) => [x.utilisateurId, x.id])) as Record<string, string>;
  await changerRole(c("gerant"), id, m.tresorier!, "tresorier");
  if (demarrer) await demarrerTontine(c("gerant"), id);
  const t = (await consulterTontine(c("gerant"), id)).tours.map((x) => x.id);
  const payer = async (qui: string, pour: string, n: number, total?: number) => {
    const v = await consulterTontine(c("gerant"), id);
    const ligne = v.tours[n - 1]!.lignes.find((l) => l.membreId === m[pour])!;
    return payerCotisation(c(qui), {
      tontineId: id, tourId: t[n - 1]!, membreId: m[pour]!, mode: "especes",
      totalAttendu: total ?? v.tontine.montant + ligne.penaliteDue,
    });
  };
  const verser = (qui: string, n: number) => verserCagnotte(c(qui), { tontineId: id, tourId: t[n - 1]!, mode: "especes" });
  const tousPaient = async (n: number) => { for (const q of ["gerant", "tresorier", "membre"]) await payer(q, q, n); };
  const etat = () => consulterTontine(c("gerant"), id);
  return { id, jeton, m, t, payer, verser, tousPaient, etat };
}

describe("création et validation", () => {
  it.each([
    [{ montant: "10,5" }], [{ montant: "10.000" }], [{ montant: "50" }], [{ montant: "-1000" }],
    [{ nombreMembres: "1" }], [{ nombreMembres: "51" }], [{ nombreMembres: "2.5" }],
    [{ frequence: "annuelle" }], [{ premiereEcheance: "2026-12-31" }], [{ premiereEcheance: "2027-02-30" }],
    [{ penaliteType: "pourcentage", penaliteValeur: "101" }], [{ penaliteValeur: "10001" }], [{ nom: " " }],
  ])("refuse %j", (o) => refus(creerTontine(c("gerant"), { ...FORM, ...o }), "INVALIDE"));

  it("le créateur devient gérant, les montants restent entiers", async () => {
    const id = await creerTontine(c("autre"), FORM);
    const v = await consulterTontine(c("autre"), id);
    expect(v.moi.role).toBe("gerant");
    expect(v.tontine.montant).toBe(10_000);
    expect(v.cagnotte).toBe(30_000);
  });
});

describe("invitations", () => {
  it("un seul lien actif, révocable, qui expire et se ferme quand le cercle est complet", async () => {
    const id = await creerTontine(c("gerant"), { ...FORM, nombreMembres: "2" });
    const vieux = await creerInvitation(c("gerant"), id);
    const jeton = await creerInvitation(c("gerant"), id);
    await refus(rejoindre(c("membre"), vieux), "INTROUVABLE");
    await refus(rejoindre(c("membre"), "inventé"), "INTROUVABLE");
    expect((await apercuInvitation(base, jeton, c("x").maintenant)).inscrits).toBe(1);
    jour = "2027-01-16";
    await refus(rejoindre(c("membre"), jeton), "INTROUVABLE");
    jour = "2027-01-01";
    await rejoindre(c("membre"), jeton);
    await rejoindre(c("membre"), jeton); // rejouer le lien ne crée pas de doublon
    expect((await consulterTontine(c("membre"), id)).membres).toHaveLength(2);
    await refus(rejoindre(c("autre"), jeton), "CONFLIT");
    await revoquerInvitation(c("gerant"), id);
    await refus(rejoindre(c("autre"), jeton), "INTROUVABLE");
  });
  it("deux arrivées simultanées ne dépassent pas la taille du cercle", async () => {
    const id = await creerTontine(c("gerant"), { ...FORM, nombreMembres: "2" });
    const jeton = await creerInvitation(c("gerant"), id);
    const r = await Promise.allSettled(["membre", "autre", "etranger"].map((u) => rejoindre(c(u), jeton)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect((await consulterTontine(c("gerant"), id)).membres).toHaveLength(2);
  });
});

describe("démarrage et ordre des tours", () => {
  it("exige un cercle complet et ne démarre qu'une fois", async () => {
    const id = await creerTontine(c("gerant"), FORM);
    await refus(demarrerTontine(c("gerant"), id), "CONFLIT");
    const k = await cercle();
    await refus(demarrerTontine(c("gerant"), k.id), "CONFLIT");
    expect((await k.etat()).tours).toHaveLength(3);
  });
  it("ordre fixe : suit les positions choisies par le gérant", async () => {
    const k = await cercle({}, false);
    await deplacerMembre(c("gerant"), k.id, k.m.membre!, "monter");
    await deplacerMembre(c("gerant"), k.id, k.m.membre!, "monter");
    await deplacerMembre(c("gerant"), k.id, k.m.membre!, "monter"); // déjà premier : sans effet
    await demarrerTontine(c("gerant"), k.id);
    const v = await k.etat();
    expect(v.tours.map((t) => t.beneficiaire?.utilisateurId)).toEqual(["membre", "gerant", "tresorier"]);
    expect(v.tours.map((t) => t.echeance)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
  });
  it("tirage : l'ordre se recalcule à partir de la graine publiée", async () => {
    const k = await cercle({ ordre: "tirage" });
    const v = await k.etat();
    const graine = v.tontine.graineTirage!;
    expect(v.tours.map((t) => t.beneficiaireId)).toEqual(tirerOrdre(graine, v.membres.map((m) => m.id)));
    expect(v.journal[0]!.note).toContain(graine);
  });
  it("fige règles, membres et suppression après le démarrage", async () => {
    const k = await cercle();
    await refus(modifierTontine(c("gerant"), k.id, { ...FORM, montant: "1" + FORM.montant }), "CONFLIT");
    await refus(deplacerMembre(c("gerant"), k.id, k.m.membre!, "monter"), "CONFLIT");
    await refus(retirerMembre(c("gerant"), k.id, k.m.membre!), "CONFLIT");
    await refus(supprimerTontine(c("gerant"), k.id), "CONFLIT");
    await refus(creerInvitation(c("gerant"), k.id), "CONFLIT");
  });
  it("une tontine non démarrée se modifie et se supprime", async () => {
    const k = await cercle({}, false);
    await refus(modifierTontine(c("gerant"), k.id, { ...FORM, nombreMembres: "2" }), "INVALIDE");
    await modifierTontine(c("gerant"), k.id, { ...FORM, montant: "5 000" });
    expect((await k.etat()).cagnotte).toBe(15_000);
    await supprimerTontine(c("gerant"), k.id);
    await refus(k.etat(), "INTROUVABLE");
  });
});

describe("permissions côté serveur", () => {
  it("un étranger ne voit ni ne fait rien, sans apprendre que la tontine existe", async () => {
    const k = await cercle();
    const e = c("etranger");
    const p = { tontineId: k.id, tourId: k.t[0]!, membreId: k.m.membre! };
    await refus(consulterTontine(e, k.id), "INTROUVABLE");
    await refus(consulterTontine(e, "inexistante"), "INTROUVABLE");
    await refus(payerCotisation(e, { ...p, mode: "especes", totalAttendu: 10_000 }), "INTROUVABLE");
    await refus(verserCagnotte(e, { ...p, mode: "especes" }), "INTROUVABLE");
    await refus(relancer(e, p), "INTROUVABLE");
    await refus(changerRole(e, k.id, k.m.membre!, "gerant"), "INTROUVABLE");
    expect((await mesTontines(e)).some((t) => t.tontine.id === k.id)).toBe(false);
  });
  it("un membre paie sa part, et rien d'autre", async () => {
    const k = await cercle();
    const m = c("membre");
    await k.payer("membre", "membre", 1);
    await refus(k.payer("membre", "tresorier", 1), "INTERDIT");
    await refus(k.verser("membre", 1), "INTERDIT");
    await refus(relancer(m, { tontineId: k.id, tourId: k.t[0]!, membreId: k.m.gerant! }), "INTERDIT");
    await refus(changerRole(m, k.id, k.m.membre!, "gerant"), "INTERDIT");
    await refus(invitationEnCours(m, k.id), "INTERDIT");
    const e = (await k.etat()).journal.find((x) => x.type === "cotisation")!;
    await refus(annulerEcriture(m, { tontineId: k.id, ecritureId: e.id, motif: "erreur" }), "INTERDIT");
  });
  it("le trésorier tient la caisse mais ne gère pas le cercle", async () => {
    const k = await cercle({}, false);
    const t = c("tresorier");
    await refus(demarrerTontine(t, k.id), "INTERDIT");
    await refus(creerInvitation(t, k.id), "INTERDIT");
    await refus(modifierTontine(t, k.id, FORM), "INTERDIT");
    await refus(retirerMembre(t, k.id, k.m.membre!), "INTERDIT");
    await refus(changerRole(t, k.id, k.m.tresorier!, "gerant"), "INTERDIT");
    await demarrerTontine(c("gerant"), k.id);
    const t1 = (await k.etat()).tours[0]!.id;
    for (const membreId of Object.values(k.m)) {
      await payerCotisation(t, { tontineId: k.id, tourId: t1, membreId, mode: "mobile", totalAttendu: 10_000 });
    }
    await verserCagnotte(t, { tontineId: k.id, tourId: t1, mode: "virement" });
  });
  it("un rôle dans une tontine n'ouvre aucun droit sur une autre", async () => {
    const a = await cercle();
    await a.payer("membre", "membre", 1);
    const idB = await creerTontine(c("membre"), FORM); // « membre » est gérant de B
    const ecriture = (await a.etat()).journal.find((x) => x.type === "cotisation")!;
    await refus(annulerEcriture(c("membre"), { tontineId: idB, ecritureId: ecriture.id, motif: "ruse" }), "INTROUVABLE");
    await refus(verserCagnotte(c("membre"), { tontineId: idB, tourId: a.t[0]!, mode: "especes" }), "INTROUVABLE");
    await refus(changerRole(c("membre"), idB, a.m.membre!, "gerant"), "INTROUVABLE");
  });
  it("garde toujours un gérant, et un rôle retiré cesse aussitôt", async () => {
    const k = await cercle();
    await refus(changerRole(c("gerant"), k.id, k.m.gerant!, "membre"), "CONFLIT");
    await refus(changerRole(c("gerant"), k.id, k.m.membre!, "roi"), "INVALIDE");
    await changerRole(c("gerant"), k.id, k.m.tresorier!, "membre");
    await refus(k.payer("tresorier", "membre", 1), "INTERDIT");
    expect((await k.etat()).journal.at(-1)!.note).toContain("Trésorier → Membre");
  });
});

describe("cotisations et pénalités", () => {
  it("suit payé / en attente / en retard et ajoute la pénalité au bon jour", async () => {
    const k = await cercle();
    await k.payer("gerant", "gerant", 1);
    const statuts = async (n: number) => (await k.etat()).tours[n - 1]!.lignes.map((l) => l.statut);
    expect(await statuts(1)).toEqual(["paye", "en_attente", "en_attente"]);
    expect(await statuts(2)).toEqual(["a_venir", "a_venir", "a_venir"]);
    jour = "2027-02-02"; // en retard, dans le délai de grâce
    expect(await statuts(1)).toEqual(["paye", "en_retard", "en_retard"]);
    expect(await k.payer("tresorier", "tresorier", 1)).toEqual({ total: 10_000 });
    jour = "2027-02-03"; // grâce écoulée
    expect(await k.payer("membre", "membre", 1)).toEqual({ total: 10_500 });
    const v = await k.etat();
    expect([v.soldeCagnotte, v.soldePenalites]).toEqual([30_000, 500]);
  });
  it("refuse un total périmé et un tour non ouvert", async () => {
    const k = await cercle();
    await refus(k.payer("membre", "membre", 2), "CONFLIT");
    jour = "2027-02-03";
    await refus(k.payer("membre", "membre", 1, 10_000), "CONFLIT");
    await k.payer("membre", "membre", 2); // le tour 1 traîne, mais il est échu : le tour 2 est ouvert
  });
  it("refuse de payer deux fois, même en parallèle", async () => {
    const k = await cercle();
    const r = await Promise.allSettled(Array.from({ length: 8 }, () => k.payer("membre", "membre", 1)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    for (const x of r) if (x.status === "rejected") expect(x.reason).toMatchObject({ code: "DOUBLE_PAIEMENT" });
    expect((await k.etat()).soldeCagnotte).toBe(10_000);
  });
  it("une relance par jour, seulement pour qui n'a pas payé", async () => {
    const k = await cercle();
    const p = { tontineId: k.id, tourId: k.t[0]!, membreId: k.m.membre! };
    await relancer(c("tresorier"), p);
    await refus(relancer(c("gerant"), p), "CONFLIT");
    expect((await mesRelances(c("membre"))).filter((x) => x.tourId === p.tourId)).toHaveLength(1);
    await k.payer("membre", "membre", 1);
    jour = "2027-01-02";
    await refus(relancer(c("tresorier"), p), "INVALIDE");
  });
});

describe("versement de la cagnotte", () => {
  it("exige une cagnotte complète et respecte l'ordre des tours", async () => {
    const k = await cercle();
    await k.payer("gerant", "gerant", 1);
    await refus(k.verser("tresorier", 1), "CONFLIT");
    jour = "2027-02-01";
    await k.tousPaient(2);
    await refus(k.verser("tresorier", 2), "CONFLIT");
  });
  it("aucun double versement, même avec dix clics simultanés", async () => {
    const k = await cercle();
    await k.tousPaient(1);
    const r = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => k.verser(i % 2 ? "gerant" : "tresorier", 1)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    for (const x of r) if (x.status === "rejected") expect(x.reason).toMatchObject({ code: "DOUBLE_PAIEMENT" });
    const v = await k.etat();
    expect(v.journal.filter((e) => e.type === "versement")).toHaveLength(1);
    expect(v.soldeCagnotte).toBe(0);
    await refus(k.verser("gerant", 1), "DOUBLE_PAIEMENT");
    await expect(k.verser("gerant", 1)).rejects.toThrow("La cagnotte de ce tour est déjà versée.");
  });
  it("cycle complet : chacun reçoit une fois exactement ce qu'il a cotisé au total", async () => {
    const k = await cercle({ ordre: "tirage" });
    for (const n of [1, 2, 3]) {
      jour = (await k.etat()).tours[n - 1]!.echeance;
      await k.tousPaient(n);
      await k.verser("tresorier", n);
    }
    const v = await k.etat();
    expect(v.tontine.statut).toBe("terminee");
    expect(v.courant).toBeNull();
    expect(v.soldeCagnotte).toBe(0);
    const recus = v.journal.filter((e) => e.type === "versement");
    expect(new Set(recus.map((e) => e.membreId)).size).toBe(3);
    for (const e of recus) expect(-e.montant).toBe(10_000 * 3);
    expect(verifierChaine(v.journal)).toEqual({ integre: true });
  });
});

describe("tirage à chaque tour", () => {
  const tirer = (k: Awaited<ReturnType<typeof cercle>>, qui: string, n: number) =>
    tirerBeneficiaire(c(qui), { tontineId: k.id, tourId: k.t[n - 1]! });

  it("attend une cagnotte complète et le bon rôle, et précède le versement", async () => {
    const k = await cercle({ ordre: "tirage_par_tour" });
    expect((await k.etat()).tours.map((t) => t.beneficiaire)).toEqual([null, null, null]);
    await refus(tirer(k, "gerant", 1), "CONFLIT");
    await k.tousPaient(1);
    await refus(tirer(k, "membre", 1), "INTERDIT");
    await refus(tirer(k, "etranger", 1), "INTROUVABLE");
    await refus(k.verser("gerant", 1), "CONFLIT");
    jour = "2027-02-01";
    await k.tousPaient(2);
    await refus(tirer(k, "gerant", 2), "CONFLIT");
  });
  it("dix tirages simultanés : un seul compte, et rien ne permet de le refaire", async () => {
    const k = await cercle({ ordre: "tirage_par_tour" });
    await k.tousPaient(1);
    const r = await Promise.allSettled(Array.from({ length: 10 }, () => tirer(k, "tresorier", 1)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const elu = (await k.etat()).tours[0]!.beneficiaireId!;
    await k.verser("gerant", 1);
    // Défaire le versement et une cotisation ne rouvre pas le tirage.
    const annulerDernier = async (type: string) => {
      const e = (await k.etat()).journal.filter((x) => x.type === type).at(-1)!;
      await annulerEcriture(c("gerant"), { tontineId: k.id, ecritureId: e.id, motif: "essai de triche" });
    };
    await annulerDernier("versement");
    await annulerDernier("cotisation");
    await refus(tirer(k, "gerant", 1), "CONFLIT");
    expect((await k.etat()).tours[0]!.beneficiaireId).toBe(elu);
    const autre = Object.values(k.m).find((id) => id !== elu)!;
    for (const valeur of [autre, null]) {
      const e = await base.update(tours).set({ beneficiaireId: valeur }).where(eq(tours.id, k.t[0]!)).then(() => null, (x: unknown) => x);
      expect(erreurContient(e, "TIRAGE_DEFINITIF")).toBe(true);
    }
  });
  it("cycle complet : personne n'est tiré deux fois, et chaque tirage se recalcule", async () => {
    const k = await cercle({ ordre: "tirage_par_tour" });
    for (const n of [1, 2, 3]) {
      jour = (await k.etat()).tours[n - 1]!.echeance;
      await k.tousPaient(n);
      const { beneficiaire } = await tirer(k, "tresorier", n);
      const v = await k.etat();
      const t = v.tours[n - 1]!;
      expect(t.beneficiaire?.nom).toBe(beneficiaire);
      expect(v.journal.at(-1)).toMatchObject({ type: "evenement", tourId: t.id, membreId: t.beneficiaireId });
      expect(v.journal.at(-1)!.note).toContain(t.graine);
      const candidats = membresATirer(v.membres.map((m) => m.id), v.tours, n);
      expect(candidats).toHaveLength(4 - n);
      expect(tirerOrdre(t.graine!, candidats)[0]).toBe(t.beneficiaireId);
      await k.verser("tresorier", n);
    }
    const v = await k.etat();
    expect(new Set(v.tours.map((t) => t.beneficiaireId)).size).toBe(3);
    expect(v.tontine.statut).toBe("terminee");
    expect(verifierChaine(v.journal)).toEqual({ integre: true });
  });
  it("ne concerne pas les autres modes", async () => {
    const k = await cercle();
    await k.tousPaient(1);
    await refus(tirer(k, "gerant", 1), "INVALIDE");
  });
});

describe("journal et écritures inverses", () => {
  const annuler = (k: Awaited<ReturnType<typeof cercle>>, ecritureId: string, motif = "erreur de saisie") =>
    annulerEcriture(c("tresorier"), { tontineId: k.id, ecritureId, motif });

  it("annuler une cotisation annule sa pénalité, conserve l'original et permet de repayer", async () => {
    const k = await cercle();
    jour = "2027-02-10";
    await k.payer("membre", "membre", 1);
    const avant = await k.etat();
    const cotisation = avant.journal.find((e) => e.type === "cotisation")!;
    await refus(annuler(k, cotisation.id, " "), "INVALIDE");
    await annuler(k, cotisation.id);
    const v = await k.etat();
    expect(v.journal).toHaveLength(avant.journal.length + 2);
    expect(v.journal.slice(0, avant.journal.length)).toEqual(avant.journal);
    expect([v.soldeCagnotte, v.soldePenalites]).toEqual([0, 0]);
    await refus(annuler(k, cotisation.id), "CONFLIT");
    await refus(annuler(k, v.journal.at(-1)!.id), "INVALIDE");
    await k.payer("membre", "membre", 1);
    expect((await k.etat()).soldeCagnotte).toBe(10_000);
    expect(verifierChaine((await k.etat()).journal)).toEqual({ integre: true });
  });
  it("on peut lever une pénalité seule", async () => {
    const k = await cercle();
    jour = "2027-02-10";
    await k.payer("membre", "membre", 1);
    await annuler(k, (await k.etat()).journal.find((e) => e.type === "penalite")!.id, "geste du groupe");
    const v = await k.etat();
    expect([v.soldeCagnotte, v.soldePenalites]).toEqual([10_000, 0]);
    expect(v.tours[0]!.lignes.find((l) => l.membreId === k.m.membre)!.statut).toBe("paye");
  });
  it("ne touche pas aux cotisations d'une cagnotte versée, et défait les versements en ordre inverse", async () => {
    const k = await cercle();
    await k.tousPaient(1);
    await k.verser("gerant", 1);
    jour = "2027-02-01";
    await k.tousPaient(2);
    await k.verser("gerant", 2);
    const j = (await k.etat()).journal;
    const [v1, v2] = j.filter((e) => e.type === "versement");
    await refus(annuler(k, j.find((e) => e.type === "cotisation")!.id), "CONFLIT");
    await refus(annuler(k, v1!.id), "CONFLIT");
    await annuler(k, v2!.id);
    await annuler(k, v1!.id);
    expect((await k.etat()).soldeCagnotte).toBe(60_000);
    await k.verser("gerant", 1);
    expect((await k.etat()).soldeCagnotte).toBe(30_000);
  });
  it("annuler le dernier versement rouvre la tontine", async () => {
    const k = await cercle();
    for (const n of [1, 2, 3]) {
      jour = (await k.etat()).tours[n - 1]!.echeance;
      await k.tousPaient(n);
      await k.verser("gerant", n);
    }
    await annuler(k, (await k.etat()).journal.at(-1)!.id);
    const v = await k.etat();
    expect([v.tontine.statut, v.courant?.numero]).toEqual(["active", 3]);
  });
  it("la base refuse de réécrire le passé, même hors de l'application", async () => {
    const k = await cercle();
    await expect(base.update(ecritures).set({ note: "x" }).where(eq(ecritures.tontineId, k.id))).rejects.toThrow();
    await expect(base.delete(ecritures).where(eq(ecritures.tontineId, k.id))).rejects.toThrow();
    expect(await base.$count(tours, eq(tours.tontineId, k.id))).toBe(3);
    expect(await base.$count(tontines, eq(tontines.id, k.id))).toBe(1);
  });
});

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import type { Base } from "@/serveur/base";
import { tontines, utilisateurs } from "@/serveur/schema";
import { semer } from "@/serveur/semer";
import { lireEtat } from "@/serveur/services/etat";
import { genererReleve } from "@/serveur/pdf";
import { verifierChaine } from "@/domaine/journal";
import { baseDeTest } from "./outils";

const outils: { base: Base; fermer: () => void }[] = [];
afterAll(() => outils.forEach((o) => o.fermer()));

/** Les dates de la démo sont relatives : on l'essaie sur des jours piégeux (fin de mois, année bissextile). */
describe.each(["2026-12-23", "2027-01-31", "2027-02-28", "2028-02-29", "2027-05-27"])("démo semée le %s", (jour) => {
  let base: Base;
  beforeAll(async () => {
    const o = await baseDeTest();
    outils.push(o);
    base = o.base;
    await semer(base, new Date(`${jour}T00:20:00Z`), "Africa/Abidjan");
  });

  it("montre les trois statuts, un journal intact et des dates jamais futures", async () => {
    const ids = await base.select({ id: tontines.id }).from(tontines);
    const etats = await Promise.all(ids.map((t) => lireEtat(base, t.id, jour)));
    expect(etats.map((e) => e.tontine.statut).sort()).toEqual(["active", "active", "constitution", "terminee"]);
    const statuts = new Set(etats.flatMap((e) => e.tours.flatMap((t) => t.lignes.map((l) => l.statut))));
    expect(statuts).toEqual(new Set(["paye", "en_attente", "en_retard", "a_venir"]));
    const limite = new Date(`${jour}T00:20:00Z`).getTime();
    for (const e of etats) {
      expect(verifierChaine(e.journal)).toEqual({ integre: true });
      const dates = e.journal.map((x) => x.creeLe);
      expect([...dates].sort((a, b) => a - b)).toEqual(dates);
      expect(Math.max(0, ...dates)).toBeLessThanOrEqual(limite);
    }
  });

  it("produit un PDF lisible, même avec des caractères hors Latin-1", async () => {
    const [u] = await base.select().from(utilisateurs).limit(1);
    const [t] = await base.select().from(tontines).limit(1);
    const etat = await lireEtat(base, t!.id, jour);
    etat.tontine.nom = "Ŋgalaŋ 🎉 " + "très long nom ".repeat(6);
    const pdf = await genererReleve({ etat, acteurs: new Map([[u!.id, "Ɗiallo"]]), maintenant: new Date(), fuseau: "Africa/Abidjan" });
    expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThanOrEqual(1);
  });
});

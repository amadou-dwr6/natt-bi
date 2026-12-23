import { describe, expect, it } from "vitest";
import { grilleDuMois } from "@/domaine/calendrier";
import { calculerRappels, type SituationTontine } from "@/domaine/rappels";

type Tour = SituationTontine["tours"][number];
const tour = (t: Partial<Tour> = {}): Tour => ({
  id: "r1", numero: 1, echeance: "2027-01-10", beneficiaireId: "autre", beneficiaire: "Awa", complet: false,
  versement: null, monStatut: "en_attente", maPenalite: 0, retardataires: 0, relance: null, ...t,
});
const situation = (t: Partial<Tour>, s: Partial<SituationTontine> = {}): SituationTontine => ({
  id: "t", nom: "T", statut: "active", montant: 1000, cagnotte: 3000, placesLibres: 0, role: "membre", moiId: "moi",
  courant: 1, tours: [tour(t)], ...s,
});
const cles = (s: SituationTontine, jour = "2027-01-07") => calculerRappels([s], jour).map((r) => r.cle);

describe("rappels", () => {
  it("annonce l'échéance cinq jours avant, pas plus tôt", () => {
    expect(cles(situation({}), "2027-01-04")).toEqual([]);
    expect(cles(situation({}), "2027-01-05")).toEqual(["echeance:r1"]);
    expect(cles(situation({ monStatut: "paye" }))).toEqual([]);
  });
  it("signale le retard avec le total dû, en premier", () => {
    const r = calculerRappels([situation({ monStatut: "en_retard", maPenalite: 200, beneficiaireId: "moi" })], "2027-01-12");
    expect(r[0]).toMatchObject({ cle: "retard:r1", ton: "urgent" });
    expect(r[0]!.texte).toContain("1\u00a0200\u00a0F");
  });
  it("réserve les rappels de caisse à ceux qui la tiennent", () => {
    const t = { monStatut: "paye" as const, complet: true, retardataires: 2 };
    expect(cles(situation(t))).toEqual([]);
    expect(cles(situation(t, { role: "tresorier" }))).toEqual(["averser:r1", "retardataires:r1:2"]);
  });
  it("annonce le tirage à la caisse quand le bénéficiaire n'est pas encore connu", () => {
    const t = { monStatut: "paye" as const, complet: true, beneficiaireId: null, beneficiaire: null };
    expect(cles(situation(t, { role: "tresorier" }))).toEqual(["atirer:r1"]);
    expect(cles(situation(t))).toEqual([]);
  });
  it("propose de démarrer au seul gérant", () => {
    const s = { statut: "constitution" as const, tours: [] };
    expect(cles(situation({}, { ...s, role: "gerant" }))).toEqual(["pret:t"]);
    expect(cles(situation({}, { ...s, role: "tresorier" }))).toEqual([]);
  });
  it("une relance disparaît une fois la part payée", () => {
    expect(cles(situation({ relance: "x" }))).toContain("relance:x");
    expect(cles(situation({ relance: "x", monStatut: "paye" }))).toEqual([]);
  });
});

describe("calendrier", () => {
  it("cale les semaines sur le lundi", () => {
    const g = grilleDuMois("2027-02-01"); // un lundi, 28 jours
    expect(g).toHaveLength(4);
    expect(g[0]![0]).toBe("2027-02-01");
    const a = grilleDuMois("2027-08-01"); // un dimanche
    expect(a[0]).toEqual([null, null, null, null, null, null, "2027-08-01"]);
    expect(a.flat().filter(Boolean)).toHaveLength(31);
  });
});

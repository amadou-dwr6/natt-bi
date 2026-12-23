import { describe, expect, it } from "vitest";
import { calculerCagnotte, formaterFCFA, lireMontant, pourcentageEntier } from "@/domaine/montants";
import { ajouterMois, dateDuJour, echeanceDuTour, estDateCivile, joursEntre } from "@/domaine/dates";
import { calculerPenalite, type ReglePenalite } from "@/domaine/penalites";
import { numeroTourCourant, planifierTours, tirerOrdre, tourOuvert } from "@/domaine/tours";
import { peut, ROLES, type Action } from "@/domaine/permissions";
import {
  calculerEmpreinte, ecrituresActives, EMPREINTE_ORIGINE, solde, statutCotisation, verifierChaine,
  type Ecriture,
} from "@/domaine/journal";

describe("montants", () => {
  it("lit les saisies usuelles", () => {
    for (const s of ["10000", "10 000", " 10\u00a0000 F CFA", "10 000 fcfa", "10\u202f000 F"]) {
      expect(lireMontant(s)).toBe(10_000);
    }
  });
  it("refuse décimales, signes, séparateurs ambigus et vide", () => {
    for (const s of ["10,5", "10.000", "10.5", "-500", "1e4", "", "abc", "٣", "1234567890123"]) {
      expect(lireMontant(s)).toBeNull();
    }
  });
  it("formate avec des espaces insécables", () => {
    expect(formaterFCFA(1_250_000)).toBe("1\u00a0250\u00a0000\u00a0F\u00a0CFA");
    expect(formaterFCFA(-500)).toBe("−500\u00a0F\u00a0CFA");
    expect(() => formaterFCFA(10.5)).toThrow(RangeError);
  });
  it("calcule la cagnotte et refuse les décimaux", () => {
    expect(calculerCagnotte(25_000, 12)).toBe(300_000);
    expect(() => calculerCagnotte(0.1, 3)).toThrow(RangeError);
  });
  it("arrondit les pourcentages au franc inférieur", () => {
    expect(pourcentageEntier(10_000, 5)).toBe(500);
    expect(pourcentageEntier(333, 10)).toBe(33);
    expect(pourcentageEntier(1_999, 1)).toBe(19);
    for (let m = 100; m < 3_000; m += 7) expect(Number.isInteger(pourcentageEntier(m, 7))).toBe(true);
  });
});

describe("dates et échéances", () => {
  it("garde la fin de mois sans dériver", () => {
    const e = [1, 2, 3, 4].map((n) => echeanceDuTour("2027-01-31", "mensuelle", n));
    expect(e).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });
  it("gère les années bissextiles et le passage d'année", () => {
    expect(ajouterMois("2028-01-31", 1)).toBe("2028-02-29");
    expect(ajouterMois("2026-12-15", 1)).toBe("2027-01-15");
  });
  it("avance de 7 ou 14 jours", () => {
    expect(echeanceDuTour("2026-12-28", "hebdomadaire", 2)).toBe("2027-01-04");
    expect(echeanceDuTour("2026-12-28", "quinzaine", 3)).toBe("2027-01-25");
  });
  it("rejette les dates impossibles", () => {
    expect(estDateCivile("2027-02-30")).toBe(false);
    expect(estDateCivile("2027-2-3")).toBe(false);
    expect(estDateCivile("2027-02-28")).toBe(true);
  });
  it("dépend du fuseau pour « aujourd'hui »", () => {
    const t = new Date("2026-12-23T23:30:00Z");
    expect(dateDuJour(t, "Africa/Abidjan")).toBe("2026-12-23");
    expect(dateDuJour(t, "Africa/Douala")).toBe("2026-12-24");
    expect(joursEntre("2026-12-23", "2027-01-01")).toBe(9);
  });
});

describe("pénalités", () => {
  const regle = (r: Partial<ReglePenalite>): ReglePenalite => ({ type: "fixe", valeur: 500, grace: 0, ...r });
  const due = (r: Partial<ReglePenalite>, jour: string) => calculerPenalite(regle(r), 10_000, "2026-12-10", jour);

  it("ne s'applique ni avant, ni le jour de l'échéance", () => {
    expect(due({}, "2026-12-09")).toBe(0);
    expect(due({}, "2026-12-10")).toBe(0);
    expect(due({}, "2026-12-11")).toBe(500);
  });
  it("respecte exactement le délai de grâce", () => {
    expect(due({ grace: 3 }, "2026-12-13")).toBe(0);
    expect(due({ grace: 3 }, "2026-12-14")).toBe(500);
  });
  it("calcule un pourcentage", () => expect(due({ type: "pourcentage", valeur: 5 }, "2026-12-20")).toBe(500));
  it("compte les jours après la grâce et plafonne à la cotisation", () => {
    expect(due({ type: "par_jour", valeur: 200, grace: 2 }, "2026-12-15")).toBe(600);
    expect(due({ type: "par_jour", valeur: 200 }, "2027-12-15")).toBe(10_000);
  });
  it("vaut zéro sans pénalité", () => expect(due({ type: "aucune" }, "2027-12-15")).toBe(0));
});

describe("tours", () => {
  const ids = Array.from({ length: 12 }, (_, i) => `m${i}`);
  it("le tirage est une permutation reproductible, indépendante de l'ordre d'entrée", () => {
    const t = tirerOrdre("graine", ids);
    expect([...t].sort()).toEqual([...ids].sort());
    expect(tirerOrdre("graine", [...ids].reverse())).toEqual(t);
    expect(tirerOrdre("autre", ids)).not.toEqual(t);
  });
  it("le tirage ne favorise personne", () => {
    const premiers = new Map<string, number>();
    for (let i = 0; i < 4_000; i++) {
      const p = tirerOrdre(`g${i}`, ["a", "b", "c", "d"])[0]!;
      premiers.set(p, (premiers.get(p) ?? 0) + 1);
    }
    for (const n of premiers.values()) expect(Math.abs(n - 1_000)).toBeLessThan(150);
  });
  it("chaque membre est bénéficiaire exactement une fois", () => {
    const tours = planifierTours(ids, "2026-12-01", "mensuelle");
    expect(tours).toHaveLength(12);
    expect(new Set(tours.map((t) => t.beneficiaireId)).size).toBe(12);
    expect(tours[11]).toMatchObject({ numero: 12, echeance: "2027-11-01" });
    expect(() => planifierTours(["a", "a"], "2026-12-01", "mensuelle")).toThrow();
  });
  it("trouve le tour courant", () => {
    expect(numeroTourCourant(3, new Set())).toBe(1);
    expect(numeroTourCourant(3, new Set([1]))).toBe(2);
    expect(numeroTourCourant(3, new Set([1, 2, 3]))).toBeNull();
  });
  it("ouvre le tour suivant quand le précédent est échu, même non versé", () => {
    const tours = planifierTours(["a", "b", "c"], "2026-12-01", "hebdomadaire");
    expect(tourOuvert(tours, 1, 1, "2026-11-01")).toBe(true);
    expect(tourOuvert(tours, 2, 1, "2026-12-01")).toBe(false);
    expect(tourOuvert(tours, 2, 1, "2026-12-02")).toBe(true);
    expect(tourOuvert(tours, 3, 1, "2026-12-02")).toBe(false);
  });
});

describe("statut d'une cotisation", () => {
  const s = (p: Partial<Parameters<typeof statutCotisation>[0]>) =>
    statutCotisation({ payee: false, ouvert: true, echeance: "2026-12-10", aujourdhui: "2026-12-10", ...p });
  it("suit la date et le paiement", () => {
    expect(s({})).toBe("en_attente");
    expect(s({ aujourdhui: "2026-12-11" })).toBe("en_retard");
    expect(s({ aujourdhui: "2026-12-11", payee: true })).toBe("paye");
    expect(s({ ouvert: false })).toBe("a_venir");
  });
});

describe("table des permissions", () => {
  it("un membre ne peut que consulter et payer sa part", () => {
    const interdites: Action[] = [
      "encaisser_pour_autrui", "verser_cagnotte", "annuler_ecriture", "relancer",
      "inviter", "gerer_membres", "configurer", "demarrer",
    ];
    for (const a of interdites) expect(peut("membre", a)).toBe(false);
    for (const r of ROLES) expect(peut(r, "consulter") && peut(r, "payer_sa_part")).toBe(true);
  });
  it("le trésorier tient la caisse mais pas l'organisation", () => {
    expect(peut("tresorier", "verser_cagnotte")).toBe(true);
    for (const a of ["inviter", "gerer_membres", "configurer", "demarrer"] as const) {
      expect(peut("tresorier", a)).toBe(false);
      expect(peut("gerant", a)).toBe(true);
    }
  });
});

describe("journal", () => {
  function chaine(parts: Partial<Ecriture>[]): Ecriture[] {
    let precedente = EMPREINTE_ORIGINE;
    return parts.map((p, i) => {
      const e = {
        id: `e${i + 1}`, tontineId: "t", rang: i + 1, type: "cotisation", compte: "cagnotte", montant: 1_000,
        tourId: "r1", membreId: "m1", acteurId: "u", annuleId: null, mode: null, note: "", creeLe: i,
        ...p, empreintePrecedente: precedente,
      } as Omit<Ecriture, "empreinte">;
      precedente = calculerEmpreinte(e);
      return { ...e, empreinte: precedente };
    });
  }
  const j = chaine([
    {}, { type: "annulation", montant: -1_000, annuleId: "e1" }, { membreId: "m2" },
    { type: "penalite", compte: "penalites", montant: 200 },
  ]);
  it("une annulation compense exactement l'écriture d'origine", () => {
    expect(ecrituresActives(j).map((e) => e.id)).toEqual(["e3", "e4"]);
    expect(solde(j, "cagnotte")).toBe(1_000);
    expect(solde(j, "penalites")).toBe(200);
  });
  it("détecte toute falsification", () => {
    expect(verifierChaine(j)).toEqual({ integre: true });
    expect(verifierChaine(j.map((e) => (e.rang === 3 ? { ...e, montant: 9_000 } : e)))).toEqual({ integre: false, rang: 3 });
    expect(verifierChaine(j.filter((e) => e.rang !== 2))).toEqual({ integre: false, rang: 2 });
  });
});

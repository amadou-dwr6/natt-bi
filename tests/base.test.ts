import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { erreurContient, type Base } from "@/serveur/base";
import { baseDeTest } from "./outils";

let base: Base;
let fermer: () => void;

beforeAll(async () => {
  ({ base, fermer } = await baseDeTest());
  await base.run(sql`INSERT INTO utilisateurs VALUES ('u','Awa','a@x.test','h',0)`);
  await base.run(sql`INSERT INTO tontines (id,nom,montant,frequence,nombre_membres,ordre,premiere_echeance,penalite_type,penalite_valeur,penalite_grace,cree_le)
    VALUES ('t','T',1000,'mensuelle',2,'fixe','2026-01-01','aucune',0,0,0)`);
  await base.run(sql`INSERT INTO membres VALUES ('m1','t','u','gerant',1,0)`);
  await base.run(sql`INSERT INTO tours VALUES ('r1','t',1,'m1','2026-01-01',NULL)`);
});
afterAll(() => fermer());

let rang = 0;
const inserer = (id: string, type: string, montant: number, annule: string | null = null, r = ++rang) =>
  base.run(sql`INSERT INTO ecritures VALUES (${id},'t',${r},${type},'cagnotte',${montant},'r1','m1','u',${annule},NULL,'',0,'p',${id})`);

async function refus(p: Promise<unknown>, code: string) {
  const e = await p.then(() => null, (x: unknown) => x);
  expect(e, "l'opération aurait dû échouer").not.toBeNull();
  expect(erreurContient(e, code), String((e as Error).cause ?? e)).toBe(true);
}

describe("garanties portées par la base elle-même", () => {
  it("refuse de modifier, supprimer ou remplacer une écriture", async () => {
    await inserer("c1", "cotisation", 1000);
    await refus(Promise.resolve(base.run(sql`UPDATE ecritures SET montant = 5 WHERE id = 'c1'`)), "JOURNAL_IMMUABLE");
    await refus(Promise.resolve(base.run(sql`DELETE FROM ecritures`)), "JOURNAL_IMMUABLE");
    await refus(
      Promise.resolve(base.run(sql`INSERT OR REPLACE INTO ecritures VALUES ('c1','t',99,'evenement','aucun',0,NULL,NULL,'u',NULL,NULL,'',0,'p','x')`)),
      "JOURNAL_IMMUABLE",
    );
  });
  it("refuse deux versements actifs pour un tour, en accepte un nouveau après annulation", async () => {
    await inserer("v1", "versement", -2000);
    await refus(inserer("v2", "versement", -2000), "DOUBLE_PAIEMENT");
    await inserer("a1", "annulation", 2000, "v1", 10);
    await inserer("v3", "versement", -2000, null, 11);
    await refus(inserer("v4", "versement", -2000, null, 12), "DOUBLE_PAIEMENT");
  });
  it("refuse deux fois la même cotisation", () => refus(inserer("c2", "cotisation", 1000, null, 20), "DOUBLE_PAIEMENT"));
  it("refuse une annulation inexacte ou répétée", async () => {
    await refus(inserer("a2", "annulation", -999, "c1", 21), "ANNULATION_INVALIDE");
    await refus(inserer("a3", "annulation", 2000, "v1", 22), "JOURNAL_IMMUABLE");
  });
  it("refuse un montant décimal", () => refus(inserer("d", "penalite", 10.5, null, 30), "ecritures_montant_entier"));
  it("applique les clés étrangères", () =>
    refus(Promise.resolve(base.run(sql`INSERT INTO sessions VALUES ('s','inconnu',0)`)), "FOREIGN KEY"));
});

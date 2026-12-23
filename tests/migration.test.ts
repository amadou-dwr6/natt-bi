import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { expect, it } from "vitest";
import { erreurContient, ouvrirBase } from "@/serveur/base";
import { migrer } from "@/serveur/migrer";

it("la migration 0003 garde les tours, leurs liens et les verrous d'une base déjà remplie", async () => {
  const dossier = mkdtempSync(join(tmpdir(), "calebasse-"));
  // Copie des migrations arrêtée à 0002, comme une base mise en ligne avant ce mode.
  const avant = join(dossier, "drizzle");
  cpSync("drizzle", avant, { recursive: true });
  const index = join(avant, "meta/_journal.json");
  const j = JSON.parse(readFileSync(index, "utf8")) as { entries: { idx: number }[] };
  writeFileSync(index, JSON.stringify({ ...j, entries: j.entries.filter((e) => e.idx <= 2) }));

  const base = ouvrirBase(`file:${join(dossier, "test.db")}`);
  await migrate(base, { migrationsFolder: avant });
  await base.run(sql`INSERT INTO utilisateurs VALUES ('u','Awa','a@x.test','h',0)`);
  await base.run(sql`INSERT INTO tontines (id,nom,montant,frequence,nombre_membres,ordre,premiere_echeance,penalite_type,penalite_valeur,penalite_grace,cree_le)
    VALUES ('t','T',1000,'mensuelle',2,'fixe','2026-01-01','aucune',0,0,0)`);
  await base.run(sql`INSERT INTO membres VALUES ('m1','t','u','gerant',1,0)`);
  await base.run(sql`INSERT INTO tours VALUES ('r1','t',1,'m1','2026-01-01')`);
  await base.run(sql`INSERT INTO ecritures VALUES ('e1','t',1,'cotisation','cagnotte',1000,'r1','m1','u',NULL,NULL,'',0,'p','x')`);

  await migrer(base);

  expect((await base.run(sql`SELECT beneficiaire_id, echeance, graine FROM tours`)).rows[0]).toMatchObject({
    beneficiaire_id: "m1", echeance: "2026-01-01", graine: null,
  });
  expect((await base.run(sql`PRAGMA foreign_key_check`)).rows).toEqual([]);
  expect((await base.run(sql`SELECT sql FROM sqlite_master WHERE name = 'ecritures'`)).rows[0]!.sql).toMatch(/REFERENCES [`"]tours[`"]/);
  const refus = async (requete: ReturnType<typeof sql>, code: string) => {
    const e = await Promise.resolve(base.run(requete)).then(() => null, (x: unknown) => x);
    expect(erreurContient(e, code), code).toBe(true);
  };
  await refus(sql`UPDATE tours SET beneficiaire_id = NULL`, "TIRAGE_DEFINITIF");
  await refus(sql`DELETE FROM ecritures`, "JOURNAL_IMMUABLE");
  await refus(sql`INSERT INTO sessions VALUES ('s','inconnu',0)`, "FOREIGN KEY");
  base.$client.close();
  rmSync(dossier, { recursive: true, force: true });
});

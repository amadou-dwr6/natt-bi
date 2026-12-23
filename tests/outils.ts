import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ouvrirBase, type Base } from "@/serveur/base";
import { migrer } from "@/serveur/migrer";

/** Vraie base SQLite dans un fichier jetable : « :memory: » ne survit pas aux transactions libSQL. */
export async function baseDeTest(): Promise<{ base: Base; fermer: () => void }> {
  // Pour éprouver un vrai serveur libSQL (jetable, et un seul fichier de test à la fois).
  if (process.env.BASE_DE_TEST) {
    const base = ouvrirBase(process.env.BASE_DE_TEST);
    await migrer(base);
    return { base, fermer: () => base.$client.close() };
  }
  const dossier = mkdtempSync(join(tmpdir(), "calebasse-"));
  const base = ouvrirBase(`file:${join(dossier, "test.db")}`);
  await migrer(base);
  return {
    base,
    fermer: () => {
      base.$client.close();
      rmSync(dossier, { recursive: true, force: true });
    },
  };
}

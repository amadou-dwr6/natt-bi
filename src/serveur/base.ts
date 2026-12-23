import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Base = LibSQLDatabase<typeof schema> & { $client: Client };
export type Tx = Parameters<Parameters<Base["transaction"]>[0]>[0];
/** Lecture possible dans ou hors transaction. */
export type Lecteur = Base | Tx;

export function ouvrirBase(url: string, authToken?: string): Base {
  return drizzle(createClient({ url, authToken: authToken || undefined, intMode: "number" }), { schema });
}

function codes(erreur: unknown): string {
  let texte = "";
  for (let e: unknown = erreur; e instanceof Error; e = e.cause) {
    texte += ` ${e.message} ${"code" in e ? String(e.code) : ""}`;
  }
  return texte;
}

/** Vrai si l'erreur (ou l'une de ses causes) porte ce code, y compris un RAISE de déclencheur. */
export const erreurContient = (erreur: unknown, code: string) => codes(erreur).includes(code);

/**
 * Transaction d'écriture. Le client libSQL ouvre un BEGIN IMMEDIATE : les écritures sont
 * sérialisées. Si la base est occupée, on réessaie brièvement au lieu d'échouer.
 */
export async function ecrire<T>(base: Base, travail: (tx: Tx) => Promise<T>): Promise<T> {
  for (let essai = 0; ; essai++) {
    try {
      return await base.transaction(travail);
    } catch (e) {
      if (essai >= 40 || !erreurContient(e, "SQLITE_BUSY")) throw e;
      await new Promise((r) => setTimeout(r, 5 + Math.random() * 20 * Math.min(essai + 1, 5)));
    }
  }
}

import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { calculerEmpreinte, EMPREINTE_ORIGINE, type Ecriture } from "../../domaine/journal";
import type { Lecteur, Tx } from "../base";
import { ecritures, utilisateurs } from "../schema";

export type NouvelleEcriture = Pick<Ecriture, "type" | "compte" | "montant"> &
  Partial<Pick<Ecriture, "tourId" | "membreId" | "annuleId" | "mode" | "note">>;

/** Seul endroit du code qui écrit dans le journal. */
export async function ajouterEcritures(
  tx: Tx,
  p: { tontineId: string; acteurId: string; maintenant: Date },
  nouvelles: readonly NouvelleEcriture[],
): Promise<Ecriture[]> {
  const [derniere] = await tx
    .select({ rang: ecritures.rang, empreinte: ecritures.empreinte })
    .from(ecritures)
    .where(eq(ecritures.tontineId, p.tontineId))
    .orderBy(desc(ecritures.rang))
    .limit(1);
  let rang = derniere?.rang ?? 0;
  let empreintePrecedente = derniere?.empreinte ?? EMPREINTE_ORIGINE;
  const ajoutees: Ecriture[] = [];
  for (const n of nouvelles) {
    const sansEmpreinte = {
      id: randomUUID(),
      tontineId: p.tontineId,
      rang: ++rang,
      type: n.type,
      compte: n.compte,
      montant: n.montant,
      tourId: n.tourId ?? null,
      membreId: n.membreId ?? null,
      acteurId: p.acteurId,
      annuleId: n.annuleId ?? null,
      mode: n.mode ?? null,
      note: n.note ?? "",
      creeLe: p.maintenant.getTime(),
      empreintePrecedente,
    };
    const e = { ...sansEmpreinte, empreinte: calculerEmpreinte(sansEmpreinte) };
    await tx.insert(ecritures).values(e);
    ajoutees.push(e);
    empreintePrecedente = e.empreinte;
  }
  return ajoutees;
}

/** Noms des auteurs d'écritures. L'appelant a déjà vérifié le droit de consulter la tontine. */
export async function nomsActeurs(l: Lecteur, tontineId: string): Promise<Map<string, string>> {
  const lignes = await l
    .selectDistinct({ id: utilisateurs.id, nom: utilisateurs.nom })
    .from(ecritures)
    .innerJoin(utilisateurs, eq(utilisateurs.id, ecritures.acteurId))
    .where(eq(ecritures.tontineId, tontineId));
  return new Map(lignes.map((u) => [u.id, u.nom]));
}

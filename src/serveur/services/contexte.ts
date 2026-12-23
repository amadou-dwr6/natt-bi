import { and, eq } from "drizzle-orm";
import { dateDuJour, type DateCivile } from "../../domaine/dates";
import { peut, type Action } from "../../domaine/permissions";
import type { Base, Lecteur } from "../base";
import { interdit, introuvable } from "../erreurs";
import { membres, tontines } from "../schema";

/** Tout ce dont un service a besoin. L'horloge est injectée pour tester les échéances. */
export type Contexte = {
  base: Base;
  utilisateurId: string;
  maintenant: Date;
  fuseau: string;
};

export const aujourdhui = (c: Pick<Contexte, "maintenant" | "fuseau">): DateCivile =>
  dateDuJour(c.maintenant, c.fuseau);

/**
 * Point de passage obligé de toute opération sur une tontine. À appeler avec la transaction
 * en cours : le rôle est ainsi relu au moment même de l'écriture.
 */
export async function exigerDroit(l: Lecteur, utilisateurId: string, tontineId: string, action: Action) {
  const [ligne] = await l
    .select({ membre: membres, tontine: tontines })
    .from(membres)
    .innerJoin(tontines, eq(tontines.id, membres.tontineId))
    .where(and(eq(membres.tontineId, tontineId), eq(membres.utilisateurId, utilisateurId)));
  if (!ligne) throw introuvable();
  if (!peut(ligne.membre.role, action)) throw interdit();
  return ligne;
}

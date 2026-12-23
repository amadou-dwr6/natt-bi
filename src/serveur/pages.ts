import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ErreurMetier } from "./erreurs";
import { consulterTontine } from "./services/etat";
import { exigerContexte } from "./session";

/** Partagé entre la mise en page et la page d'une même requête. Non-membre : page 404. */
export const chargerTontine = cache(async (id: string) => {
  const c = await exigerContexte();
  try {
    return await consulterTontine(c, id);
  } catch (e) {
    if (e instanceof ErreurMetier && e.code === "INTROUVABLE") notFound();
    throw e;
  }
});

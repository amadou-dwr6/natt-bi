import "server-only";
import { ErreurMetier } from "@/serveur/erreurs";

export type Resultat = { ok: true; message: string } | { ok: false; message: string };

/** Traduit les erreurs attendues ; le reste est journalisé et masqué à l'écran. */
export async function executer(travail: () => Promise<string>): Promise<Resultat> {
  try {
    return { ok: true, message: await travail() };
  } catch (e) {
    if (e instanceof ErreurMetier) return { ok: false, message: e.message };
    // redirect() et notFound() passent par une exception propre à Next.js.
    if (e instanceof Error && "digest" in e) throw e;
    console.error(e);
    return { ok: false, message: "Un problème est survenu, rien n’a été enregistré. Réessayez." };
  }
}

export const champ = (f: FormData, nom: string): string => {
  const v = f.get(nom);
  return typeof v === "string" ? v : "";
};

"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  changerRole, creerInvitation, creerTontine, demarrerTontine, deplacerMembre, modifierTontine, rejoindre,
  retirerMembre, revoquerInvitation, supprimerTontine,
} from "@/serveur/services/tontines";
import { exigerContexte } from "@/serveur/session";
import { champ, executer, type Resultat } from "./resultat";

/** Les droits sont vérifiés dans les services : ces actions ne font que lire le formulaire. */
const rafraichir = () => revalidatePath("/", "layout");

export async function actionCreer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  let id = "";
  const r = await executer(async () => {
    id = await creerTontine(c, Object.fromEntries(f));
    return "Tontine créée.";
  });
  if (r.ok) redirect(`/tontines/${id}`);
  return r;
}

export async function actionModifier(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await modifierTontine(c, champ(f, "tontineId"), Object.fromEntries(f));
    rafraichir();
    return "Règles modifiées.";
  });
}

export async function actionSupprimer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  const r = await executer(async () => {
    await supprimerTontine(c, champ(f, "tontineId"));
    rafraichir();
    return "Tontine supprimée.";
  });
  if (r.ok) redirect("/tableau");
  return r;
}

export async function actionInviter(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await creerInvitation(c, champ(f, "tontineId"));
    rafraichir();
    return "Nouveau lien créé.";
  });
}

export async function actionRevoquer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await revoquerInvitation(c, champ(f, "tontineId"));
    rafraichir();
    return "Lien désactivé.";
  });
}

export async function actionRejoindre(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  let id = "";
  const r = await executer(async () => {
    id = await rejoindre(c, champ(f, "jeton"));
    rafraichir();
    return "Bienvenue dans le cercle.";
  });
  if (r.ok) redirect(`/tontines/${id}`);
  return r;
}

export async function actionRole(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await changerRole(c, champ(f, "tontineId"), champ(f, "membreId"), champ(f, "role"));
    rafraichir();
    return "Rôle modifié.";
  });
}

export async function actionDeplacer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    const sens = champ(f, "sens") === "monter" ? "monter" : "descendre";
    await deplacerMembre(c, champ(f, "tontineId"), champ(f, "membreId"), sens);
    rafraichir();
    return "Ordre modifié.";
  });
}

export async function actionRetirer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await retirerMembre(c, champ(f, "tontineId"), champ(f, "membreId"));
    rafraichir();
    return "Membre retiré.";
  });
}

export async function actionDemarrer(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    await demarrerTontine(c, champ(f, "tontineId"));
    rafraichir();
    return "La tontine a démarré.";
  });
}

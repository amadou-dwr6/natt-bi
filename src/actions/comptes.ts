"use server";
import { redirect } from "next/navigation";
import {
  changerMotDePasse, cheminInterne, inscrire, verifierIdentifiants,
} from "@/serveur/services/comptes";
import { COMPTES_DEMO, DEMO_ACTIVE } from "@/serveur/demo";
import { ErreurMetier } from "@/serveur/erreurs";
import { adresseIp, base, connecter, deconnecter, exigerContexte, jetonCourant } from "@/serveur/session";
import { champ, executer, type Resultat } from "./resultat";

export async function actionInscrire(f: FormData): Promise<Resultat> {
  const r = await executer(async () => {
    const u = await inscrire(base(), Object.fromEntries(f), new Date());
    await connecter(u.id);
    return "Bienvenue !";
  });
  if (r.ok) redirect(cheminInterne(champ(f, "suite")));
  return r;
}

export async function actionConnecter(f: FormData): Promise<Resultat> {
  const r = await executer(async () => {
    const u = await verifierIdentifiants(base(), Object.fromEntries(f), await adresseIp(), new Date());
    await connecter(u.id);
    return "Content de vous revoir.";
  });
  if (r.ok) redirect(cheminInterne(champ(f, "suite")));
  return r;
}

export async function actionDeconnecter(): Promise<void> {
  await deconnecter();
  redirect("/");
}

export async function actionMotDePasse(f: FormData): Promise<Resultat> {
  const c = await exigerContexte();
  return executer(async () => {
    if (DEMO_ACTIVE && COMPTES_DEMO.some((u) => u.email === c.utilisateur.email)) {
      throw new ErreurMetier("INTERDIT", "Le mot de passe d’un compte de démonstration ne se change pas.");
    }
    await changerMotDePasse(c, Object.fromEntries(f), await jetonCourant());
    return "Mot de passe modifié. Vos autres appareils sont déconnectés.";
  });
}

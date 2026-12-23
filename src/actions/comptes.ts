"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  accepterDemande, changerMotDePasse, cheminInterne, creerReinitialisation, inscrire, reinitialiserMotDePasse, verifierIdentifiants,
} from "@/serveur/services/comptes";
import { COMPTES_DEMO, DEMO_ACTIVE } from "@/serveur/demo";
import { ErreurMetier } from "@/serveur/erreurs";
import { courrielActif, envoyerReinitialisation } from "@/serveur/courriel";
import { adresseDuSite, adresseIp, base, connecter, deconnecter, exigerContexte, jetonCourant } from "@/serveur/session";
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

export async function actionDemanderReinitialisation(f: FormData): Promise<Resultat> {
  return executer(async () => {
    const maintenant = new Date();
    const email = await accepterDemande(base(), Object.fromEntries(f), await adresseIp(), maintenant);
    const site = await adresseDuSite();
    if (!courrielActif() || !site) {
      throw new ErreurMetier("CONFLIT", "Ce site n’envoie pas encore d’e-mails. Contactez la personne qui le gère.");
    }
    // Après la réponse : son délai ne révèle pas si le compte existe.
    after(async () => {
      try {
        if (COMPTES_DEMO.some((u) => u.email === email)) return;
        const r = await creerReinitialisation(base(), email, maintenant);
        if (r) await envoyerReinitialisation(email, r.nom, `${site}/reinitialisation/${r.jeton}`);
      } catch (e) {
        console.error("Envoi du lien de réinitialisation impossible :", e instanceof Error ? e.message : e);
      }
    });
    return "Demande enregistrée. Consultez vos e-mails.";
  });
}

export async function actionReinitialiser(f: FormData): Promise<Resultat> {
  const r = await executer(async () => {
    await connecter(await reinitialiserMotDePasse(base(), Object.fromEntries(f), new Date()));
    return "Mot de passe modifié.";
  });
  if (r.ok) redirect("/tableau");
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

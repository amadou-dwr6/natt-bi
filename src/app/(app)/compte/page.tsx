import type { Metadata } from "next";
import { actionDeconnecter, actionMotDePasse } from "@/actions/comptes";
import { Champ, Saisie } from "@/composants/elements";
import { Contenu, Entete } from "@/composants/entete";
import { Envoyer, Formulaire } from "@/composants/formulaire";
import { COMPTES_DEMO, DEMO_ACTIVE } from "@/serveur/demo";
import { exigerContexte } from "@/serveur/session";

export const metadata: Metadata = { title: "Compte" };

export default async function Compte() {
  const { utilisateur } = await exigerContexte();
  const demo = DEMO_ACTIVE && COMPTES_DEMO.some((c) => c.email === utilisateur.email);
  return (
    <>
      <Entete titre={utilisateur.nom}><p className="mt-2 text-lait/90">{utilisateur.email}</p></Entete>
      <Contenu>
        <section className="panneau max-w-lg">
          <h2 className="text-2xl">Mot de passe</h2>
          {demo ? (
            <p className="mt-2 text-terre">Le mot de passe d’un compte de démonstration ne se change pas : il est partagé.</p>
          ) : (
            <Formulaire action={actionMotDePasse} className="mt-4 space-y-4">
              <Champ libelle="Mot de passe actuel"><Saisie name="actuel" type="password" autoComplete="current-password" required /></Champ>
              <Champ libelle="Nouveau mot de passe" aide="10 caractères au minimum."><Saisie name="nouveau" type="password" autoComplete="new-password" minLength={10} maxLength={200} required /></Champ>
              <Envoyer>Changer le mot de passe</Envoyer>
            </Formulaire>
          )}
        </section>
        <Formulaire action={actionDeconnecter} className="mt-6"><Envoyer variante="contour">Se déconnecter</Envoyer></Formulaire>
      </Contenu>
    </>
  );
}

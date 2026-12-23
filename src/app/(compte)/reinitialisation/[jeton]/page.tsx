import type { Metadata } from "next";
import Link from "next/link";
import { actionReinitialiser } from "@/actions/comptes";
import { Champ, Saisie } from "@/composants/elements";
import { Envoyer, Formulaire } from "@/composants/formulaire";
import { bouton } from "@/composants/styles";
import { reinitialisationValable } from "@/serveur/services/comptes";
import { base } from "@/serveur/session";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false } };

/** Ouvrir la page ne consomme pas le lien : les messageries visitent souvent les liens avant la personne. */
export default async function Reinitialisation({ params }: PageProps<"/reinitialisation/[jeton]">) {
  const { jeton } = await params;
  if (!(await reinitialisationValable(base(), jeton, new Date()))) {
    return (
      <>
        <h1 className="text-3xl">Lien expiré</h1>
        <p className="mt-3">Ce lien a déjà servi, ou il date de plus d’une heure.</p>
        <Link href="/mot-de-passe-oublie" className={`${bouton.principal} mt-6`}>Demander un nouveau lien</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-3xl">Nouveau mot de passe</h1>
      <Formulaire action={actionReinitialiser} className="mt-6 space-y-4">
        <input type="hidden" name="jeton" value={jeton} />
        <Champ libelle="Nouveau mot de passe" aide="10 caractères au minimum. Vos autres appareils seront déconnectés.">
          <Saisie name="nouveau" type="password" autoComplete="new-password" required minLength={10} maxLength={200} />
        </Champ>
        <Envoyer className="w-full">Enregistrer et me connecter</Envoyer>
      </Formulaire>
    </>
  );
}

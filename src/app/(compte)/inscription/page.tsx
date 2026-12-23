import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { actionInscrire } from "@/actions/comptes";
import { Champ, Saisie } from "@/composants/elements";
import { Envoyer, Formulaire } from "@/composants/formulaire";
import { cheminInterne } from "@/serveur/services/comptes";
import { utilisateurCourant } from "@/serveur/session";

export const metadata: Metadata = { title: "Inscription" };

export default async function Inscription({ searchParams }: PageProps<"/inscription">) {
  const suite = cheminInterne((await searchParams).suite);
  if (await utilisateurCourant()) redirect(suite);
  return (
    <>
      <h1 className="text-3xl">Prenez place dans le cercle</h1>
      <Formulaire action={actionInscrire} className="mt-6 space-y-4">
        <input type="hidden" name="suite" value={suite} />
        <Champ libelle="Votre nom" aide="Celui que les autres membres reconnaîtront.">
          <Saisie name="nom" autoComplete="name" required minLength={2} maxLength={60} />
        </Champ>
        <Champ libelle="Adresse e-mail"><Saisie name="email" type="email" autoComplete="email" required /></Champ>
        <Champ libelle="Mot de passe" aide="10 caractères au minimum.">
          <Saisie name="motDePasse" type="password" autoComplete="new-password" required minLength={10} maxLength={200} />
        </Champ>
        <Envoyer className="w-full">Créer mon compte</Envoyer>
      </Formulaire>
      <p className="mt-5">
        Déjà inscrit ?{" "}
        <Link className="font-bold text-bissap underline underline-offset-4" href={`/connexion?suite=${encodeURIComponent(suite)}`}>
          Connectez-vous
        </Link>
      </p>
    </>
  );
}

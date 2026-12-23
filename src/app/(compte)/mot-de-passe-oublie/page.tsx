import type { Metadata } from "next";
import Link from "next/link";
import { actionDemanderReinitialisation } from "@/actions/comptes";
import { Champ, Saisie } from "@/composants/elements";
import { Envoyer, Formulaire } from "@/composants/formulaire";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function MotDePasseOublie() {
  return (
    <>
      <h1 className="text-3xl">Mot de passe oublié</h1>
      <p className="mt-3 text-terre">
        Indiquez l’adresse de votre compte. Si elle est connue, vous recevrez un lien valable une heure. Pensez à
        regarder dans les indésirables.
      </p>
      <Formulaire action={actionDemanderReinitialisation} className="mt-6 space-y-4">
        <Champ libelle="Adresse e-mail"><Saisie name="email" type="email" autoComplete="email" required /></Champ>
        <Envoyer className="w-full">Recevoir un lien</Envoyer>
      </Formulaire>
      <p className="mt-5"><Link className="font-bold text-bissap underline underline-offset-4" href="/connexion">Retour à la connexion</Link></p>
    </>
  );
}

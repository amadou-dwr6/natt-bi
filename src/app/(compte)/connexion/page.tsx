import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { actionConnecter } from "@/actions/comptes";
import { Champ, Saisie } from "@/composants/elements";
import { Envoyer, Formulaire } from "@/composants/formulaire";
import { COMPTES_DEMO, DEMO_ACTIVE, MOT_DE_PASSE_DEMO } from "@/serveur/demo";
import { cheminInterne } from "@/serveur/services/comptes";
import { utilisateurCourant } from "@/serveur/session";

export const metadata: Metadata = { title: "Connexion" };

export default async function Connexion({ searchParams }: PageProps<"/connexion">) {
  const suite = cheminInterne((await searchParams).suite);
  if (await utilisateurCourant()) redirect(suite);
  return (
    <>
      <h1 className="text-3xl">Bon retour</h1>
      <Formulaire action={actionConnecter} className="mt-6 space-y-4">
        <input type="hidden" name="suite" value={suite} />
        <Champ libelle="Adresse e-mail"><Saisie name="email" type="email" autoComplete="email" required /></Champ>
        <Champ libelle="Mot de passe"><Saisie name="motDePasse" type="password" autoComplete="current-password" required /></Champ>
        <Envoyer className="w-full">Se connecter</Envoyer>
      </Formulaire>
      <p className="mt-5">
        <Link className="font-bold text-bissap underline underline-offset-4" href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
      </p>
      <p className="mt-3">
        Pas encore de compte ?{" "}
        <Link className="font-bold text-bissap underline underline-offset-4" href={`/inscription?suite=${encodeURIComponent(suite)}`}>
          Inscrivez-vous
        </Link>
      </p>
      {DEMO_ACTIVE && (
        <section className="mt-7 border-t-2 border-trait pt-5">
          <h2 className="text-xl">Essayer la démo</h2>
          <p className="mt-1 text-sm text-terre">Trois comptes, trois rôles dans la même tontine.</p>
          <div className="mt-3 grid gap-2">
            {COMPTES_DEMO.map((u) => (
              <Formulaire key={u.email} action={actionConnecter}>
                <input type="hidden" name="suite" value={suite} />
                <input type="hidden" name="email" value={u.email} />
                <input type="hidden" name="motDePasse" value={MOT_DE_PASSE_DEMO} />
                <Envoyer variante="contour" className="w-full">{u.nom}, {u.titre}</Envoyer>
              </Formulaire>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { actionRejoindre } from "@/actions/tontines";
import { Marque } from "@/composants/elements";
import { Envoyer, Formulaire } from "@/composants/formulaire";
import { Regles } from "@/composants/regles";
import { bouton } from "@/composants/styles";
import { ErreurMetier } from "@/serveur/erreurs";
import { apercuInvitation } from "@/serveur/services/tontines";
import { base, utilisateurCourant } from "@/serveur/session";

export const metadata: Metadata = { title: "Invitation", robots: { index: false } };

export default async function Invitation({ params }: PageProps<"/invitation/[jeton]">) {
  const { jeton } = await params;
  const utilisateur = await utilisateurCourant();
  const apercu = await apercuInvitation(base(), jeton, new Date()).catch((e: unknown) => {
    if (e instanceof ErreurMetier) return e.message;
    throw e;
  });
  const suite = encodeURIComponent(`/invitation/${jeton}`);

  return (
    <div className="sur-fonce min-h-[calc(100dvh-28px)] bg-bissap px-4 pb-12 pt-5">
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-lait"><Marque /></div>
        <main className="overflow-hidden rounded-3xl bg-lait">
          <div className="lisere" />
          <div className="p-5 sm:p-8">
            {typeof apercu === "string" ? (
              <>
                <h1 className="text-3xl">Lien expiré</h1>
                <p className="mt-3">{apercu}</p>
                <Link href="/" className={`${bouton.contour} mt-6`}>Retour à l’accueil</Link>
              </>
            ) : (
              <>
                <p className="text-terre">{apercu.invitant} vous invite à rejoindre</p>
                <h1 className="mt-1 text-3xl">{apercu.tontine.nom}</h1>
                {apercu.tontine.description && <p className="mt-3">{apercu.tontine.description}</p>}
                <div className="my-5"><Regles tontine={apercu.tontine} /></div>
                <p className="mb-5 rounded-2xl bg-mangue-pale px-4 py-3">
                  {apercu.inscrits} place{apercu.inscrits > 1 ? "s" : ""} sur {apercu.tontine.nombreMembres} déjà prise{apercu.inscrits > 1 ? "s" : ""}.
                </p>
                {utilisateur ? (
                  <Formulaire action={actionRejoindre}>
                    <input type="hidden" name="jeton" value={jeton} />
                    <Envoyer className="w-full">Rejoindre en tant que {utilisateur.nom}</Envoyer>
                  </Formulaire>
                ) : (
                  <div className="grid gap-3">
                    <Link href={`/inscription?suite=${suite}`} className={bouton.principal}>Créer un compte pour rejoindre</Link>
                    <Link href={`/connexion?suite=${suite}`} className={bouton.contour}>J’ai déjà un compte</Link>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

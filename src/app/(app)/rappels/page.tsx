import type { Metadata } from "next";
import { actionToutLire } from "@/actions/rappels";
import { Contenu, Entete } from "@/composants/entete";
import { Envoyer, Formulaire } from "@/composants/formulaire";
import { ListeRappels } from "@/composants/liste-rappels";
import { chargerRappels } from "@/serveur/pages";

export const metadata: Metadata = { title: "Rappels" };

export default async function PageRappels() {
  const rappels = await chargerRappels();
  const nonLus = rappels.some((r) => !r.lu);
  return (
    <>
      <Entete titre="Rappels" />
      <Contenu>
        {rappels.length === 0 ? (
          <p className="panneau">Rien ne vous attend. Un rappel apparaîtra ici cinq jours avant chaque échéance.</p>
        ) : (
          <>
            <ListeRappels rappels={rappels} />
            {nonLus && <Formulaire action={actionToutLire} className="mt-5"><Envoyer variante="contour">Tout marquer comme lu</Envoyer></Formulaire>}
          </>
        )}
      </Contenu>
    </>
  );
}

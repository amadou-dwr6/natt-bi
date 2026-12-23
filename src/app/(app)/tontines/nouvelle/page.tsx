import type { Metadata } from "next";
import { actionCreer } from "@/actions/tontines";
import { Contenu, Entete } from "@/composants/entete";
import { FormulaireTontine } from "@/composants/form-tontine";
import { ajouterJours } from "@/domaine/dates";
import { aujourdhui } from "@/serveur/services/contexte";
import { exigerContexte } from "@/serveur/session";

export const metadata: Metadata = { title: "Nouvelle tontine" };

export default async function Nouvelle() {
  const jour = aujourdhui(await exigerContexte());
  return (
    <>
      <Entete titre="Nouvelle tontine">
        <p className="mt-2 text-lait/90">Tout reste modifiable jusqu’au démarrage.</p>
      </Entete>
      <Contenu>
        <div className="panneau max-w-2xl">
          <FormulaireTontine
            action={actionCreer}
            minimum={jour}
            texteEnvoi="Créer la tontine"
            valeurs={{
              nom: "", description: "", montant: 10_000, frequence: "mensuelle", nombreMembres: 6, ordre: "tirage",
              premiereEcheance: ajouterJours(jour, 14), penaliteType: "fixe", penaliteValeur: 500, penaliteGrace: 2,
            }}
          />
        </div>
      </Contenu>
    </>
  );
}

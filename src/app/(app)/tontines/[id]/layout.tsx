import type { Metadata } from "next";
import { Onglets } from "@/composants/liens";
import { LIBELLE_FREQUENCE } from "@/domaine/dates";
import { formaterFCFA } from "@/domaine/montants";
import { LIBELLE_ROLE } from "@/domaine/permissions";
import { chargerTontine } from "@/serveur/pages";

export async function generateMetadata({ params }: LayoutProps<"/tontines/[id]">): Promise<Metadata> {
  return { title: (await chargerTontine((await params).id)).tontine.nom };
}

export default async function MiseEnPageTontine({ params, children }: LayoutProps<"/tontines/[id]">) {
  const v = await chargerTontine((await params).id);
  const t = v.tontine;
  return (
    <>
      <div className="sur-fonce bg-bissap text-lait">
        <div className="mx-auto max-w-4xl px-4 pt-3 sm:px-6">
          <h1 className="text-3xl sm:text-4xl">{t.nom}</h1>
          <p className="mb-4 mt-1.5 text-lait/90">
            {formaterFCFA(t.montant)}, {LIBELLE_FREQUENCE[t.frequence].toLowerCase()}. Votre rôle : {LIBELLE_ROLE[v.moi.role].toLowerCase()}.
            {t.statut === "terminee" && " Tontine terminée."}
          </p>
          <Onglets id={t.id} demarree={t.statut !== "constitution"} />
        </div>
      </div>
      <main className="mx-auto max-w-4xl px-4 py-7 sm:px-6">{children}</main>
    </>
  );
}

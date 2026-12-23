import Link from "next/link";
import { notFound } from "next/navigation";
import { Pastille } from "@/composants/pastille";
import { formaterDate } from "@/domaine/dates";
import { formaterFCFA } from "@/domaine/montants";
import { chargerTontine } from "@/serveur/pages";

export default async function PageTours({ params }: PageProps<"/tontines/[id]/tours">) {
  const v = await chargerTontine((await params).id);
  if (v.tontine.statut === "constitution") notFound();
  return (
    <>
      <h2 className="text-2xl">À qui le tour</h2>
      <ol className="mt-5">
        {v.tours.map((t, i) => {
          const courant = t.id === v.courant?.id;
          const moi = t.beneficiaireId === v.moi.id;
          return (
            <li key={t.id} className="relative pb-3 pl-14">
              {i < v.tours.length - 1 && <span aria-hidden className={`absolute bottom-0 left-[1.2rem] top-6 w-1 ${t.versement ? "bg-gravure" : "bg-trait"}`} />}
              <span
                aria-hidden
                className={`absolute left-0 top-3 grid size-10 place-items-center rounded-full font-enseigne text-lg ring-4 ring-mil ${
                  t.versement ? "bg-gravure text-calebasse-claire" : courant ? "bg-mangue text-encre" : "bg-calebasse-claire text-gravure"
                }`}
              >
                {t.numero}
              </span>
              <Link
                href={`/tontines/${v.tontine.id}?tour=${t.numero}`}
                className={`flex items-center gap-3 rounded-2xl p-3 hover:bg-lait ${courant ? "bg-lait" : ""}`}
              >
                {t.beneficiaire ? (
                  <Pastille id={t.beneficiaire.id} nom={t.beneficiaire.nom} taille={40} />
                ) : (
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-dashed border-calebasse font-enseigne text-lg">?</span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{t.beneficiaire?.nom ?? "À tirer au sort"}{moi && <span className="font-normal text-terre"> (vous)</span>}</span>
                  <span className="block text-sm text-terre">{formaterDate(t.echeance)}</span>
                </span>
                <span className="text-right text-sm font-semibold">
                  {t.versement ? "Versée" : courant ? `${t.payes} parts sur ${v.membres.length}` : t.payes > 0 ? `${t.payes} payée${t.payes > 1 ? "s" : ""}` : ""}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-4">Chaque cagnotte vaut {formaterFCFA(v.cagnotte)}.</p>
      {v.tontine.graineTirage && (
        <details className="panneau mt-6">
          <summary className="font-bold">Vérifier le tirage au sort</summary>
          <p className="mt-3 text-terre">
            L’ordre vient du tri des membres selon l’empreinte SHA-256 de « graine:identifiant ». La graine a été tirée
            une seule fois, au démarrage. Refaites le calcul : vous trouverez le même ordre.
          </p>
          <p className="mt-3 break-all text-sm"><strong>Graine :</strong> {v.tontine.graineTirage}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {v.tours.map((t) => <li key={t.id} className="break-all"><strong>{t.numero}. {t.beneficiaire?.nom} :</strong> {t.beneficiaireId}</li>)}
          </ul>
        </details>
      )}
      {v.tours.some((t) => t.graine) && (
        <details className="panneau mt-6">
          <summary className="font-bold">Vérifier les tirages au sort</summary>
          <p className="mt-3 text-terre">
            À chaque tirage, les membres qui n’ont pas encore reçu sont triés selon l’empreinte SHA-256 de
            « graine:identifiant ». Le premier est choisi. Refaites le calcul : vous trouverez la même personne.
          </p>
          <ul className="mt-3 space-y-3 text-sm">
            {v.tours.filter((t) => t.graine).map((t) => (
              <li key={t.id} className="break-all"><strong>Tour {t.numero}, {t.beneficiaire?.nom}.</strong> Graine : {t.graine}</li>
            ))}
          </ul>
          <ul className="mt-3 space-y-1 border-t border-trait pt-3 text-sm">
            {v.membres.map((m) => <li key={m.id} className="break-all"><strong>{m.nom} :</strong> {m.id}</li>)}
          </ul>
        </details>
      )}
    </>
  );
}

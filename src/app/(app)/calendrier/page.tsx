import type { Metadata } from "next";
import Link from "next/link";
import { Contenu, Entete } from "@/composants/entete";
import { Icone } from "@/composants/icones";
import { Pastille } from "@/composants/pastille";
import { Statut } from "@/composants/elements";
import { ajouterMois, estDateCivile, formaterJourLong, formaterMois } from "@/domaine/dates";
import { grilleDuMois } from "@/domaine/calendrier";
import { formaterFCFA } from "@/domaine/montants";
import { chargerMesTontines } from "@/serveur/pages";
import { aujourdhui } from "@/serveur/services/contexte";
import { exigerContexte } from "@/serveur/session";

export const metadata: Metadata = { title: "Calendrier" };
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

export default async function PageCalendrier({ searchParams }: PageProps<"/calendrier">) {
  const jour = aujourdhui(await exigerContexte());
  const { mois } = await searchParams;
  const debut = typeof mois === "string" && estDateCivile(`${mois}-01`) ? `${mois}-01` : `${jour.slice(0, 7)}-01`;
  const evenements = (await chargerMesTontines())
    .flatMap((v) => v.tours.map((t) => ({ v, t, moi: t.beneficiaireId === v.moi.id })))
    .filter((e) => e.t.echeance.startsWith(debut.slice(0, 7)))
    .sort((a, b) => a.t.echeance.localeCompare(b.t.echeance));
  const url = (d: string) => `/calendrier?mois=${d.slice(0, 7)}`;

  return (
    <>
      <Entete titre="Calendrier des tours" />
      <Contenu>
        <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
          <section className="panneau self-start">
            <div className="mb-3 flex items-center justify-between">
              <Link href={url(ajouterMois(debut, -1))} aria-label="Mois précédent" className="grid size-11 place-items-center rounded-full hover:bg-mil"><Icone nom="retour" /></Link>
              <h2 className="text-xl first-letter:uppercase">{formaterMois(debut)}</h2>
              <Link href={url(ajouterMois(debut, 1))} aria-label="Mois suivant" className="grid size-11 place-items-center rounded-full hover:bg-mil"><Icone nom="suite" /></Link>
            </div>
            <table className="w-full table-fixed text-center">
              <thead>
                <tr>{JOURS.map((j) => <th key={j} scope="col" className="pb-2 text-sm font-semibold text-terre"><abbr title={j} className="no-underline">{j.slice(0, 2)}</abbr></th>)}</tr>
              </thead>
              <tbody>
                {grilleDuMois(debut).map((semaine, i) => (
                  <tr key={i}>
                    {semaine.map((d, k) => {
                      if (!d) return <td key={k} />;
                      const ici = evenements.filter((e) => e.t.echeance === d);
                      const moi = ici.some((e) => e.moi);
                      const style = moi ? "bg-mangue font-bold" : ici.length > 0 ? "bg-bissap font-bold text-lait" : "";
                      const numero = Number(d.slice(8));
                      return (
                        <td key={k} className="p-0.5">
                          {ici.length > 0 ? (
                            <a href={`#j${d}`} className={`mx-auto grid size-10 place-items-center rounded-full ${style}`} aria-label={`${formaterJourLong(d)}, ${ici.length} échéance${ici.length > 1 ? "s" : ""}`}>{numero}</a>
                          ) : (
                            <span aria-current={d === jour ? "date" : undefined} className={`mx-auto grid size-10 place-items-center rounded-full ${d === jour ? "border-2 border-encre font-bold" : ""}`}>{numero}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <li className="flex items-center gap-2"><span className="size-3.5 rounded-full bg-bissap" />Échéance</li>
              <li className="flex items-center gap-2"><span className="size-3.5 rounded-full bg-mangue" />Votre tour de recevoir</li>
              <li className="flex items-center gap-2"><span className="size-3.5 rounded-full border-2 border-encre" />Aujourd’hui</li>
            </ul>
          </section>
          <section>
            <h2 className="sr-only">Échéances du mois</h2>
            {evenements.length === 0 && <p>Aucune échéance ce mois-ci.</p>}
            <ul className="grid gap-3">
              {evenements.map(({ v, t, moi }) => (
                <li key={t.id} id={`j${t.echeance}`}>
                  <Link href={`/tontines/${v.tontine.id}?tour=${t.numero}`} className="block rounded-2xl bg-lait p-4 hover:bg-mangue-pale">
                    <span className="flex items-center justify-between gap-3">
                      <span className="font-bold first-letter:uppercase">{formaterJourLong(t.echeance)}</span>
                      <Statut statut={t.lignes.find((l) => l.membreId === v.moi.id)!.statut} />
                    </span>
                    <span className="mt-2 flex items-center gap-3">
                      {t.beneficiaire && <Pastille id={t.beneficiaire.id} nom={t.beneficiaire.nom} taille={36} />}
                      <span>
                        {formaterFCFA(v.cagnotte)}{t.beneficiaire ? " pour " : ", à tirer au sort"}{moi ? <strong>vous</strong> : t.beneficiaire?.nom}
                        <span className="block text-sm text-terre">{v.tontine.nom}, tour {t.numero}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </Contenu>
    </>
  );
}

import { notFound } from "next/navigation";
import { actionAnnuler } from "@/actions/caisse";
import { Champ } from "@/composants/elements";
import { Envoyer, Fenetre, Formulaire } from "@/composants/formulaire";
import { Icone } from "@/composants/icones";
import { bouton } from "@/composants/styles";
import { formaterInstant } from "@/domaine/dates";
import { LIBELLE_MODE, verifierChaine } from "@/domaine/journal";
import { formaterFCFA, formaterNombre } from "@/domaine/montants";
import { chargerTontine } from "@/serveur/pages";
import { titreEcriture } from "@/serveur/libelles";
import { base, FUSEAU } from "@/serveur/session";
import { nomsActeurs } from "@/serveur/services/journal";

export default async function PageJournal({ params }: PageProps<"/tontines/[id]/journal">) {
  const v = await chargerTontine((await params).id);
  if (v.tontine.statut === "constitution") notFound();
  const verification = verifierChaine(v.journal);
  const acteurs = await nomsActeurs(base(), v.tontine.id);
  const annulees = new Set(v.journal.map((e) => e.annuleId).filter(Boolean));
  const titre = titreEcriture(v);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-lg">
          <h2 className="text-2xl">Journal</h2>
          <p className="mt-1 text-terre">Rien ne s’efface ici. Une erreur se corrige par une écriture inverse, visible de tous.</p>
        </div>
        <a href={`/tontines/${v.tontine.id}/export`} className={bouton.contour}><Icone nom="fichier" />Exporter en PDF</a>
      </div>

      <p className={`mt-5 flex items-center gap-2 rounded-2xl px-4 py-3 font-semibold ${verification.integre ? "bg-feuille-pale text-feuille" : "bg-piment-pale text-piment"}`}>
        <Icone nom={verification.integre ? "coche" : "retard"} />
        {verification.integre
          ? `Chaîne intacte : ${v.journal.length} écriture${v.journal.length > 1 ? "s" : ""} vérifiée${v.journal.length > 1 ? "s" : ""} à l’instant.`
          : `Chaîne rompue à l’écriture n° ${verification.rang}. Le journal a été altéré en dehors de l’application.`}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-4">
        <div><dt className="text-sm text-terre">Dans la cagnotte</dt><dd className="text-lg font-bold">{formaterFCFA(v.soldeCagnotte)}</dd></div>
        <div><dt className="text-sm text-terre">Caisse des pénalités</dt><dd className="text-lg font-bold">{formaterFCFA(v.soldePenalites)}</dd></div>
      </dl>

      <ol className="panneau mt-5 divide-y divide-trait py-1! sm:py-2!" reversed>
        {[...v.journal].reverse().map((e) => {
          const annulee = annulees.has(e.id);
          const tour = v.tours.find((t) => t.id === e.tourId);
          // Même règle que le service, pour ne pas proposer un geste qui serait refusé.
          const annulable =
            !annulee &&
            ((e.type === "cotisation" && !tour?.versement) ||
              e.type === "penalite" ||
              (e.type === "versement" && !v.tours.some((t) => t.versement && t.numero > (tour?.numero ?? 0))));
          return (
            <li key={e.id} className="py-3.5" id={`e${e.rang}`}>
              <div className="flex items-baseline justify-between gap-4">
                <p className={`font-bold ${annulee ? "text-terre line-through" : ""}`}>{titre(e)}</p>
                {e.montant !== 0 && (
                  <p className={`whitespace-nowrap font-bold ${annulee ? "text-terre line-through" : e.montant > 0 ? "text-feuille" : "text-piment"}`}>
                    {e.montant > 0 ? "+" : ""}{formaterNombre(e.montant)}
                  </p>
                )}
              </div>
              {e.note && <p className="mt-0.5 break-words">{e.type === "annulation" ? `Motif : ${e.note}` : e.note}</p>}
              <p className="mt-1 text-sm text-terre">
                n° {e.rang}, {formaterInstant(new Date(e.creeLe), FUSEAU)}, par {acteurs.get(e.acteurId) ?? "inconnu"}
                {e.mode && `, ${LIBELLE_MODE[e.mode].toLowerCase()}`}
                {annulee && ", annulée"}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <p className="text-sm text-terre" title={e.empreinte}>Empreinte {e.empreinte.slice(0, 12)}</p>
                {annulable && v.peut("annuler_ecriture") && (
                  <Fenetre titre={`Annuler l’écriture n° ${e.rang}`} declencheur="Annuler" variante="discret" libelle={`Annuler l’écriture n° ${e.rang}`}>
                    <p>
                      Une écriture inverse de <strong>{formaterFCFA(-e.montant)}</strong> sera ajoutée. L’écriture d’origine restera visible, barrée.
                      {e.type === "cotisation" && " Si une pénalité l’accompagne, elle sera annulée aussi."}
                    </p>
                    <Formulaire action={actionAnnuler} className="mt-4 space-y-4">
                      <input type="hidden" name="tontineId" value={v.tontine.id} />
                      <input type="hidden" name="ecritureId" value={e.id} />
                      <Champ libelle="Motif" aide="Visible par tout le cercle.">
                        <input name="motif" required minLength={3} maxLength={200} className="saisie" placeholder="Saisi pour la mauvaise personne" />
                      </Champ>
                      <Envoyer variante="danger" className="w-full">Ajouter l’écriture inverse</Envoyer>
                    </Formulaire>
                  </Fenetre>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

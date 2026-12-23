import Link from "next/link";
import { actionRelancer } from "@/actions/caisse";
import { Calebasse } from "@/composants/calebasse";
import { Statut } from "@/composants/elements";
import { Envoyer, Formulaire } from "@/composants/formulaire";
import { Icone } from "@/composants/icones";
import { FenetrePayer, FenetreTirer, FenetreVerser } from "@/composants/paiement";
import { Pastille } from "@/composants/pastille";
import { Preparation } from "@/composants/preparation";
import { segmentsDe } from "@/composants/segments";
import { delaiRelatif, formaterDate, formaterInstant } from "@/domaine/dates";
import { formaterFCFA } from "@/domaine/montants";
import { decrirePenalite } from "@/domaine/penalites";
import { membresATirer } from "@/domaine/tours";
import { chargerTontine } from "@/serveur/pages";
import { aujourdhui } from "@/serveur/services/contexte";
import { exigerContexte, FUSEAU } from "@/serveur/session";

export default async function PageCagnotte({ params, searchParams }: PageProps<"/tontines/[id]">) {
  const v = await chargerTontine((await params).id);
  if (v.tontine.statut === "constitution") return <Preparation vue={v} />;

  const jour = aujourdhui(await exigerContexte());
  const demande = Number((await searchParams).tour);
  const tour = v.tours.find((t) => t.numero === demande) ?? v.courant ?? v.tours.at(-1)!;
  const precedent = v.tours.find((t) => t.numero === tour.numero - 1);
  const suivant = v.tours.find((t) => t.numero === tour.numero + 1);
  const maLigne = tour.lignes.find((l) => l.membreId === v.moi.id)!;
  const monTour = v.tours.find((t) => t.beneficiaireId === v.moi.id);
  const parId = new Map(v.membres.map((m) => [m.id, m]));
  const reste = v.membres.length - tour.payes;
  const estCourant = tour.id === v.courant?.id;
  const url = (n: number) => `/tontines/${v.tontine.id}?tour=${n}`;
  const poids = { en_retard: 0, en_attente: 1, a_venir: 2, paye: 3 };
  const lignes = [...tour.lignes].sort((a, b) => poids[a.statut] - poids[b.statut]);

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section aria-labelledby="titre-tour">
        <div className="flex items-center justify-between">
          {precedent ? (
            <Link href={url(precedent.numero)} className="grid size-11 place-items-center rounded-full hover:bg-calebasse-claire" aria-label={`Tour ${precedent.numero}`}><Icone nom="retour" /></Link>
          ) : <span className="size-11" />}
          <h2 id="titre-tour" className="text-2xl">Tour {tour.numero} sur {v.tours.length}</h2>
          {suivant ? (
            <Link href={url(suivant.numero)} className="grid size-11 place-items-center rounded-full hover:bg-calebasse-claire" aria-label={`Tour ${suivant.numero}`}><Icone nom="suite" /></Link>
          ) : <span className="size-11" />}
        </div>
        <Calebasse
          className="mx-auto mt-3 w-full max-w-80"
          segments={segmentsDe(v)} collecte={tour.collecte} cagnotte={v.cagnotte}
          description={`Tour ${tour.numero} : ${formaterFCFA(tour.collecte)} réunis sur ${formaterFCFA(v.cagnotte)}, ${tour.payes} parts sur ${v.membres.length}.`}
        />
        {monTour && (
          <p className="mt-2 text-balance text-center text-sm text-terre">
            Le bord blanc marque votre tour, le n° {monTour.numero}{monTour.versement ? ", déjà reçu" : `, le ${formaterDate(monTour.echeance)}`}.
          </p>
        )}
        <div className="mt-5 flex items-center gap-3">
          {tour.beneficiaire ? (
            <Pastille id={tour.beneficiaire.id} nom={tour.beneficiaire.nom} taille={52} />
          ) : (
            <span aria-hidden className="grid size-[52px] shrink-0 place-items-center rounded-full border-2 border-dashed border-calebasse font-enseigne text-2xl">?</span>
          )}
          <p>
            <span className="block text-sm text-terre">{tour.versement ? "Cagnotte versée à" : "La cagnotte ira à"}</span>
            <strong className="text-lg">{!tour.beneficiaire ? "Le sort décidera" : tour.beneficiaire.id === v.moi.id ? "vous" : tour.beneficiaire.nom}</strong>
          </p>
        </div>
        <p className="mt-3 text-terre">
          {tour.versement
            ? `Versée le ${formaterInstant(new Date(tour.versement.creeLe), FUSEAU)}, n° ${tour.versement.rang} au journal.`
            : `Échéance le ${formaterDate(tour.echeance)} (${delaiRelatif(jour, tour.echeance)}).`}
        </p>

        {!tour.versement && (
          <div className="mt-5 grid gap-3">
            {!maLigne.cotisation && tour.ouvert && (
              <FenetrePayer
                tontineId={v.tontine.id} tourId={tour.id} numero={tour.numero} membre={v.moi} soiMeme
                montant={v.tontine.montant} penalite={maLigne.penaliteDue}
                texte={`Payer ma part : ${formaterFCFA(v.tontine.montant + maLigne.penaliteDue)} (simulé)`}
              />
            )}
            {estCourant && v.peut("verser_cagnotte") &&
              (tour.complet && !tour.beneficiaire ? (
                <FenetreTirer
                  tontineId={v.tontine.id} tourId={tour.id} numero={tour.numero}
                  candidats={membresATirer(v.membres.map((m) => m.id), v.tours, tour.numero).map((id) => ({ id, nom: parId.get(id)!.nom }))}
                />
              ) : tour.complet && tour.beneficiaire ? (
                <FenetreVerser tontineId={v.tontine.id} tourId={tour.id} numero={tour.numero} beneficiaire={tour.beneficiaire.nom} montant={tour.collecte} />
              ) : (
                <p className="text-sm text-terre">Vous pourrez {tour.beneficiaire ? "verser la cagnotte" : "tirer au sort le bénéficiaire"} quand les {v.membres.length} parts seront réunies.</p>
              ))}
          </div>
        )}
      </section>

      <section aria-labelledby="titre-parts">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="titre-parts" className="text-2xl">Les parts</h2>
          <p className="text-sm text-terre">
            {reste === 0 ? "Toutes réunies" : `${reste} manquante${reste > 1 ? "s" : ""}`}
          </p>
        </div>
        <ul className="panneau divide-y divide-trait py-1! sm:py-2!">
          {lignes.map((l) => {
            const m = parId.get(l.membreId)!;
            const moi = m.id === v.moi.id;
            const agir = !l.cotisation && tour.ouvert && !moi;
            return (
              <li key={l.membreId} className="py-3" data-testid={`part-${m.nom}`}>
                <div className="flex items-center gap-3">
                  <Pastille id={m.id} nom={m.nom} taille={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{m.nom}{moi && <span className="font-normal text-terre"> (vous)</span>}</p>
                    <p className="text-sm text-terre">
                      {l.cotisation
                        ? `Le ${formaterInstant(new Date(l.cotisation.creeLe), FUSEAU)}`
                        : l.penaliteDue > 0
                          ? `${formaterFCFA(v.tontine.montant)} + ${formaterFCFA(l.penaliteDue)} de pénalité`
                          : formaterFCFA(v.tontine.montant)}
                      {l.penalite && `, pénalité de ${formaterFCFA(l.penalite.montant)}`}
                    </p>
                  </div>
                  <Statut statut={l.statut} />
                </div>
                {agir && (v.peut("encaisser_pour_autrui") || v.peut("relancer")) && (
                  <div className="-mb-1.5 ml-10 flex flex-wrap items-start">
                    {v.peut("encaisser_pour_autrui") && (
                      <FenetrePayer
                        tontineId={v.tontine.id} tourId={tour.id} numero={tour.numero} membre={m} soiMeme={false}
                        montant={v.tontine.montant} penalite={l.penaliteDue} texte="Encaisser" variante="discret"
                      />
                    )}
                    {v.peut("relancer") && (
                      <Formulaire action={actionRelancer}>
                        <input type="hidden" name="tontineId" value={v.tontine.id} />
                        <input type="hidden" name="tourId" value={tour.id} />
                        <input type="hidden" name="membreId" value={m.id} />
                        <Envoyer variante="discret" aria-label={`Relancer ${m.nom}`}>Relancer</Envoyer>
                      </Formulaire>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm text-terre">
          {decrirePenalite(v.regle)}.
          {v.regle.type !== "aucune" && ` Caisse des pénalités : ${formaterFCFA(v.soldePenalites)}, tenue à part de la cagnotte.`}
        </p>
      </section>
    </div>
  );
}

import Link from "next/link";
import { actionDemarrer, actionInviter, actionRevoquer } from "@/actions/tontines";
import { formaterInstant } from "@/domaine/dates";
import { invitationEnCours } from "@/serveur/services/tontines";
import type { VueTontine } from "@/serveur/services/etat";
import { exigerContexte, FUSEAU, origineSite } from "@/serveur/session";
import { Copier, Envoyer, Formulaire } from "./formulaire";
import { Pastille } from "./pastille";
import { Regles } from "./regles";

export async function Preparation({ vue: v }: { vue: VueTontine }) {
  const t = v.tontine;
  const reste = t.nombreMembres - v.membres.length;
  const invitation = v.peut("inviter") && reste > 0 ? await invitationEnCours(await exigerContexte(), t.id) : null;
  const lien = invitation ? `${await origineSite()}/invitation/${invitation.jeton}` : null;

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <section>
        <h2 className="text-2xl">
          {reste > 0 ? `Encore ${reste} place${reste > 1 ? "s" : ""} à prendre` : "Le cercle est complet"}
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2.5" aria-label="Places du cercle">
          {v.membres.map((m) => <li key={m.id} title={m.nom}><Pastille id={m.id} nom={m.nom} taille={48} /><span className="sr-only">{m.nom}</span></li>)}
          {Array.from({ length: reste }, (_, i) => (
            <li key={i} className="size-12 rounded-full border-2 border-dashed border-calebasse"><span className="sr-only">Place libre</span></li>
          ))}
        </ul>

        {v.peut("inviter") && reste > 0 && (
          <div className="panneau mt-6">
            <h3 className="text-xl">Lien d’invitation</h3>
            {lien && invitation ? (
              <>
                <p className="mt-2 text-terre">Partagez-le avec les personnes de confiance. Il expire le {formaterInstant(new Date(invitation.expireLe), FUSEAU)}.</p>
                <p className="mt-3 break-all rounded-xl bg-mil px-3.5 py-2.5 text-sm" data-testid="lien-invitation">{lien}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Copier texte={lien} />
                  <Formulaire action={actionRevoquer}>
                    <input type="hidden" name="tontineId" value={t.id} />
                    <Envoyer variante="discret">Désactiver</Envoyer>
                  </Formulaire>
                </div>
              </>
            ) : (
              <>
                <p className="mb-4 mt-2 text-terre">Le lien reste valable 14 jours et se ferme quand le cercle est complet.</p>
                <Formulaire action={actionInviter}>
                  <input type="hidden" name="tontineId" value={t.id} />
                  <Envoyer>Créer un lien d’invitation</Envoyer>
                </Formulaire>
              </>
            )}
          </div>
        )}

        {v.peut("demarrer") ? (
          <div className="mt-6">
            {reste === 0 && (
              <p className="mb-4">
                Au démarrage, les règles et les membres sont figés{t.ordre === "tirage" ? " et l’ordre est tiré au sort." : t.ordre === "tirage_par_tour" ? ". Le premier tirage aura lieu quand la première cagnotte sera complète." : "."}{" "}
                {t.ordre === "fixe" && <>Vérifiez d’abord l’ordre dans <Link className="font-bold text-bissap underline underline-offset-4" href={`/tontines/${t.id}/cercle`}>Cercle</Link>.</>}
              </p>
            )}
            <Formulaire action={actionDemarrer}>
              <input type="hidden" name="tontineId" value={t.id} />
              <Envoyer disabled={reste > 0}>{t.ordre === "tirage" ? "Tirer au sort et démarrer" : "Démarrer la tontine"}</Envoyer>
            </Formulaire>
            {reste > 0 && <p className="mt-2 text-sm text-terre">Disponible quand toutes les places sont prises. Vous pouvez aussi réduire le nombre de membres dans Cercle.</p>}
          </div>
        ) : (
          <p className="mt-6">Le gérant démarrera la tontine quand toutes les places seront prises.</p>
        )}
      </section>
      <section className="panneau self-start">
        <h2 className="text-2xl">Les règles</h2>
        {t.description && <p className="mt-2">{t.description}</p>}
        <div className="mt-3"><Regles tontine={t} /></div>
      </section>
    </div>
  );
}

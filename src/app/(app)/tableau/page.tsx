import type { Metadata } from "next";
import Link from "next/link";
import { Calebasse } from "@/composants/calebasse";
import { Statut } from "@/composants/elements";
import { Contenu, Entete } from "@/composants/entete";
import { Icone } from "@/composants/icones";
import { ListeRappels } from "@/composants/liste-rappels";
import { segmentsDe } from "@/composants/segments";
import { bouton } from "@/composants/styles";
import { delaiRelatif, formaterDate } from "@/domaine/dates";
import { ecrituresActives } from "@/domaine/journal";
import { formaterFCFA } from "@/domaine/montants";
import { chargerMesTontines, chargerRappels } from "@/serveur/pages";
import { aujourdhui } from "@/serveur/services/contexte";
import type { VueTontine } from "@/serveur/services/etat";
import { exigerContexte } from "@/serveur/session";

export const metadata: Metadata = { title: "Mes cercles" };

function bilan(vues: VueTontine[]) {
  let cotise = 0;
  let recu = 0;
  let prochain: { montant: number; echeance: string; nom: string } | null = null;
  for (const v of vues) {
    for (const e of ecrituresActives(v.journal)) {
      if (e.membreId !== v.moi.id) continue;
      if (e.type === "cotisation") cotise += e.montant;
      if (e.type === "versement") recu -= e.montant;
    }
    const mien = v.tours.find((t) => t.beneficiaireId === v.moi.id && !t.versement);
    if (mien && (!prochain || mien.echeance < prochain.echeance)) {
      prochain = { montant: v.cagnotte, echeance: mien.echeance, nom: v.tontine.nom };
    }
  }
  return { cotise, recu, prochain };
}

export default async function Tableau() {
  const c = await exigerContexte();
  const [vues, rappels] = await Promise.all([chargerMesTontines(), chargerRappels()]);
  const jour = aujourdhui(c);
  const { cotise, recu, prochain } = bilan(vues);
  const aFaire = rappels.filter((r) => r.ton !== "info").slice(0, 3);
  const ordre = { active: 0, constitution: 1, terminee: 2 };
  const triees = [...vues].sort((a, b) => ordre[a.tontine.statut] - ordre[b.tontine.statut]);

  return (
    <>
      <Entete titre={`Bonjour ${c.utilisateur.nom.split(" ")[0]}`}>
        {vues.length > 0 && (
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-lait/90">
            Vous avez cotisé <strong className="text-mangue">{formaterFCFA(cotise)}</strong> et reçu{" "}
            <strong className="text-mangue">{formaterFCFA(recu)}</strong>.
            {prochain && (
              <> Votre prochaine cagnotte : <strong className="text-mangue">{formaterFCFA(prochain.montant)}</strong>, {prochain.echeance < jour ? "attendue depuis le" : "vers le"} {formaterDate(prochain.echeance)}, avec « {prochain.nom} ».</>
            )}
          </p>
        )}
      </Entete>
      <Contenu>
        {aFaire.length > 0 && (
          <section className="mb-9">
            <h2 className="mb-3 text-2xl">À faire</h2>
            <ListeRappels rappels={aFaire} />
          </section>
        )}
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-2xl">Mes cercles</h2>
            <Link href="/tontines/nouvelle" className={bouton.principal}><Icone nom="plus" />Créer</Link>
          </div>
          {triees.length === 0 ? (
            <div className="panneau">
              <p className="text-lg font-bold">Vous n’êtes encore dans aucun cercle.</p>
              <p className="mt-1 text-terre">Créez votre tontine, ou ouvrez le lien d’invitation que vous a envoyé un gérant.</p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {triees.map((v) => {
                const t = v.tontine;
                const statut = v.courant?.lignes.find((l) => l.membreId === v.moi.id)?.statut;
                const reste = t.nombreMembres - v.membres.length;
                return (
                  <li key={t.id}>
                    <Link href={`/tontines/${t.id}`} className="flex h-full items-center gap-4 rounded-3xl bg-lait p-4 hover:bg-mangue-pale">
                      <Calebasse
                        mini className="w-24 shrink-0" segments={segmentsDe(v)}
                        collecte={v.courant?.collecte ?? (t.statut === "terminee" ? v.cagnotte : 0)} cagnotte={v.cagnotte}
                        description={v.courant ? `${v.courant.payes} parts sur ${v.membres.length}` : ""}
                      />
                      <div className="min-w-0">
                        <h3 className="text-lg">{t.nom}</h3>
                        {t.statut === "constitution" && <p className="mt-1 text-sm text-terre">{reste > 0 ? `En préparation, ${reste} place${reste > 1 ? "s" : ""} libre${reste > 1 ? "s" : ""}` : "Complet, prêt à démarrer"}</p>}
                        {t.statut === "terminee" && <p className="mt-1 text-sm text-terre">Terminée, chacun a reçu sa cagnotte.</p>}
                        {v.courant && (
                          <>
                            <p className="mb-2 mt-1 text-sm text-terre">
                              Tour {v.courant.numero} sur {v.tours.length}{v.courant.beneficiaire && `, pour ${v.courant.beneficiaireId === v.moi.id ? "vous" : v.courant.beneficiaire.nom}`}, échéance {delaiRelatif(jour, v.courant.echeance)}
                            </p>
                            {statut && <Statut statut={statut} />}
                          </>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </Contenu>
    </>
  );
}

import { formaterDate, LIBELLE_FREQUENCE } from "@/domaine/dates";
import { calculerCagnotte, formaterFCFA } from "@/domaine/montants";
import { decrirePenalite } from "@/domaine/penalites";
import type { Tontine } from "@/serveur/services/etat";

export function Regles({ tontine: t }: { tontine: Tontine }) {
  const lignes = [
    ["Cotisation", `${formaterFCFA(t.montant)}, ${LIBELLE_FREQUENCE[t.frequence].toLowerCase()}`],
    ["Cagnotte", `${formaterFCFA(calculerCagnotte(t.montant, t.nombreMembres))} par tour`],
    ["Cercle", `${t.nombreMembres} membres, ${t.nombreMembres} tours`],
    ["Ordre", t.ordre === "tirage" ? "Tiré au sort au démarrage" : "Fixé par le gérant"],
    ["Premier tour", formaterDate(t.premiereEcheance)],
    ["Retard", decrirePenalite({ type: t.penaliteType, valeur: t.penaliteValeur, grace: t.penaliteGrace })],
  ];
  return (
    <dl className="divide-y divide-trait">
      {lignes.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-6 py-2.5">
          <dt className="text-terre">{k}</dt>
          <dd className="text-right font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

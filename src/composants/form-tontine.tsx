"use client";
import { useState, type ComponentProps } from "react";
import type { Resultat } from "@/actions/resultat";
import { FREQUENCES, LIBELLE_FREQUENCE, type DateCivile, type Frequence } from "@/domaine/dates";
import { calculerCagnotte, formaterFCFA, lireMontant } from "@/domaine/montants";
import type { TypePenalite } from "@/domaine/penalites";
import { Champ, Saisie } from "./elements";
import { Envoyer, Formulaire } from "./formulaire";

export type ValeursTontine = {
  id?: string; nom: string; description: string; montant: number; frequence: Frequence; nombreMembres: number;
  ordre: "fixe" | "tirage" | "tirage_par_tour"; premiereEcheance: DateCivile; penaliteType: TypePenalite; penaliteValeur: number; penaliteGrace: number;
};

const PENALITES: Record<TypePenalite, string> = {
  aucune: "Aucune",
  fixe: "Montant fixe par retard",
  pourcentage: "Pourcentage de la cotisation",
  par_jour: "Montant par jour de retard",
};

function Choix({ titre, texte, ...props }: { titre: string; texte: string } & ComponentProps<"input">) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-2xl border-2 border-trait p-4 has-checked:border-bissap has-checked:bg-mil">
      <input type="radio" {...props} className="mt-1 size-4 accent-bissap" />
      <span>
        <span className="block font-bold">{titre}</span>
        <span className="text-sm text-terre">{texte}</span>
      </span>
    </label>
  );
}

export function FormulaireTontine({
  action, valeurs: v, minimum, texteEnvoi,
}: {
  action: (f: FormData) => Promise<Resultat>;
  valeurs: ValeursTontine;
  minimum: DateCivile;
  texteEnvoi: string;
}) {
  const [montant, setMontant] = useState(String(v.montant));
  const [membres, setMembres] = useState(String(v.nombreMembres));
  const [penalite, setPenalite] = useState<TypePenalite>(v.penaliteType);
  const m = lireMontant(montant);
  const n = Number(membres);
  const cagnotte = m !== null && m <= 10_000_000 && Number.isInteger(n) && n >= 2 && n <= 50 ? calculerCagnotte(m, n) : null;

  return (
    <Formulaire action={action} className="space-y-8">
      {v.id && <input type="hidden" name="tontineId" value={v.id} />}
      <div className="space-y-4">
        <Champ libelle="Nom de la tontine">
          <Saisie name="nom" required minLength={3} maxLength={60} defaultValue={v.nom} placeholder="Les commerçantes du marché" />
        </Champ>
        <Champ libelle="Description (facultatif)">
          <textarea name="description" maxLength={240} rows={2} defaultValue={v.description} className="saisie" />
        </Champ>
      </div>

      <div className="space-y-4">
        <h2 className="text-2xl">La cotisation</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ libelle="Montant par tour (F CFA)" aide="Nombre entier, sans décimale.">
            <Saisie name="montant" inputMode="numeric" required value={montant} onChange={(e) => setMontant(e.target.value)} />
          </Champ>
          <Champ libelle="Nombre de membres" aide="De 2 à 50, vous compris.">
            <Saisie name="nombreMembres" type="number" min={2} max={50} step={1} required value={membres} onChange={(e) => setMembres(e.target.value)} />
          </Champ>
          <Champ libelle="Fréquence">
            <select name="frequence" defaultValue={v.frequence} className="saisie">
              {FREQUENCES.map((f) => <option key={f} value={f}>{LIBELLE_FREQUENCE[f]}</option>)}
            </select>
          </Champ>
          <Champ libelle="Première échéance">
            <Saisie name="premiereEcheance" type="date" min={minimum} required defaultValue={v.premiereEcheance} />
          </Champ>
        </div>
        <p className="rounded-2xl bg-mangue-pale px-4 py-3" aria-live="polite">
          {cagnotte === null ? (
            "La cagnotte s’affichera ici."
          ) : (
            <>À chaque tour, un membre reçoit <strong>{formaterFCFA(cagnotte)}</strong>. Il y aura {n} tours.</>
          )}
        </p>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-3 font-enseigne text-2xl">L’ordre des tours</legend>
        <Choix name="ordre" value="tirage" defaultChecked={v.ordre === "tirage"} titre="Tiré au sort au démarrage" texte="Une seule fois, pour tous les tours. Chacun connaît sa date dès le début." />
        <Choix name="ordre" value="tirage_par_tour" defaultChecked={v.ordre === "tirage_par_tour"} titre="Tiré au sort à chaque tour" texte="Quand la cagnotte est complète, parmi ceux qui n’ont pas encore reçu. Personne ne connaît sa date à l’avance." />
        <Choix name="ordre" value="fixe" defaultChecked={v.ordre === "fixe"} titre="Fixe" texte="Vous rangez les membres dans l’ordre convenu avant de démarrer." />
      </fieldset>

      <div className="space-y-4">
        <h2 className="text-2xl">Les retards</h2>
        <Champ libelle="Pénalité">
          <select name="penaliteType" value={penalite} onChange={(e) => setPenalite(e.target.value as TypePenalite)} className="saisie">
            {Object.entries(PENALITES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </Champ>
        {penalite !== "aucune" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ libelle={penalite === "pourcentage" ? "Pourcentage" : "Montant (F CFA)"} aide={penalite === "par_jour" ? "Le total ne dépasse jamais une cotisation." : undefined}>
              <Saisie name="penaliteValeur" inputMode="numeric" required defaultValue={v.penaliteValeur || ""} />
            </Champ>
            <Champ libelle="Jours de grâce" aide="Délai après l’échéance, sans pénalité.">
              <Saisie name="penaliteGrace" type="number" min={0} max={30} step={1} required defaultValue={v.penaliteGrace} />
            </Champ>
          </div>
        )}
      </div>
      <Envoyer className="w-full sm:w-auto">{texteEnvoi}</Envoyer>
    </Formulaire>
  );
}

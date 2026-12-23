import { actionPayer, actionTirer, actionVerser } from "@/actions/caisse";
import { LIBELLE_MODE, MODES } from "@/domaine/journal";
import { formaterFCFA } from "@/domaine/montants";
import { Envoyer, Fenetre, Formulaire } from "./formulaire";
import { Pastille } from "./pastille";
import type { VarianteBouton } from "./styles";

function ChoixMode() {
  return (
    <fieldset className="mt-5">
      <legend className="mb-2 font-bold">Moyen de paiement simulé</legend>
      <div className="grid gap-2">
        {MODES.map((m, i) => (
          <label key={m} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-trait px-4 has-checked:border-bissap has-checked:bg-mil">
            <input type="radio" name="mode" value={m} defaultChecked={i === 0} className="size-4 accent-bissap" />
            {LIBELLE_MODE[m]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const Rappel = () => (
  <p className="my-4 text-sm text-terre">Simulation : aucun compte ne sera débité ni crédité. L’opération sera inscrite au journal.</p>
);

export function FenetrePayer({
  tontineId, tourId, numero, membre, soiMeme, montant, penalite, texte, variante = "principal", className,
}: {
  tontineId: string; tourId: string; numero: number; membre: { id: string; nom: string }; soiMeme: boolean;
  montant: number; penalite: number; texte: string; variante?: VarianteBouton; className?: string;
}) {
  const total = montant + penalite;
  return (
    <Fenetre
      titre={soiMeme ? `Ma part du tour ${numero}` : `Part de ${membre.nom}`}
      declencheur={texte} variante={variante} className={className}
      libelle={soiMeme ? undefined : `${texte} la part de ${membre.nom}`}
    >
      <dl className="space-y-1.5">
        <div className="flex justify-between"><dt>Cotisation du tour {numero}</dt><dd>{formaterFCFA(montant)}</dd></div>
        {penalite > 0 && (
          <div className="flex justify-between text-piment"><dt>Pénalité de retard</dt><dd>{formaterFCFA(penalite)}</dd></div>
        )}
        <div className="flex justify-between border-t-2 border-trait pt-2 text-lg font-bold"><dt>Total</dt><dd>{formaterFCFA(total)}</dd></div>
      </dl>
      <Formulaire action={actionPayer}>
        <input type="hidden" name="tontineId" value={tontineId} />
        <input type="hidden" name="tourId" value={tourId} />
        <input type="hidden" name="membreId" value={membre.id} />
        <input type="hidden" name="totalAttendu" value={total} />
        <ChoixMode />
        <Rappel />
        <Envoyer className="w-full">{soiMeme ? "Simuler le paiement" : "Enregistrer le paiement simulé"}</Envoyer>
      </Formulaire>
    </Fenetre>
  );
}

export function FenetreTirer({
  tontineId, tourId, numero, candidats,
}: {
  tontineId: string; tourId: string; numero: number; candidats: { id: string; nom: string }[];
}) {
  return (
    <Fenetre titre={`Tirage du tour ${numero}`} declencheur="Tirer au sort le bénéficiaire" variante="mangue">
      <p>
        {candidats.length > 1
          ? `Le sort va choisir parmi ces ${candidats.length} membres, qui n’ont pas encore reçu :`
          : "Il ne reste qu’un membre à servir :"}
      </p>
      <ul className="my-4 flex flex-wrap gap-x-4 gap-y-2.5">
        {candidats.map((m) => (
          <li key={m.id} className="flex items-center gap-2 font-semibold"><Pastille id={m.id} nom={m.nom} taille={36} />{m.nom}</li>
        ))}
      </ul>
      <p className="mb-4 text-sm text-terre">Il n’y a qu’un tirage par tour. Le résultat est inscrit au journal et ne peut pas être refait.</p>
      <Formulaire action={actionTirer}>
        <input type="hidden" name="tontineId" value={tontineId} />
        <input type="hidden" name="tourId" value={tourId} />
        <Envoyer className="w-full" enCoursTexte="Le sort décide…">Lancer le tirage</Envoyer>
      </Formulaire>
    </Fenetre>
  );
}

export function FenetreVerser({
  tontineId, tourId, numero, beneficiaire, montant,
}: {
  tontineId: string; tourId: string; numero: number; beneficiaire: string; montant: number;
}) {
  return (
    <Fenetre titre={`Verser la cagnotte du tour ${numero}`} declencheur={`Verser à ${beneficiaire}`} variante="mangue">
      <p className="text-lg"><strong>{formaterFCFA(montant)}</strong> pour <strong>{beneficiaire}</strong>.</p>
      <Formulaire action={actionVerser}>
        <input type="hidden" name="tontineId" value={tontineId} />
        <input type="hidden" name="tourId" value={tourId} />
        <ChoixMode />
        <Rappel />
        <Envoyer className="w-full">Verser la cagnotte simulée</Envoyer>
      </Formulaire>
    </Fenetre>
  );
}

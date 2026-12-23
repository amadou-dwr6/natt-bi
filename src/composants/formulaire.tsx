"use client";

import {
  createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode,
} from "react";
import type { Resultat } from "@/actions/resultat";
import { bouton, type VarianteBouton } from "./styles";

const EVENEMENT = "calebasse:avis";
const Etat = createContext({ enCours: false, pret: true });
const Fermeture = createContext<() => void>(() => {});
const sansAbonnement = () => () => {};

/** Formulaire relié à une action serveur. Garde la saisie en cas d'erreur, ferme la fenêtre en cas de succès. */
export function Formulaire({
  action, children, className,
}: {
  action: (f: FormData) => Promise<Resultat | void>;
  children: ReactNode;
  className?: string;
}) {
  const [enCours, lancer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const fermer = useContext(Fermeture);
  // L'envoi reste désactivé jusqu'à l'hydratation : le navigateur seul ne saurait pas appeler l'action.
  const pret = useSyncExternalStore(sansAbonnement, () => true, () => false);

  return (
    <form
      method="post"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        setErreur(null);
        lancer(async () => {
          const r = await action(donnees);
          if (!r) return;
          if (r.ok) {
            window.dispatchEvent(new CustomEvent(EVENEMENT, { detail: r.message }));
            fermer();
          } else setErreur(r.message);
        });
      }}
    >
      <Etat.Provider value={{ enCours, pret }}>{children}</Etat.Provider>
      {erreur && (
        <p role="alert" className="mt-3 rounded-xl bg-piment-pale px-3.5 py-2.5 text-sm font-semibold text-piment">
          {erreur}
        </p>
      )}
    </form>
  );
}

export function Envoyer({
  children, variante = "principal", className = "", enCoursTexte = "Un instant…", ...reste
}: {
  children: ReactNode;
  variante?: VarianteBouton;
  className?: string;
  enCoursTexte?: ReactNode;
  name?: string;
  value?: string;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const { enCours, pret } = useContext(Etat);
  return (
    <button type="submit" {...reste} disabled={enCours || !pret || reste.disabled} className={`${bouton[variante]} ${className}`}>
      {enCours ? enCoursTexte : children}
    </button>
  );
}

/** Fenêtre de confirmation : <dialog> natif, donc focus piégé et touche Échap gérés par le navigateur. */
export function Fenetre({
  titre, declencheur, variante = "principal", className = "", children, libelle,
}: {
  titre: string;
  declencheur: ReactNode;
  variante?: VarianteBouton;
  className?: string;
  children: ReactNode;
  libelle?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const fermer = () => ref.current?.close();
  return (
    <>
      <button type="button" aria-label={libelle} className={`${bouton[variante]} ${className}`} onClick={() => ref.current?.showModal()}>
        {declencheur}
      </button>
      <dialog
        ref={ref}
        aria-label={titre}
        onClick={(e) => e.target === e.currentTarget && fermer()}
        className="m-auto mb-0 w-full max-w-lg overflow-hidden rounded-t-3xl bg-lait font-normal text-encre backdrop:bg-encre/70 open:animate-monter sm:mb-auto sm:rounded-3xl"
      >
        <div className="lisere" />
        <div className="max-h-[80dvh] overflow-y-auto p-5 pb-8 text-left text-base sm:p-7">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="text-2xl">{titre}</h2>
            <button type="button" onClick={fermer} className="-mr-2 -mt-1 min-h-11 px-2 text-sm font-semibold text-terre hover:text-encre">
              Fermer
            </button>
          </div>
          <Fermeture.Provider value={fermer}>{children}</Fermeture.Provider>
        </div>
      </dialog>
    </>
  );
}

/** Message bref après une action réussie. Vit dans la mise en page, donc survit au rafraîchissement. */
export function Avis() {
  const [message, setMessage] = useState<{ texte: string; n: number } | null>(null);
  useEffect(() => {
    const ecouter = (e: Event) => setMessage((m) => ({ texte: String((e as CustomEvent).detail), n: (m?.n ?? 0) + 1 }));
    window.addEventListener(EVENEMENT, ecouter);
    return () => window.removeEventListener(EVENEMENT, ecouter);
  }, []);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 5_000);
    return () => clearTimeout(t);
  }, [message]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8">
      {message && (
        <p key={message.n} className="animate-monter rounded-2xl bg-encre px-5 py-3.5 font-semibold text-lait shadow-lg">
          {message.texte}
        </p>
      )}
    </div>
  );
}

export function Copier({ texte }: { texte: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <button
      type="button"
      className={bouton.principal}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texte);
          setCopie(true);
          setTimeout(() => setCopie(false), 2_500);
        } catch {
          window.prompt("Copiez le lien :", texte);
        }
      }}
    >
      {copie ? "Lien copié" : "Copier le lien"}
    </button>
  );
}

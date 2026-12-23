"use client";
import { bouton } from "@/composants/styles";

export default function Erreur({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 className="text-4xl">La page n’a pas pu s’afficher</h1>
      <p className="mt-4">Aucune opération n’a été enregistrée par cette erreur. Réessayez dans un instant.</p>
      <button type="button" onClick={reset} className={`${bouton.principal} mt-7`}>Réessayer</button>
    </main>
  );
}

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { StatutCotisation } from "@/domaine/journal";
import { Icone, type NomIcone } from "./icones";

export function Champ({ libelle, aide, children }: { libelle: string; aide?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-bold">{libelle}</span>
      {children}
      {aide && <span className="mt-1.5 block text-sm text-terre">{aide}</span>}
    </label>
  );
}

export function Saisie(props: ComponentProps<"input">) {
  return <input {...props} className={`saisie ${props.className ?? ""}`} />;
}

const STATUTS: Record<StatutCotisation, { texte: string; icone: NomIcone; style: string }> = {
  paye: { texte: "Payé", icone: "coche", style: "bg-feuille-pale text-feuille" },
  en_attente: { texte: "En attente", icone: "attente", style: "bg-mangue-pale text-gravure" },
  en_retard: { texte: "En retard", icone: "retard", style: "bg-piment-pale text-piment" },
  a_venir: { texte: "À venir", icone: "avenir", style: "bg-mil text-terre" },
};

export function Statut({ statut }: { statut: StatutCotisation }) {
  const s = STATUTS[statut];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${s.style}`}>
      <Icone nom={s.icone} className="size-3.5" />
      {s.texte}
    </span>
  );
}

export function BandeSimulation() {
  return (
    <p className="sticky top-0 z-40 bg-encre px-4 py-1.5 text-center text-xs font-semibold text-mangue-pale">
      Simulation : aucun argent réel ne circule dans cette application.
    </p>
  );
}

export function Marque({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 font-enseigne text-xl">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <circle cx="16" cy="16" r="15.5" fill="#4a2015" />
        <circle cx="16" cy="16" r="14.5" fill="#e9bd7f" />
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M13.4 2h5.2L16 6.6z" fill="#4a2015" transform={`rotate(${i * 30} 16 16)`} />
        ))}
        <circle cx="16" cy="16" r="8.8" fill="#36100f" />
        <path d="M7.4 17.5q4.3-2 8.6 0t8.6 0A8.8 8.8 0 0 1 7.4 17.5Z" fill="#f5ab1e" />
      </svg>
      Calebasse
    </Link>
  );
}

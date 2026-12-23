"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomIcone } from "./icones";

const ENTREES: { href: string; texte: string; icone: NomIcone; actif: (p: string) => boolean }[] = [
  { href: "/tableau", texte: "Cercles", icone: "cercles", actif: (p) => p === "/tableau" || p.startsWith("/tontines") },
  { href: "/calendrier", texte: "Calendrier", icone: "calendrier", actif: (p) => p === "/calendrier" },
  { href: "/rappels", texte: "Rappels", icone: "rappels", actif: (p) => p === "/rappels" },
  { href: "/compte", texte: "Compte", icone: "compte", actif: (p) => p === "/compte" },
];

export function Navigation({ nonLus }: { nonLus: number }) {
  const chemin = usePathname();
  return (
    <nav
      aria-label="Navigation principale"
      className="sur-fonce fixed inset-x-0 bottom-0 z-40 bg-encre pb-[env(safe-area-inset-bottom)] text-lait md:static md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-lg md:gap-1">
        {ENTREES.map((e) => {
          const actif = e.actif(chemin);
          return (
            <li key={e.href} className="flex-1 md:flex-none">
              <Link
                href={e.href}
                aria-current={actif ? "page" : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold md:min-h-11 md:flex-row md:gap-2 md:rounded-full md:px-4 md:text-sm ${
                  actif ? "text-mangue md:bg-encre/50" : "text-lait/80 hover:text-lait"
                }`}
              >
                <Icone nom={e.icone} className="size-6 md:size-5" />
                {e.texte}
                {e.href === "/rappels" && nonLus > 0 && (
                  <span className="absolute left-1/2 top-1.5 ml-1 min-w-5 rounded-full bg-mangue px-1 text-center text-xs font-bold text-encre md:static md:ml-0">
                    {nonLus}
                    <span className="sr-only"> à lire</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Onglets({ id, demarree }: { id: string; demarree: boolean }) {
  const chemin = usePathname();
  const base = `/tontines/${id}`;
  const onglets = demarree
    ? [["", "Cagnotte"], ["/tours", "Tours"], ["/journal", "Journal"], ["/cercle", "Cercle"]]
    : [["", "Préparation"], ["/cercle", "Cercle"]];
  return (
    <nav aria-label="Rubriques de la tontine">
      <ul className="flex gap-0.5 min-[380px]:gap-1">
        {onglets.map(([suffixe, texte]) => {
          const actif = chemin === base + suffixe;
          return (
            <li key={texte}>
              <Link
                href={base + suffixe}
                aria-current={actif ? "page" : undefined}
                className={`flex min-h-12 items-center rounded-t-2xl px-2.5 text-[0.95rem] min-[380px]:px-3.5 font-bold sm:px-5 ${
                  actif ? "bg-mil text-encre" : "text-lait/85 hover:text-mangue"
                }`}
              >
                {texte}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

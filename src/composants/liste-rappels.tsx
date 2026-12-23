import Link from "next/link";
import type { RappelVue } from "@/serveur/services/rappels";
import { Icone } from "./icones";

const TONS = {
  urgent: { icone: "retard", style: "bg-piment text-lait" },
  action: { icone: "attente", style: "bg-mangue text-encre" },
  info: { icone: "cercles", style: "bg-feuille text-lait" },
} as const;

export function ListeRappels({ rappels }: { rappels: RappelVue[] }) {
  return (
    <ul className="grid gap-2.5">
      {rappels.map((r) => (
        <li key={r.cle}>
          <Link href={r.lien} className={`flex items-center gap-3.5 rounded-2xl p-3.5 hover:bg-mangue-pale ${r.lu ? "" : "bg-lait"}`}>
            <span className={`grid size-10 shrink-0 place-items-center rounded-full ${TONS[r.ton].style}`}><Icone nom={TONS[r.ton].icone} /></span>
            <span className="min-w-0 flex-1">
              <strong className="block">{r.titre}{!r.lu && <span className="sr-only"> (non lu)</span>}</strong>
              <span className="block text-sm text-terre">{r.texte}</span>
            </span>
            <Icone nom="suite" className="size-5 text-terre" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

import type { VueTontine } from "@/serveur/services/etat";
import type { Segment } from "./calebasse";

export function segmentsDe(v: VueTontine): Segment[] {
  if (v.tours.length === 0) {
    return Array.from({ length: v.tontine.nombreMembres }, (_, i) => ({ numero: i + 1, etat: "a_venir" as const }));
  }
  return v.tours.map((t) => ({
    numero: t.numero,
    etat: t.versement ? "verse" : t.id === v.courant?.id ? "courant" : "a_venir",
    moi: t.beneficiaireId === v.moi.id,
  }));
}

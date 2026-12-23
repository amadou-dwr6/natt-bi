import type { Ecriture } from "../domaine/journal";
import type { EtatTontine } from "./services/etat";

/** Libellé d'une écriture, partagé par l'écran et le PDF. */
export function titreEcriture(etat: EtatTontine): (e: Ecriture) => string {
  const noms = new Map(etat.membres.map((m) => [m.id, m.nom]));
  const tours = new Map(etat.tours.map((t) => [t.id, t.numero]));
  const rangs = new Map(etat.journal.map((e) => [e.id, e.rang]));
  return (e) => {
    const nom = noms.get(e.membreId ?? "") ?? "membre inconnu";
    const tour = `tour\u00a0${tours.get(e.tourId ?? "") ?? "?"}`;
    switch (e.type) {
      case "cotisation": return `Cotisation de ${nom}, ${tour}`;
      case "penalite": return `Pénalité de ${nom}, ${tour}`;
      case "versement": return `Cagnotte versée à ${nom}, ${tour}`;
      case "annulation": return `Annulation du n° ${rangs.get(e.annuleId ?? "") ?? "?"}`;
      case "evenement": return e.tourId ? `Tirage au sort, ${tour}` : e.membreId ? "Changement de rôle" : "Démarrage de la tontine";
    }
  };
}

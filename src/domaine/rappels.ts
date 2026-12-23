import { delaiRelatif, formaterDate, joursEntre, type DateCivile } from "./dates";
import { formaterFCFA } from "./montants";
import { peut, type Role } from "./permissions";
import type { StatutCotisation } from "./journal";

export type Rappel = {
  /** Stable : sert à retenir que le rappel a été lu. */
  cle: string;
  ton: "urgent" | "action" | "info";
  titre: string;
  texte: string;
  lien: string;
};

/** Photographie minimale d'une tontine, du point de vue d'un membre. */
export type SituationTontine = {
  id: string;
  nom: string;
  statut: "constitution" | "active" | "terminee";
  montant: number;
  cagnotte: number;
  placesLibres: number;
  role: Role;
  moiId: string;
  courant: number | null;
  tours: {
    id: string;
    numero: number;
    echeance: DateCivile;
    /** Null avant le tirage du tour. */
    beneficiaireId: string | null;
    beneficiaire: string | null;
    complet: boolean;
    /** Écriture de versement en vigueur, et son jour. */
    versement: { id: string; jour: DateCivile } | null;
    monStatut: StatutCotisation;
    maPenalite: number;
    retardataires: number;
    /** Dernière relance reçue pour ce tour. */
    relance: string | null;
  }[];
};

export const JOURS_AVANT_ECHEANCE = 5;
const PRIORITE = { urgent: 0, action: 1, info: 2 } as const;

export function calculerRappels(situations: readonly SituationTontine[], jour: DateCivile): Rappel[] {
  const r: Rappel[] = [];
  for (const s of situations) {
    const lien = (n: number) => `/tontines/${s.id}?tour=${n}`;
    const gere = peut(s.role, "verser_cagnotte");
    if (s.statut === "constitution" && s.placesLibres === 0 && peut(s.role, "demarrer")) {
      r.push({
        cle: `pret:${s.id}`, ton: "action", titre: "Le cercle est complet",
        texte: `Vous pouvez démarrer « ${s.nom} ».`, lien: `/tontines/${s.id}`,
      });
    }
    for (const t of s.tours) {
      const tour = `Tour ${t.numero} de « ${s.nom} »`;
      if (t.monStatut === "en_retard") {
        const penalite = t.maPenalite > 0 ? `, pénalité de ${formaterFCFA(t.maPenalite)} comprise` : "";
        r.push({
          cle: `retard:${t.id}`, ton: "urgent", titre: "Votre part est en retard",
          texte: `${tour} : ${formaterFCFA(s.montant + t.maPenalite)} à payer${penalite}. L’échéance était le ${formaterDate(t.echeance)}.`,
          lien: lien(t.numero),
        });
      } else if (t.monStatut === "en_attente" && joursEntre(jour, t.echeance) <= JOURS_AVANT_ECHEANCE) {
        r.push({
          cle: `echeance:${t.id}`, ton: "action", titre: `Votre part est attendue ${delaiRelatif(jour, t.echeance)}`,
          texte: `${tour} : ${formaterFCFA(s.montant)}.`, lien: lien(t.numero),
        });
      }
      if (t.relance && t.monStatut !== "paye") {
        r.push({
          cle: `relance:${t.relance}`, ton: "urgent", titre: "On vous attend",
          texte: `${tour} : le responsable de la caisse vous rappelle votre part.`, lien: lien(t.numero),
        });
      }
      if (t.numero === s.courant && t.beneficiaireId === s.moiId) {
        r.push({
          cle: `beneficiaire:${t.id}`, ton: "info", titre: "C’est votre tour",
          texte: `${tour} : la cagnotte de ${formaterFCFA(s.cagnotte)} vous revient dès que toutes les parts sont réunies.`,
          lien: lien(t.numero),
        });
      }
      if (t.versement && t.beneficiaireId === s.moiId && joursEntre(t.versement.jour, jour) <= 14) {
        r.push({
          cle: `recu:${t.versement.id}`, ton: "info", titre: "Cagnotte reçue (simulation)",
          texte: `${tour} : ${formaterFCFA(s.cagnotte)}.`, lien: lien(t.numero),
        });
      }
      if (gere && t.numero === s.courant && t.complet) {
        r.push(t.beneficiaireId === null ? {
          cle: `atirer:${t.id}`, ton: "action", titre: "Place au tirage au sort",
          texte: `${tour} : toutes les parts sont là. Tirez au sort qui reçoit la cagnotte.`, lien: lien(t.numero),
        } : {
          cle: `averser:${t.id}`, ton: "action", titre: "Cagnotte prête à verser",
          texte: `${tour} : toutes les parts sont là pour ${t.beneficiaireId === s.moiId ? "vous" : t.beneficiaire}.`,
          lien: lien(t.numero),
        });
      }
      if (gere && t.retardataires > 0) {
        r.push({
          cle: `retardataires:${t.id}:${t.retardataires}`, ton: "action",
          titre: t.retardataires > 1 ? `${t.retardataires} membres en retard` : "Un membre en retard",
          texte: `${tour}. Vous pouvez envoyer un rappel depuis la liste des parts.`, lien: lien(t.numero),
        });
      }
    }
  }
  return r.sort((a, b) => PRIORITE[a.ton] - PRIORITE[b.ton]);
}

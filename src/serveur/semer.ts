import { eq } from "drizzle-orm";
import { ajouterJours, ajouterMois, dateDuJour, type DateCivile } from "../domaine/dates";
import type { Base } from "./base";
import { COMPTES_DEMO, MOT_DE_PASSE_DEMO } from "./demo";
import { utilisateurs } from "./schema";
import type { Contexte } from "./services/contexte";
import { inscrire } from "./services/comptes";
import { lireEtat } from "./services/etat";
import { annulerEcriture, payerCotisation, relancer, verserCagnotte } from "./services/caisse";
import { changerRole, creerInvitation, creerTontine, demarrerTontine, rejoindre } from "./services/tontines";

const FIGURANTS = [
  ["Fatou Diop", "fatou"], ["Ibrahim Koné", "ibrahim"], ["Aminata Bamba", "aminata"], ["Kofi Mensah", "kofi"], ["Rose Ekambi", "rose"],
] as const;
type Mode = "especes" | "mobile" | "virement";

/**
 * Remplit la base en passant par les vrais services, avec une horloge reculée : la démo
 * respecte donc toutes les règles, y compris la chaîne d'empreintes du journal.
 */
export async function semer(base: Base, maintenant: Date, fuseau: string): Promise<void> {
  const [deja] = await base.select().from(utilisateurs).where(eq(utilisateurs.email, COMPTES_DEMO[0].email));
  if (deja) throw new Error("Les données de démonstration existent déjà.");
  const jour = dateDuJour(maintenant, fuseau);

  const comptes = [...COMPTES_DEMO, ...FIGURANTS.map(([nom, cle]) => ({ nom, email: `${cle}@demo.calebasse` }))];
  const ids: Record<string, string> = {};
  for (const { nom, email } of comptes) {
    const u = await inscrire(base, { nom, email, motDePasse: MOT_DE_PASSE_DEMO }, new Date(`${ajouterJours(jour, -150)}T09:00:00Z`));
    ids[email.split("@")[0]!] = u.id;
  }

  /** Contexte à une date passée. Les minutes avancent à chaque appel, jamais au-delà de maintenant. */
  let tic = 0;
  const a = (qui: string, quand: DateCivile): Contexte => {
    const voulu = new Date(`${quand}T08:30:00Z`).getTime() + ++tic * 7 * 60_000;
    return { base, utilisateurId: ids[qui]!, maintenant: new Date(Math.min(voulu, maintenant.getTime())), fuseau };
  };

  async function monter(donnees: Record<string, string>, cree: DateCivile, membres: string[], tresorier?: string) {
    tic = 0;
    const gerant = membres[0]!;
    const id = await creerTontine(a(gerant, cree), donnees);
    const jeton = await creerInvitation(a(gerant, cree), id);
    for (const m of membres.slice(1)) await rejoindre(a(m, ajouterJours(cree, 1)), jeton);
    const vue = await lireEtat(base, id, jour);
    const membreDe = Object.fromEntries(membres.map((m) => [m, vue.membres.find((x) => x.utilisateurId === ids[m])!.id]));
    if (tresorier) await changerRole(a(gerant, ajouterJours(cree, 1)), id, membreDe[tresorier]!, "tresorier");

    const payer = async (qui: string, pour: string, numero: number, quand: DateCivile, mode: Mode = "mobile") => {
      const etat = await lireEtat(base, id, quand);
      const tour = etat.tours[numero - 1]!;
      const ligne = tour.lignes.find((l) => l.membreId === membreDe[pour])!;
      await payerCotisation(a(qui, quand), {
        tontineId: id, tourId: tour.id, membreId: membreDe[pour]!, mode, totalAttendu: etat.tontine.montant + ligne.penaliteDue,
      });
    };
    const verser = async (qui: string, numero: number, quand: DateCivile) => {
      const etat = await lireEtat(base, id, quand);
      await verserCagnotte(a(qui, quand), { tontineId: id, tourId: etat.tours[numero - 1]!.id, mode: "mobile" });
    };
    const demarrer = () => { tic = 0; return demarrerTontine(a(gerant, ajouterJours(cree, 2)), id); };
    return { id, membreDe, payer, verser, demarrer, nouveauJour: () => { tic = 0; } };
  }

  // 1. Terminée : petit cercle hebdomadaire.
  {
    const p = ajouterJours(jour, -110);
    const membres = ["mariam", "awa", "kofi"];
    const k = await monter(
      { nom: "Rentrée des enfants", description: "Fournitures et uniformes.", montant: "5000", frequence: "hebdomadaire", nombreMembres: "3", ordre: "fixe", premiereEcheance: p, penaliteType: "aucune" },
      ajouterJours(p, -10), membres,
    );
    await k.demarrer();
    for (let n = 1; n <= 3; n++) {
      const e = ajouterJours(p, 7 * (n - 1));
      k.nouveauJour();
      for (const m of membres) await k.payer(m, m, n, ajouterJours(e, -1));
      k.nouveauJour();
      await k.verser("mariam", n, e);
    }
  }

  // 2. Mensuelle, tirée au sort, quatrième tour en cours.
  {
    const cible = ajouterJours(jour, 4);
    const calee = Number(cible.slice(8)) > 28 ? `${cible.slice(0, 7)}-28` : cible;
    const p = ajouterMois(calee, -3);
    const membres = ["awa", "moussa", "mariam", "fatou", "ibrahim", "aminata", "kofi", "rose"];
    const k = await monter(
      { nom: "Les commerçants de Dantokpa", description: "Pour renouveler les stocks, chacun son mois.", montant: "25000", frequence: "mensuelle", nombreMembres: "8", ordre: "tirage", premiereEcheance: p, penaliteType: "pourcentage", penaliteValeur: "5", penaliteGrace: "2" },
      ajouterJours(p, -14), membres, "moussa",
    );
    await k.demarrer();
    for (let n = 1; n <= 3; n++) {
      const e = ajouterMois(p, n - 1);
      k.nouveauJour();
      for (const m of membres.slice(0, 6)) await k.payer(m, m, n, ajouterJours(e, -2));
      k.nouveauJour();
      await k.payer("moussa", "rose", n, e, "especes");
      k.nouveauJour();
      const tard = ajouterJours(e, n === 2 ? 4 : 1); // au tour 2, Kofi paie après la grâce
      await k.payer("moussa", "kofi", n, tard, "especes");
      await k.verser("moussa", n, tard);
    }
    k.nouveauJour();
    const recent = ajouterJours(jour, -3);
    // Une erreur de saisie, corrigée au grand jour.
    await k.payer("moussa", "ibrahim", 4, recent, "especes");
    const faute = (await lireEtat(base, k.id, jour)).journal.at(-1)!;
    await annulerEcriture(a("moussa", recent), { tontineId: k.id, ecritureId: faute.id, motif: "C’était l’argent de Fatou, pas celui d’Ibrahim" });
    await k.payer("moussa", "fatou", 4, recent, "especes");
    k.nouveauJour();
    for (const m of ["awa", "aminata", "rose"]) await k.payer(m, m, 4, ajouterJours(jour, -2));
    k.nouveauJour();
    await k.payer("moussa", "moussa", 4, ajouterJours(jour, -1), "virement");
  }

  // 3. Hebdomadaire, pénalité journalière, deux retardataires.
  {
    const p = ajouterJours(jour, -11);
    const membres = ["moussa", "awa", "mariam", "kofi", "ibrahim"];
    const k = await monter(
      { nom: "Djanggi du vendredi", description: "Le petit cercle des collègues.", montant: "10000", frequence: "hebdomadaire", nombreMembres: "5", ordre: "fixe", premiereEcheance: p, penaliteType: "par_jour", penaliteValeur: "200", penaliteGrace: "1" },
      ajouterJours(p, -8), membres, "awa",
    );
    await k.demarrer();
    k.nouveauJour();
    for (const m of membres) await k.payer(m, m, 1, ajouterJours(p, -1));
    k.nouveauJour();
    await k.verser("awa", 1, p);
    k.nouveauJour();
    for (const m of ["moussa", "awa", "ibrahim"]) await k.payer(m, m, 2, ajouterJours(p, 6));
    k.nouveauJour();
    const tour2 = (await lireEtat(base, k.id, jour)).tours[1]!;
    await relancer(a("awa", ajouterJours(jour, -1)), { tontineId: k.id, tourId: tour2.id, membreId: k.membreDe.mariam! });
  }

  // 4. En préparation : le lien d'invitation est prêt.
  await monter(
    { nom: "Toit de la case", description: "Un toit neuf par famille et par mois.", montant: "50000", frequence: "mensuelle", nombreMembres: "6", ordre: "fixe", premiereEcheance: ajouterJours(jour, 25), penaliteType: "fixe", penaliteValeur: "2000", penaliteGrace: "3" },
    ajouterJours(jour, -1), ["awa", "aminata", "fatou", "rose"],
  );
}

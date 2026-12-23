import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { formaterDate, formaterInstant, LIBELLE_FREQUENCE } from "../domaine/dates";
import { ecrituresActives, LIBELLE_MODE, verifierChaine } from "../domaine/journal";
import { formaterFCFA, formaterNombre } from "../domaine/montants";
import { decrirePenalite } from "../domaine/penalites";
import { LIBELLE_ROLE } from "../domaine/permissions";
import { LIBELLE_ORDRE } from "../domaine/tours";
import { titreEcriture } from "./libelles";
import type { EtatTontine } from "./services/etat";

const couleur = (hex: number) => rgb((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
const ENCRE = couleur(0x2e1220);
const TERRE = couleur(0x6d4549);
const BISSAP = couleur(0x861a3e);
const MANGUE = couleur(0xf5ab1e);
const MIL = couleur(0xf7e7c9);
const TRAIT = couleur(0xdfc49a);
const BLANC = rgb(1, 1, 1);
const [LARGEUR, HAUTEUR, MARGE] = [595.28, 841.89, 42];

const LETTRES: Record<string, string> = {
  "−": "-", "\u202f": " ", "→": "->", ŋ: "n", Ŋ: "N", ɓ: "b", Ɓ: "B", ɗ: "d", Ɗ: "D", ƴ: "y", Ƴ: "Y",
  ɛ: "e", Ɛ: "E", ɔ: "o", Ɔ: "O", ɲ: "n", Ɲ: "N",
};

type Colonne = { titre: string; largeur: number; droite?: boolean };

class Document {
  private page!: PDFPage;
  private y = 0;
  private constructor(
    private readonly doc: PDFDocument,
    private readonly normal: PDFFont,
    private readonly gras: PDFFont,
    private readonly connus: Set<number>,
  ) {
    this.nouvellePage();
  }

  static async creer(titre: string, maintenant: Date) {
    const doc = await PDFDocument.create();
    doc.setTitle(titre);
    doc.setLanguage("fr-FR");
    doc.setCreator("Calebasse (simulation)");
    doc.setCreationDate(maintenant);
    const normal = await doc.embedFont(StandardFonts.Helvetica);
    const gras = await doc.embedFont(StandardFonts.HelveticaBold);
    return new Document(doc, normal, gras, new Set(normal.getCharacterSet()));
  }

  /** Les polices PDF standard couvrent le français ; le reste est translittéré plutôt que de tout bloquer. */
  private propre(texte: string): string {
    return [...texte.replace(/\s/g, " ")]
      .map((c) => {
        if (this.connus.has(c.codePointAt(0)!)) return c;
        const base = LETTRES[c] ?? c.normalize("NFD").replace(/\p{M}/gu, "");
        return [...base].every((x) => this.connus.has(x.codePointAt(0)!)) ? base : "?";
      })
      .join("");
  }

  private couper(texte: string, largeur: number, police: PDFFont, taille: number): string[] {
    const lignes: string[] = [];
    let ligne = "";
    const tient = (s: string) => police.widthOfTextAtSize(s, taille) <= largeur;
    for (let mot of this.propre(texte).split(" ")) {
      if (ligne && tient(`${ligne} ${mot}`)) {
        ligne += ` ${mot}`;
        continue;
      }
      if (ligne) lignes.push(ligne);
      while (!tient(mot)) {
        let n = mot.length - 1;
        while (n > 1 && !tient(mot.slice(0, n))) n--;
        lignes.push(mot.slice(0, n));
        mot = mot.slice(n);
      }
      ligne = mot;
    }
    lignes.push(ligne);
    return lignes;
  }

  private nouvellePage() {
    this.page = this.doc.addPage([LARGEUR, HAUTEUR]);
    this.y = HAUTEUR - MARGE;
  }

  private reserver(hauteur: number): boolean {
    if (this.y - hauteur >= MARGE + 24) return false;
    this.nouvellePage();
    return true;
  }

  entete(titre: string, sousTitre: string) {
    const lignes = this.couper(titre, LARGEUR - 2 * MARGE, this.gras, 22);
    const h = 74 + lignes.length * 26;
    this.page.drawRectangle({ x: 0, y: HAUTEUR - h, width: LARGEUR, height: h, color: BISSAP });
    this.page.drawRectangle({ x: 0, y: HAUTEUR - h - 5, width: LARGEUR, height: 5, color: MANGUE });
    let y = HAUTEUR - 44;
    this.page.drawText("CALEBASSE, RELEVÉ DE TONTINE", { x: MARGE, y, size: 9, font: this.gras, color: MANGUE });
    for (const l of lignes) this.page.drawText(l, { x: MARGE, y: (y -= 26), size: 22, font: this.gras, color: BLANC });
    this.page.drawText(this.propre(sousTitre), { x: MARGE, y: y - 17, size: 10, font: this.normal, color: BLANC });
    this.y = HAUTEUR - h - 24;
  }

  encadre(texte: string) {
    const lignes = this.couper(texte, LARGEUR - 2 * MARGE - 20, this.gras, 10);
    const h = lignes.length * 14 + 12;
    this.page.drawRectangle({ x: MARGE, y: this.y - h, width: LARGEUR - 2 * MARGE, height: h, color: MIL });
    lignes.forEach((l, i) => this.page.drawText(l, { x: MARGE + 10, y: this.y - 17 - i * 14, size: 10, font: this.gras, color: ENCRE }));
    this.y -= h + 8;
  }

  section(titre: string) {
    this.reserver(80);
    this.y -= 24;
    this.page.drawText(this.propre(titre), { x: MARGE, y: this.y, size: 14, font: this.gras, color: BISSAP });
    this.y -= 12;
  }

  paragraphe(texte: string) {
    for (const l of this.couper(texte, LARGEUR - 2 * MARGE, this.normal, 9.5)) {
      this.reserver(14);
      this.y -= 13;
      this.page.drawText(l, { x: MARGE, y: this.y, size: 9.5, font: this.normal, color: TERRE });
    }
    this.y -= 6;
  }

  tableau(colonnes: Colonne[], lignes: string[][]) {
    const entete = () => {
      this.page.drawRectangle({ x: MARGE, y: this.y - 18, width: LARGEUR - 2 * MARGE, height: 18, color: ENCRE });
      this.cellules(colonnes, colonnes.map((c) => [this.propre(c.titre)]), this.gras, BLANC);
      this.y -= 18;
    };
    const rangees = lignes.map((ligne) => {
      const textes = ligne.map((t, i) => this.couper(t, colonnes[i]!.largeur - 10, this.normal, 9));
      return { textes, h: Math.max(...textes.map((t) => t.length)) * 11.5 + 7 };
    });
    this.reserver(18 + (rangees[0]?.h ?? 0)); // jamais d'en-tête seul en bas de page
    entete();
    for (const { textes, h } of rangees) {
      if (this.reserver(h)) entete();
      this.cellules(colonnes, textes, this.normal, ENCRE);
      this.y -= h;
      this.page.drawLine({ start: { x: MARGE, y: this.y }, end: { x: LARGEUR - MARGE, y: this.y }, thickness: 0.6, color: TRAIT });
    }
  }

  private cellules(colonnes: Colonne[], textes: string[][], police: PDFFont, teinte: ReturnType<typeof rgb>) {
    let x = MARGE;
    colonnes.forEach((c, i) => {
      textes[i]!.forEach((t, n) => {
        const decalage = c.droite ? c.largeur - 5 - police.widthOfTextAtSize(t, 9) : 5;
        this.page.drawText(t, { x: x + decalage, y: this.y - 12 - n * 11.5, size: 9, font: police, color: teinte });
      });
      x += c.largeur;
    });
  }

  async terminer(): Promise<Uint8Array> {
    const pages = this.doc.getPages();
    pages.forEach((p, i) => {
      p.drawText("SIMULATION : aucun argent réel. Ce document n'a aucune valeur de reçu.", { x: MARGE, y: 24, size: 8, font: this.gras, color: BISSAP });
      const n = `${i + 1} / ${pages.length}`;
      p.drawText(n, { x: LARGEUR - MARGE - this.normal.widthOfTextAtSize(n, 8), y: 24, size: 8, font: this.normal, color: TERRE });
    });
    return this.doc.save();
  }
}

export async function genererReleve(p: {
  etat: EtatTontine; acteurs: ReadonlyMap<string, string>; maintenant: Date; fuseau: string;
}): Promise<Uint8Array> {
  const { etat } = p;
  const t = etat.tontine;
  const d = await Document.creer(`Relevé de ${t.nom}`, p.maintenant);
  d.entete(t.nom, `Édité le ${formaterInstant(p.maintenant, p.fuseau)}`);
  d.encadre("Simulation : tous les paiements de ce relevé sont fictifs. Aucun argent réel n'a circulé.");
  d.paragraphe(
    `Cotisation de ${formaterFCFA(t.montant)}, ${LIBELLE_FREQUENCE[t.frequence].toLowerCase()}. Cagnotte de ${formaterFCFA(etat.cagnotte)} par tour, ${etat.tours.length} tours. Ordre : ${LIBELLE_ORDRE[t.ordre].toLowerCase()}. Retard : ${decrirePenalite(etat.regle)}.`,
  );
  d.paragraphe(`Solde de la cagnotte : ${formaterFCFA(etat.soldeCagnotte)}. Caisse des pénalités : ${formaterFCFA(etat.soldePenalites)}.`);

  d.section("Les tours");
  d.tableau(
    [{ titre: "Tour", largeur: 38 }, { titre: "Bénéficiaire", largeur: 183 }, { titre: "Échéance", largeur: 110 }, { titre: "Parts", largeur: 60, droite: true }, { titre: "Versement", largeur: 120, droite: true }],
    etat.tours.map((x) => [
      String(x.numero), x.beneficiaire?.nom ?? "À tirer au sort", formaterDate(x.echeance), `${x.payes} / ${etat.membres.length}`,
      x.versement ? formaterFCFA(-x.versement.montant) : "À venir",
    ]),
  );

  const actives = ecrituresActives(etat.journal);
  const total = (membreId: string, type: string) =>
    Math.abs(actives.filter((e) => e.membreId === membreId && e.type === type).reduce((s, e) => s + e.montant, 0));
  d.section("Les membres");
  d.tableau(
    [{ titre: "Nom", largeur: 171 }, { titre: "Rôle", largeur: 70 }, { titre: "Cotisé", largeur: 90, droite: true }, { titre: "Pénalités", largeur: 90, droite: true }, { titre: "Reçu", largeur: 90, droite: true }],
    etat.membres.map((m) => [
      m.nom, LIBELLE_ROLE[m.role], formaterNombre(total(m.id, "cotisation")), formaterNombre(total(m.id, "penalite")), formaterNombre(total(m.id, "versement")),
    ]),
  );

  d.section("Journal");
  const v = verifierChaine(etat.journal);
  d.paragraphe(
    v.integre
      ? `Chaîne d'empreintes intacte. Dernière empreinte : ${etat.journal.at(-1)?.empreinte ?? "aucune"}`
      : `ATTENTION : chaîne d'empreintes rompue à l'écriture n° ${v.rang}.`,
  );
  const titre = titreEcriture(etat);
  d.tableau(
    [{ titre: "N°", largeur: 32 }, { titre: "Date", largeur: 96 }, { titre: "Écriture", largeur: 203 }, { titre: "Par", largeur: 100 }, { titre: "Montant", largeur: 80, droite: true }],
    etat.journal.map((e) => [
      String(e.rang),
      formaterInstant(new Date(e.creeLe), p.fuseau),
      [titre(e), e.note && (e.type === "annulation" ? `motif : ${e.note}` : e.note), e.mode && LIBELLE_MODE[e.mode].toLowerCase()]
        .filter(Boolean)
        .join(", "),
      p.acteurs.get(e.acteurId) ?? "",
      e.montant === 0 ? "" : formaterNombre(e.montant),
    ]),
  );
  return d.terminer();
}

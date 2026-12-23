import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { FREQUENCES } from "../domaine/dates";
import { MODES, TYPES_ECRITURE } from "../domaine/journal";
import { TYPES_PENALITE } from "../domaine/penalites";
import { ROLES } from "../domaine/permissions";
import { ORDRES } from "../domaine/tours";

/** SQLite accepte un réel dans une colonne INTEGER : ce contrôle l'interdit réellement. */
const entier = (c: AnySQLiteColumn) => sql`typeof(${c}) = 'integer'`;

export const utilisateurs = sqliteTable("utilisateurs", {
  id: text("id").primaryKey(),
  nom: text("nom").notNull(),
  email: text("email").notNull().unique(),
  motDePasse: text("mot_de_passe").notNull(),
  creeLe: integer("cree_le").notNull(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    /** sha256 du jeton : une fuite de la base ne donne pas de session utilisable. */
    id: text("id").primaryKey(),
    utilisateurId: text("utilisateur_id").notNull().references(() => utilisateurs.id),
    expireLe: integer("expire_le").notNull(),
  },
  (t) => [index("sessions_utilisateur").on(t.utilisateurId)],
);

/** Demandes de nouveau mot de passe. Comme pour les sessions, seule l'empreinte du jeton est gardée. */
export const reinitialisations = sqliteTable(
  "reinitialisations",
  {
    id: text("id").primaryKey(),
    utilisateurId: text("utilisateur_id").notNull().references(() => utilisateurs.id),
    expireLe: integer("expire_le").notNull(),
  },
  (t) => [uniqueIndex("reinitialisations_utilisateur").on(t.utilisateurId)],
);

export const tentatives = sqliteTable("tentatives", {
  cle: text("cle").primaryKey(),
  nombre: integer("nombre").notNull(),
  debut: integer("debut").notNull(),
});

export const tontines = sqliteTable(
  "tontines",
  {
    id: text("id").primaryKey(),
    nom: text("nom").notNull(),
    description: text("description").notNull().default(""),
    montant: integer("montant").notNull(),
    frequence: text("frequence", { enum: FREQUENCES }).notNull(),
    nombreMembres: integer("nombre_membres").notNull(),
    ordre: text("ordre", { enum: ORDRES }).notNull(),
    premiereEcheance: text("premiere_echeance").notNull(),
    penaliteType: text("penalite_type", { enum: TYPES_PENALITE }).notNull(),
    penaliteValeur: integer("penalite_valeur").notNull(),
    penaliteGrace: integer("penalite_grace").notNull(),
    statut: text("statut", { enum: ["constitution", "active", "terminee"] }).notNull().default("constitution"),
    graineTirage: text("graine_tirage"),
    creeLe: integer("cree_le").notNull(),
  },
  (t) => [
    check("tontines_montant_entier", sql`${entier(t.montant)} AND ${t.montant} > 0`),
    check("tontines_penalite_entiere", sql`${entier(t.penaliteValeur)} AND ${t.penaliteValeur} >= 0`),
    check("tontines_membres", sql`${entier(t.nombreMembres)} AND ${t.nombreMembres} BETWEEN 2 AND 50`),
  ],
);

export const membres = sqliteTable(
  "membres",
  {
    id: text("id").primaryKey(),
    tontineId: text("tontine_id").notNull().references(() => tontines.id),
    utilisateurId: text("utilisateur_id").notNull().references(() => utilisateurs.id),
    role: text("role", { enum: ROLES }).notNull(),
    /** Place dans l'ordre fixe, modifiable jusqu'au démarrage. */
    position: integer("position").notNull(),
    rejointLe: integer("rejoint_le").notNull(),
  },
  (t) => [
    uniqueIndex("membres_unique").on(t.tontineId, t.utilisateurId),
    index("membres_utilisateur").on(t.utilisateurId),
  ],
);

export const invitations = sqliteTable(
  "invitations",
  {
    jeton: text("jeton").primaryKey(),
    tontineId: text("tontine_id").notNull().references(() => tontines.id),
    creePar: text("cree_par").notNull().references(() => utilisateurs.id),
    expireLe: integer("expire_le").notNull(),
    revoqueLe: integer("revoque_le"),
  },
  (t) => [index("invitations_tontine").on(t.tontineId)],
);

export const tours = sqliteTable(
  "tours",
  {
    id: text("id").primaryKey(),
    tontineId: text("tontine_id").notNull().references(() => tontines.id),
    numero: integer("numero").notNull(),
    /** Null jusqu'au tirage quand l'ordre est « tirage_par_tour ». Définitif ensuite (déclencheur SQL). */
    beneficiaireId: text("beneficiaire_id").references(() => membres.id),
    echeance: text("echeance").notNull(),
    /** Graine du tirage de ce tour, publiée pour vérification. */
    graine: text("graine"),
  },
  (t) => [
    uniqueIndex("tours_numero").on(t.tontineId, t.numero),
    uniqueIndex("tours_beneficiaire").on(t.tontineId, t.beneficiaireId),
  ],
);

/**
 * Journal en ajout seul. Les déclencheurs de drizzle/0001_journal_immuable.sql interdisent
 * UPDATE et DELETE, et refusent une deuxième écriture active pour un même paiement.
 */
export const ecritures = sqliteTable(
  "ecritures",
  {
    id: text("id").primaryKey(),
    tontineId: text("tontine_id").notNull().references(() => tontines.id),
    rang: integer("rang").notNull(),
    type: text("type", { enum: TYPES_ECRITURE }).notNull(),
    compte: text("compte", { enum: ["cagnotte", "penalites", "aucun"] }).notNull(),
    montant: integer("montant").notNull(),
    tourId: text("tour_id").references(() => tours.id),
    membreId: text("membre_id").references(() => membres.id),
    acteurId: text("acteur_id").notNull().references(() => utilisateurs.id),
    annuleId: text("annule_id").references((): AnySQLiteColumn => ecritures.id),
    mode: text("mode", { enum: MODES }),
    note: text("note").notNull().default(""),
    creeLe: integer("cree_le").notNull(),
    empreintePrecedente: text("empreinte_precedente").notNull(),
    empreinte: text("empreinte").notNull(),
  },
  (t) => [
    uniqueIndex("ecritures_rang").on(t.tontineId, t.rang),
    uniqueIndex("ecritures_annule").on(t.annuleId),
    index("ecritures_tour").on(t.tourId, t.type),
    check("ecritures_montant_entier", entier(t.montant)),
    check(
      "ecritures_signe",
      sql`(${t.type} IN ('cotisation','penalite') AND ${t.montant} > 0)
        OR (${t.type} = 'versement' AND ${t.montant} < 0)
        OR (${t.type} = 'annulation' AND ${t.montant} <> 0)
        OR (${t.type} = 'evenement' AND ${t.montant} = 0)`,
    ),
    check("ecritures_annulation", sql`(${t.type} = 'annulation') = (${t.annuleId} IS NOT NULL)`),
  ],
);

export const relances = sqliteTable(
  "relances",
  {
    id: text("id").primaryKey(),
    tourId: text("tour_id").notNull().references(() => tours.id),
    membreId: text("membre_id").notNull().references(() => membres.id),
    acteurId: text("acteur_id").notNull().references(() => utilisateurs.id),
    jour: text("jour").notNull(),
  },
  (t) => [uniqueIndex("relances_par_jour").on(t.tourId, t.membreId, t.jour)],
);

/** Les rappels sont déduits de l'état des tontines ; seule leur lecture est enregistrée. */
export const rappelsLus = sqliteTable(
  "rappels_lus",
  {
    utilisateurId: text("utilisateur_id").notNull().references(() => utilisateurs.id),
    cle: text("cle").notNull(),
  },
  (t) => [uniqueIndex("rappels_lus_unique").on(t.utilisateurId, t.cle)],
);

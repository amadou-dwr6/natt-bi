CREATE TABLE `ecritures` (
	`id` text PRIMARY KEY NOT NULL,
	`tontine_id` text NOT NULL,
	`rang` integer NOT NULL,
	`type` text NOT NULL,
	`compte` text NOT NULL,
	`montant` integer NOT NULL,
	`tour_id` text,
	`membre_id` text,
	`acteur_id` text NOT NULL,
	`annule_id` text,
	`mode` text,
	`note` text DEFAULT '' NOT NULL,
	`cree_le` integer NOT NULL,
	`empreinte_precedente` text NOT NULL,
	`empreinte` text NOT NULL,
	FOREIGN KEY (`tontine_id`) REFERENCES `tontines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tour_id`) REFERENCES `tours`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`membre_id`) REFERENCES `membres`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`acteur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`annule_id`) REFERENCES `ecritures`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ecritures_montant_entier" CHECK(typeof("ecritures"."montant") = 'integer'),
	CONSTRAINT "ecritures_signe" CHECK(("ecritures"."type" IN ('cotisation','penalite') AND "ecritures"."montant" > 0)
        OR ("ecritures"."type" = 'versement' AND "ecritures"."montant" < 0)
        OR ("ecritures"."type" = 'annulation' AND "ecritures"."montant" <> 0)
        OR ("ecritures"."type" = 'evenement' AND "ecritures"."montant" = 0)),
	CONSTRAINT "ecritures_annulation" CHECK(("ecritures"."type" = 'annulation') = ("ecritures"."annule_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ecritures_rang` ON `ecritures` (`tontine_id`,`rang`);--> statement-breakpoint
CREATE UNIQUE INDEX `ecritures_annule` ON `ecritures` (`annule_id`);--> statement-breakpoint
CREATE INDEX `ecritures_tour` ON `ecritures` (`tour_id`,`type`);--> statement-breakpoint
CREATE TABLE `invitations` (
	`jeton` text PRIMARY KEY NOT NULL,
	`tontine_id` text NOT NULL,
	`cree_par` text NOT NULL,
	`expire_le` integer NOT NULL,
	`revoque_le` integer,
	FOREIGN KEY (`tontine_id`) REFERENCES `tontines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `invitations_tontine` ON `invitations` (`tontine_id`);--> statement-breakpoint
CREATE TABLE `membres` (
	`id` text PRIMARY KEY NOT NULL,
	`tontine_id` text NOT NULL,
	`utilisateur_id` text NOT NULL,
	`role` text NOT NULL,
	`position` integer NOT NULL,
	`rejoint_le` integer NOT NULL,
	FOREIGN KEY (`tontine_id`) REFERENCES `tontines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `membres_unique` ON `membres` (`tontine_id`,`utilisateur_id`);--> statement-breakpoint
CREATE INDEX `membres_utilisateur` ON `membres` (`utilisateur_id`);--> statement-breakpoint
CREATE TABLE `rappels_lus` (
	`utilisateur_id` text NOT NULL,
	`cle` text NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rappels_lus_unique` ON `rappels_lus` (`utilisateur_id`,`cle`);--> statement-breakpoint
CREATE TABLE `relances` (
	`id` text PRIMARY KEY NOT NULL,
	`tour_id` text NOT NULL,
	`membre_id` text NOT NULL,
	`acteur_id` text NOT NULL,
	`jour` text NOT NULL,
	FOREIGN KEY (`tour_id`) REFERENCES `tours`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`membre_id`) REFERENCES `membres`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`acteur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `relances_par_jour` ON `relances` (`tour_id`,`membre_id`,`jour`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`utilisateur_id` text NOT NULL,
	`expire_le` integer NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sessions_utilisateur` ON `sessions` (`utilisateur_id`);--> statement-breakpoint
CREATE TABLE `tentatives` (
	`cle` text PRIMARY KEY NOT NULL,
	`nombre` integer NOT NULL,
	`debut` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tontines` (
	`id` text PRIMARY KEY NOT NULL,
	`nom` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`montant` integer NOT NULL,
	`frequence` text NOT NULL,
	`nombre_membres` integer NOT NULL,
	`ordre` text NOT NULL,
	`premiere_echeance` text NOT NULL,
	`penalite_type` text NOT NULL,
	`penalite_valeur` integer NOT NULL,
	`penalite_grace` integer NOT NULL,
	`statut` text DEFAULT 'constitution' NOT NULL,
	`graine_tirage` text,
	`cree_le` integer NOT NULL,
	CONSTRAINT "tontines_montant_entier" CHECK(typeof("tontines"."montant") = 'integer' AND "tontines"."montant" > 0),
	CONSTRAINT "tontines_penalite_entiere" CHECK(typeof("tontines"."penalite_valeur") = 'integer' AND "tontines"."penalite_valeur" >= 0),
	CONSTRAINT "tontines_membres" CHECK(typeof("tontines"."nombre_membres") = 'integer' AND "tontines"."nombre_membres" BETWEEN 2 AND 50)
);
--> statement-breakpoint
CREATE TABLE `tours` (
	`id` text PRIMARY KEY NOT NULL,
	`tontine_id` text NOT NULL,
	`numero` integer NOT NULL,
	`beneficiaire_id` text NOT NULL,
	`echeance` text NOT NULL,
	FOREIGN KEY (`tontine_id`) REFERENCES `tontines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`beneficiaire_id`) REFERENCES `membres`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tours_numero` ON `tours` (`tontine_id`,`numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `tours_beneficiaire` ON `tours` (`tontine_id`,`beneficiaire_id`);--> statement-breakpoint
CREATE TABLE `utilisateurs` (
	`id` text PRIMARY KEY NOT NULL,
	`nom` text NOT NULL,
	`email` text NOT NULL,
	`mot_de_passe` text NOT NULL,
	`cree_le` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `utilisateurs_email_unique` ON `utilisateurs` (`email`);
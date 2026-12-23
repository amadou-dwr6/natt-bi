PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_tours` (
	`id` text PRIMARY KEY NOT NULL,
	`tontine_id` text NOT NULL,
	`numero` integer NOT NULL,
	`beneficiaire_id` text,
	`echeance` text NOT NULL,
	`graine` text,
	FOREIGN KEY (`tontine_id`) REFERENCES `tontines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`beneficiaire_id`) REFERENCES `membres`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_tours`("id", "tontine_id", "numero", "beneficiaire_id", "echeance", "graine") SELECT "id", "tontine_id", "numero", "beneficiaire_id", "echeance", NULL FROM `tours`;--> statement-breakpoint
DROP TABLE `tours`;--> statement-breakpoint
ALTER TABLE `__new_tours` RENAME TO `tours`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `tours_numero` ON `tours` (`tontine_id`,`numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `tours_beneficiaire` ON `tours` (`tontine_id`,`beneficiaire_id`);--> statement-breakpoint
-- Un bénéficiaire désigné ne change plus : aucun tirage ne peut être refait.
CREATE TRIGGER tours_beneficiaire_definitif
BEFORE UPDATE ON tours
WHEN OLD.beneficiaire_id IS NOT NULL
  AND (NEW.beneficiaire_id IS NOT OLD.beneficiaire_id OR NEW.graine IS NOT OLD.graine)
BEGIN
  SELECT RAISE(ABORT, 'TIRAGE_DEFINITIF');
END;

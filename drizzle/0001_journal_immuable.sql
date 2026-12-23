-- Le journal est en ajout seul : ni modification, ni suppression.
CREATE TRIGGER ecritures_sans_modification
BEFORE UPDATE ON ecritures
BEGIN
  SELECT RAISE(ABORT, 'JOURNAL_IMMUABLE');
END;
--> statement-breakpoint
CREATE TRIGGER ecritures_sans_suppression
BEFORE DELETE ON ecritures
BEGIN
  SELECT RAISE(ABORT, 'JOURNAL_IMMUABLE');
END;
--> statement-breakpoint
-- REPLACE supprimerait une ligne sans déclencher DELETE : on refuse donc aussi l'identifiant déjà pris.
CREATE TRIGGER ecritures_sans_remplacement
BEFORE INSERT ON ecritures
WHEN EXISTS (
  SELECT 1 FROM ecritures e
  WHERE e.id = NEW.id
     OR (e.tontine_id = NEW.tontine_id AND e.rang = NEW.rang)
     OR (NEW.annule_id IS NOT NULL AND e.annule_id = NEW.annule_id)
)
BEGIN
  SELECT RAISE(ABORT, 'JOURNAL_IMMUABLE');
END;
--> statement-breakpoint
-- Une seule cagnotte active par tour, une seule cotisation (et pénalité) active par membre et par tour.
CREATE TRIGGER ecritures_sans_double_paiement
BEFORE INSERT ON ecritures
WHEN NEW.type IN ('cotisation', 'penalite', 'versement') AND EXISTS (
  SELECT 1 FROM ecritures e
  WHERE e.type = NEW.type
    AND e.tour_id = NEW.tour_id
    AND (NEW.type = 'versement' OR e.membre_id = NEW.membre_id)
    AND NOT EXISTS (SELECT 1 FROM ecritures a WHERE a.annule_id = e.id)
)
BEGIN
  SELECT RAISE(ABORT, 'DOUBLE_PAIEMENT');
END;
--> statement-breakpoint
CREATE TRIGGER ecritures_paiement_rattache
BEFORE INSERT ON ecritures
WHEN NEW.type IN ('cotisation', 'penalite', 'versement') AND (NEW.tour_id IS NULL OR NEW.membre_id IS NULL)
BEGIN
  SELECT RAISE(ABORT, 'PAIEMENT_SANS_TOUR');
END;
--> statement-breakpoint
-- Une écriture inverse porte exactement le montant opposé, sur le même compte et la même tontine.
CREATE TRIGGER ecritures_annulation_exacte
BEFORE INSERT ON ecritures
WHEN NEW.type = 'annulation' AND NOT EXISTS (
  SELECT 1 FROM ecritures e
  WHERE e.id = NEW.annule_id
    AND e.tontine_id = NEW.tontine_id
    AND e.montant = -NEW.montant
    AND e.compte = NEW.compte
    AND e.type IN ('cotisation', 'penalite', 'versement')
)
BEGIN
  SELECT RAISE(ABORT, 'ANNULATION_INVALIDE');
END;

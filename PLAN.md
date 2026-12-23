# PLAN — Calebasse, l'application de tontine

> La calebasse circule de main en main : chacun y verse sa part, chacun la reçoit une fois.

## Décisions de conception

| Sujet | Choix | Raison |
|---|---|---|
| Paiements | 100 % simulés, bandeau permanent, mention sur chaque bouton, reçu et PDF | Aucun argent réel, aucune ambiguïté |
| Montants | Entiers de FCFA partout, `CHECK (typeof(...) = 'integer')` en base | Le FCFA n'a pas de centimes, et pas d'erreur d'arrondi |
| Journal | Table en ajout seul : déclencheurs SQL contre UPDATE / DELETE + chaîne d'empreintes SHA-256 | Une erreur se corrige par une écriture inverse |
| Statut d'une cotisation | **Déduit** du journal et de la date, jamais stocké | Une seule source de vérité |
| Double paiement | Déclencheur SQL `BEFORE INSERT` + transaction en écriture | Garanti par la base, même si deux clics arrivent ensemble |
| Permissions | Vérifiées dans la couche service, dans la même transaction que l'écriture | Impossible à contourner depuis l'interface |
| Dates | Dates civiles `AAAA-MM-JJ`, fuseau configurable | Pas de décalage d'un jour |
| Tirage au sort | Unique, au démarrage : tri par `sha256(graine:membre)`, graine publiée | Chacun peut le revérifier |

## Règles métier

- Tout le monde cotise à chaque tour, bénéficiaire compris : cagnotte = montant × membres.
- Autant de tours que de membres, chacun est bénéficiaire exactement une fois.
- La cagnotte est versée complète, dans l'ordre des tours, une seule fois.
- Une pénalité s'ajoute après l'échéance + le délai de grâce. Elle va dans une caisse séparée.
- On n'annule pas une cotisation si la cagnotte du tour est déjà versée : on annule d'abord le versement.

## Étapes

- [x] 1. Socle : Next.js, TypeScript strict, Tailwind, lint, tests
- [x] 2. Domaine pur : montants, dates, tours, pénalités, permissions, journal (+ tests)
- [x] 3. Base de données : schéma Drizzle, migrations, déclencheurs
- [x] 4. Services métier et permissions côté serveur (+ tests d'intégration)
- [x] 5. Authentification : inscription, connexion, sessions
- [x] 6. Identité visuelle, composants, page d'accueil
- [x] 7. Création, invitation par lien, membres, rôles, démarrage
- [x] 8. Tour en cours : cotisations, pénalités, versement ; journal et écritures inverses
- [x] 9. Tableau de bord, calendrier, rappels
- [x] 10. Export PDF
- [x] 11. Données de démonstration
- [x] 12. Parcours de bout en bout dans un navigateur, corrections
- [x] 13. README en français, captures, guide de déploiement
- [x] 14. Mot de passe oublié : lien par e-mail, à usage unique
- [x] 15. Troisième mode : tirage au sort à chaque tour

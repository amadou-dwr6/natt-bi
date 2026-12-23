# Calebasse

Une application web de tontine, en français, pensée d'abord pour le téléphone. Un cercle de membres cotise à chaque tour, et la cagnotte revient à chacun une fois.

> **Tous les paiements sont simulés.** L'application ne se connecte à aucune banque ni à aucun service de mobile money. Aucun argent réel ne circule. C'est rappelé en haut de chaque écran, dans chaque fenêtre de paiement et sur chaque page du PDF.

| Cagnotte | Paiement et pénalité | Journal | Tours |
|---|---|---|---|
| ![Cagnotte du tour en cours](docs/captures/cagnotte.png) | ![Fenêtre de paiement simulé](docs/captures/paiement.png) | ![Journal avec une écriture inverse](docs/captures/journal.png) | ![Ordre des tours](docs/captures/tours.png) |

| Accueil | Tableau de bord | Invitation | Calendrier |
|---|---|---|---|
| ![Accueil](docs/captures/accueil.png) | ![Tableau de bord](docs/captures/tableau.png) | ![Lien d'invitation](docs/captures/invitation.png) | ![Calendrier](docs/captures/calendrier.png) |

![Version ordinateur](docs/captures/bureau.png)

La calebasse est l'écran principal : le bord compte un segment par tour, gravé une fois la cagnotte versée, et l'intérieur se remplit au fil des cotisations.

## Démarrer en local

Il faut Node.js 20.12 ou plus récent.

```bash
npm install
cp .env.example .env
npm run db:migrate   # crée le fichier SQLite et ses déclencheurs
npm run db:seed      # ajoute les données de démonstration
npm run dev          # http://localhost:3000
```

### Comptes de démonstration

Mot de passe commun : `calebasse-demo`. Avec `DEMO="1"`, la page de connexion propose ces comptes en un clic.

| Compte | Rôle dans « Les commerçants de Dantokpa » |
|---|---|
| `awa@demo.calebasse` | Gérante |
| `moussa@demo.calebasse` | Trésorier |
| `mariam@demo.calebasse` | Membre (en retard dans « Djanggi du bureau ») |

La démo contient quatre tontines : une mensuelle en cours, une hebdomadaire avec des retardataires, une en préparation et une terminée. Les dates sont relatives au jour où vous lancez `db:seed`. `npm run db:reset` **efface la base locale** et recrée la démo ; la commande refuse de toucher une base distante.

## Ce que fait l'application

- **Comptes** : inscription, connexion, mot de passe oublié par e-mail, invitation par un lien valable 14 jours et révocable.
- **Création** : montant en F CFA, fréquence (semaine, quinzaine, mois), 2 à 50 membres, ordre fixe, tiré au sort au démarrage, ou tiré au sort à chaque tour.
- **Cotisations** : payé, en attente, en retard. Pénalité fixe, en pourcentage ou par jour, avec délai de grâce.
- **Cagnotte** : versée au bénéficiaire quand toutes les parts sont réunies.
- **Journal** : aucune écriture ne se modifie ni ne s'efface. Une erreur se corrige par une écriture inverse motivée.
- **Suivi** : tableau de bord, calendrier, rappels dans l'application, relance des retardataires, relevé PDF.

### Qui peut faire quoi

| Action | Gérant | Trésorier | Membre |
|---|:-:|:-:|:-:|
| Consulter la tontine, le journal et le PDF | ✓ | ✓ | ✓ |
| Payer sa part | ✓ | ✓ | ✓ |
| Encaisser pour un autre, relancer | ✓ | ✓ | |
| Tirer au sort un tour, verser la cagnotte, annuler une écriture | ✓ | ✓ | |
| Inviter, changer les rôles, modifier les règles, démarrer | ✓ | | |

### Règles à connaître

- Chacun cotise à chaque tour, bénéficiaire compris : cagnotte = cotisation × nombre de membres.
- Les cagnottes se versent dans l'ordre. Si un tour traîne, les autres membres peuvent déjà payer le suivant dès que l'échéance est passée.
- Les pénalités vont dans une caisse séparée. La pénalité par jour ne dépasse jamais le montant d'une cotisation. Pour en faire grâce, on annule l'écriture de pénalité.
- Après le démarrage, les règles et la liste des membres sont figées. Seuls les rôles changent, et le journal en garde la trace.
- Pour annuler une cotisation dont la cagnotte est déjà partie, il faut d'abord annuler le versement.

## Comment c'est construit

Next.js (App Router, actions serveur), TypeScript strict, Tailwind CSS, Drizzle, SQLite en local et Turso en production.

```
src/domaine/      calculs purs : montants, dates, tours, pénalités, droits, journal, rappels
src/serveur/      schéma, services métier, sessions, PDF, données de démo
src/actions/      actions serveur : lisent le formulaire et appellent un service
src/composants/   interface
src/app/          pages
drizzle/          migrations SQL, dont les déclencheurs du journal
tests/  e2e/      tests unitaires et d'intégration, parcours dans un navigateur
```

**Montants.** Ce sont des entiers partout. Les saisies comme `10,5` ou `10.000` sont refusées, et la base rejette tout nombre décimal dans le journal (`CHECK (typeof(montant) = 'integer')`).

**Double paiement.** Le service vérifie dans une transaction d'écriture qu'aucun paiement actif n'existe. En dernier rempart, un déclencheur SQL refuse une deuxième écriture active pour le même paiement. Les tests lancent dix versements en parallèle : un seul passe.

**Permissions.** Chaque service relit le rôle de la personne dans la transaction qui écrit. Cacher un bouton n'est qu'un confort. Pour quelqu'un d'extérieur au cercle, la tontine « n'existe pas ».

**Journal.** Des déclencheurs SQL bloquent `UPDATE`, `DELETE` et `REPLACE`. Chaque écriture contient aussi l'empreinte SHA-256 de la précédente, et la chaîne est revérifiée à chaque affichage. Le statut d'une cotisation n'est stocké nulle part : il se déduit du journal et de la date.

**Tirage au sort.** Les membres sont triés selon `sha256(graine:membre)`. La graine est tirée une fois au démarrage, puis publiée dans le journal pour que chacun puisse refaire le calcul. Dans le mode « à chaque tour », le tirage se fait quand la cagnotte est complète, parmi ceux qui n'ont pas encore reçu. Un déclencheur SQL empêche ensuite de changer le bénéficiaire.

## Tests

```bash
npm test                               # calculs, tours, permissions, journal, démo, PDF
npm run lint && npm run typecheck
npm run build && npm run test:e2e      # parcours complet dans Chromium, sur une base jetable
```

La première fois, `npx playwright install chromium` installe le navigateur des tests.

## Déployer sur Vercel et Turso

### 1. Créer la base Turso

Avec la [CLI Turso](https://docs.turso.tech/cli/installation) :

```bash
turso auth login
turso db create calebasse
turso db show calebasse --url        # libsql://calebasse-….turso.io
turso db tokens create calebasse     # le jeton d'accès
```

### 2. Appliquer les migrations

Depuis votre machine. Les variables données ici passent avant celles du fichier `.env`.

```bash
export DATABASE_URL="libsql://calebasse-….turso.io"
export DATABASE_AUTH_TOKEN="…"
npm run db:migrate
npm run db:seed      # seulement pour une démo publique
unset DATABASE_URL DATABASE_AUTH_TOKEN
```

### 3. Déployer

Poussez le dépôt sur GitHub, puis importez-le dans Vercel. Next.js est détecté sans réglage. Ajoutez ces variables d'environnement :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | l'adresse `libsql://…` |
| `DATABASE_AUTH_TOKEN` | le jeton, à garder secret |
| `APP_FUSEAU` | `Africa/Abidjan`, `Africa/Dakar`, `Africa/Douala`… |
| `SMTP_UTILISATEUR` | l'adresse Gmail qui envoie les e-mails |
| `SMTP_MOT_DE_PASSE` | son mot de passe d'application (voir ci-dessous) |
| `DEMO` | `1` pour une démo publique, sinon ne la créez pas |

`vercel.json` place les fonctions à Dublin (`dub1`) : créez la base Turso en Irlande (`eu-west-1`), ou changez les deux ensemble. Chaque page fait plusieurs lectures, la distance se sent.

**E-mails.** Ils servent au mot de passe oublié. Avec Gmail, activez la validation en deux étapes, puis créez un [mot de passe d'application](https://myaccount.google.com/apppasswords) et utilisez-le pour `SMTP_MOT_DE_PASSE`. Pour un autre fournisseur, ajoutez `SMTP_HOTE`, `SMTP_PORT` et `SMTP_EXPEDITEUR`. Hors de Vercel, indiquez aussi `APP_ADRESSE`, l'adresse publique du site : elle n'est jamais déduite de la requête, car un en-tête falsifié détournerait le lien secret.

**Migrations.** `vercel.json` les applique à chaque déploiement en production, avant la construction du site. Les déploiements d'essai ne touchent pas à la base. L'étape 2 est donc facultative.

### 4. Vérifier

Connectez-vous, simulez un paiement, ouvrez le journal : il doit afficher « Chaîne intacte ».

### Mettre à jour

Après un changement de `src/serveur/schema.ts`, lancez `npm run db:generate`, relisez le SQL produit, appliquez-le avec `npm run db:migrate`, puis déployez. Relisez-le vraiment : quand une migration recrée une table avec une nouvelle colonne, Drizzle peut tenter de la lire dans l'ancienne table, et SQLite met alors son nom comme valeur. Attention aussi si une migration recrée la table `ecritures` ou `tours` : SQLite supprime alors ses déclencheurs, il faut les remettre dans la même migration.

## Limites

- L'adresse e-mail n'est pas vérifiée à l'inscription. Une faute de frappe empêche de récupérer le compte.
- Les rappels s'affichent dans l'application, sans SMS ni notification.
- La chaîne d'empreintes révèle une retouche isolée. Une personne ayant tous les accès à la base pourrait retirer les déclencheurs et recalculer toute la chaîne. Le PDF, qui porte la dernière empreinte, sert alors de point de comparaison.
- La caisse des pénalités s'accumule : l'application ne gère pas sa redistribution.
- Un membre a une seule part par tontine et ne peut pas être remplacé en cours de route.
- Dans le PDF, les lettres hors alphabet latin courant (ŋ, ɗ…) sont remplacées par la plus proche.

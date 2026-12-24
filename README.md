# 💰 Budget Familial

Application web complète de gestion financière pour couples et familles, développée avec React et TypeScript, hébergée sur Vercel avec base de données Supabase.

![Aperçu Desktop](public/screencapture-desktop-non-admin.png)

---

## 📑 Table des matières

- [Présentation](#-présentation)
- [Fonctionnalités complètes](#-fonctionnalités-complètes)
- [Aperçu Mobile](#-aperçu-mobile)
- [Démarrage rapide](#-démarrage-rapide)
- [Configuration](#️-configuration)
- [Stack technique](#-stack-technique)
- [Architecture](#-architecture)
- [Historique de conception](#-historique-de-conception)
- [Contribution](#-contribution)
- [Documentation](#-documentation)

---

## 🎯 Présentation

**Budget Familial** est une application de gestion budgétaire pensée pour les couples et familles souhaitant :

- 📊 Suivre leurs **revenus et dépenses** en temps réel
- 💳 Gérer **plusieurs comptes bancaires** (courants, épargne)
- 🔄 Automatiser les **opérations récurrentes** (loyers, salaires, abonnements)
- ⚖️ Calculer l'**équité des contributions** entre membres du foyer
- 📈 Visualiser les **tendances** et **projections** budgétaires
- 🔐 Contrôler les **accès** via whitelist utilisateur

---

## ✨ Fonctionnalités complètes

### 🏠 Vue Accueil

**Vue d'ensemble financière instantanée**

- 💰 **Synthèse patrimoniale** : Total des actifs (comptes courants + épargne), soldes reconstitués à une date donnée
- 🏠 **Budget famille** : Suivi du budget variable du foyer et synthèse simplifiée par membre
- ⏳ **Opérations en attente** : Liste des opérations non encore pointées
- 🐷 **Épargne** : Synthèse, flux entre épargne et compte joint, répartition par catégorie
- 🎯 **Navigation rapide** : Accès direct aux opérations par mois/période (barre de navigation de période partagée entre les vues)

**Indicateurs clés** :

- Solde total du patrimoine
- Soldes par compte (courant / épargne)
- Mouvements mensuels d'épargne
- Budget personnel restant par bénéficiaire

---

### 📱 Aperçu Mobile

L'application est entièrement responsive et conçue comme une PWA (Progressive Web App) : installable sur l'écran d'accueil, elle s'ouvre même hors ligne (l'interface s'affiche, les données nécessitent une connexion).

<p align="center">
  <img src="public/screencapture-mobile.png" width="300" alt="Aperçu Mobile">
</p>

> Captures réalisées avec des valeurs fictives et des noms masqués, avant la version 2.19.0 (l'interface a légèrement évolué depuis). Toute nouvelle capture doit suivre la même règle.

---

### 💳 Vue Soldes

**Suivi en temps réel des comptes bancaires**

- 📊 **Tableau récapitulatif** :
  - Solde actuel par compte
  - Dépenses fixes payées vs à venir
  - Dépenses variables du mois
  - Budget restant disponible
- 🎯 **Distribution budgétaire** :
  - Ratios cibles par compte (ex: 60% Compte 1, 40% Compte 2)
  - Caps de sécurité pour épargne
  - Calculs d'équité entre bénéficiaires
- 💰 **Comptes joints** : Support des comptes partagés
- 🔄 **Actualisation automatique** : Mise à jour après chaque opération pointée

**Fonctionnalités avancées** :

- Modification manuelle des soldes (régularisations)
- Visualisation des écarts budget prévu vs réel
- Suivi des contributions par personne

---

### 📅 Vue Opérations (Échéancier)

**Gestion complète des flux financiers**

#### 🔄 Opérations récurrentes

- **Dépenses fixes** : Loyer, abonnements, assurances
- **Revenus réguliers** : Salaires, allocations, revenus locatifs
- **Configuration** :
  - Montant, catégorie, sous-catégorie
  - Jour du mois d'échéance
  - Bénéficiaire et compte associé
  - Période de validité (date début/fin)
  - Flag "Extra" (hors budget)
  - Flag "Salaire" (exclusion analytique)

#### 💸 Opérations variables

- **Dépenses ponctuelles** : Courses, restaurants, loisirs
- **Revenus exceptionnels** : Remboursements, primes
- **Saisie rapide** :
  - Date, montant, catégorie
  - Libellés suggérés (auto-complétion)
  - Mode "En attente" vs "Pointé"

#### ⭐ Gestion Extra

- **Niveau opération** : Marquer toute l'opération comme "hors budget"
- **Usage simple** : distinguer les opérations standards des opérations hors budget

#### 🔍 Filtres puissants

- **Flux** : Dépenses / Revenus / Tout
- **Source** : Récurrent / Variable / Tout
- **Statut** : En attente / Pointé / Tout
- **Nature** : Standard / Extra / Exclure Extra
- **Transferts** : Inclure / Exclure
- **Salaires** : Inclure / Exclure
- **Comptes** : Filtrage multi-sélection
- **Bénéficiaires** : Filtrage multi-sélection

#### 📊 Modes d'affichage

- **Vue par période** : Semaines ou périodes personnalisées
- **Vue mensuelle** : Tous les flux du mois
- **Tri Manuel (Drag & Drop)** : Réorganisez l'ordre des opérations
- **Tri automatique** : Par date, montant, catégorie, alphabétique
- **Export CSV** : Export des opérations affichées (séparateur `;`, format français)

#### ✅ Pointage des opérations

- **Modification rapide** :
  - Montant réel vs prévu
  - Date effective
  - Compte utilisé
  - Libellé personnalisé
- **Gestion de la waiting list** : Mode "En attente" pour opérations futures
- **Historique** : Conservation des montants d'origine

#### 🔢 Synthèse budgétaire

- **Dépenses fixes** : Payées / À payer / En retard
- **Dépenses variables** : Réelles du mois
- **Revenus** : Réels vs prévus

---

### 🔄 Vue Comptes (Virements)

**Gestion des transferts entre comptes**

#### 💸 Virements internes

- **Création** : Source, destination, montant, libellé, date
- **Suivi mensuel** : Historique complet des mouvements
- **Calcul des soldes** : Impact automatique sur les comptes
- **Motifs récurrents** : Auto-complétion des libellés fréquents

#### 💰 Opérations directes sur épargne

- **Versements** : Intérêts, primes
- **Retraits** : Dépenses exceptionnelles
- **Régularisations** : Ajustements manuels

#### 📊 Indicateurs

- **Total vers épargne** : Somme des virements sortants
- **Total depuis épargne** : Somme des retraits
- **Solde net épargne** : Impact mensuel
- **Historique avec soldes** : Évolution temporelle

#### 🔍 Filtres

- **Type de compte** : Tous / Courants / Épargne / Compte spécifique
- **Motif** : Filtrage par libellé récurrent
- **Filtre intérêts** : Tous / Intérêts uniquement / Sans intérêts

#### 🎯 Tri Manuel (Drag & Drop)

Réorganisez l'ordre d'affichage des virements pour prioriser visuellement.

---

### 📈 Vue Analyses

**Analyses annuelles et par projet**

- 📊 **Analyse mensuelle globale** : Cashflow macro de l'année, salaires inclus
- 💶 **Revenus** : Analyse des revenus non salariaux par période
- 👥 **Bénéficiaires** : Tableau mensuel des revenus et dépenses par membre du foyer, avec export CSV
- 🐷 **Épargne par catégorie** : Mouvements d'épargne ventilés par catégorie
- 🧱 **Coût des projets** : Total des opérations rattachées à chaque projet, avec export CSV
- 🔗 **Navigation** : Un clic sur un montant ouvre les opérations correspondantes, filtres appliqués

Les analyses sont des tableaux et visuels réalisés en composants Tailwind, sans bibliothèque de graphiques.

---

### ⚙️ Vue Réglages (Configuration)

**Centre de paramétrage complet**

#### 🌐 Paramètres Globaux

- **Budget personnel mensuel** : Montant alloué à chaque bénéficiaire personnel, avec report d'un mois sur l'autre
- **Budget variable famille** : Montant mensuel des dépenses variables communes, réparti à parts égales entre les périodes
- **Type de période** :
  - Jours fixes (ex: semaines de 7 jours)
  - Semaines calendaires (lundi-dimanche)
  - Découpage personnalisé (N parts égales)
- **Valeur de période** : Nombre de jours ou de parts
- **Configuration base de données** :
  - Variables d'environnement Supabase (`VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_ANON_KEY`)
  - Statut de configuration détecté automatiquement au démarrage

#### 👥 Membres du Foyer

- **Gestion** : Ajout, modification, suppression
- **Propriétés** :
  - Nom
  - Type : Adulte / Enfant
- **Calculs d'équité** : Les enfants sont exclus automatiquement

#### 💳 Comptes Bancaires

- **Types** :
  - Courants (opérations quotidiennes)
  - Épargne (capitalisation)
  - Virements (techniques)
- **Configuration** :
  - Nom, banque
  - Propriétaire (membre du foyer)
  - Solde initial
  - Mode joint (partagé)

#### 📁 Catégories

- **Hiérarchiques** : Catégorie → Sous-catégories
- **Types** : Dépenses / Revenus
- **Exemples** :
  - Habitation → Loyer, Électricité, Internet
  - Transport → Essence, Assurance, Entretien
  - Salaire → Salaire net, Primes

#### 📋 Libellés Sauvegardés

- **Types** :
  - Opérations courantes (débits/crédits)
  - Virements internes
  - Opérations d'épargne
- **Auto-complétion** : Saisie rapide des libellés fréquents
- **Préréglages** : Catégorie, compte, bénéficiaire, flags "Hors Budget (Extra)" et "Remboursement" mémorisés par libellé
- **Import automatique** : Détection des libellés CB et VIR existants

#### 🧱 Projets

- **Gestion** : Création, renommage, archivage
- **Rattachement** : Une opération peut être liée à un projet (travaux, vacances…)
- **Archivage** : Un projet archivé disparaît des sélecteurs de saisie mais reste visible dans les statistiques et l'historique

#### 🔄 Modèles d'Opérations

- **Dépenses récurrentes** : Configuration complète des charges fixes
- **Revenus récurrents** : Salaires, allocations, revenus réguliers

#### 🛡️ Utilisateurs Autorisés

- **Whitelist** : Liste des emails autorisés à se connecter
- **Demandes en attente** : Validation manuelle des nouveaux utilisateurs
- **Gestion** :
  - Autoriser / Refuser
  - Ajouter des notes
  - Supprimer définitivement
- **Historique** : Date d'ajout, ajouté par, dernière connexion
- **Rôle administrateur** : Seuls les administrateurs modifient les données et réordonnent les listes ; un mode "voir comme non-admin" permet de prévisualiser l'interface d'un membre

#### 🧰 Système

- **Version** : Numéro de version et journal des modifications (lu depuis `CHANGELOG.md`)
- **Connexion base de données** : Statut de la configuration Supabase
- **Stockage local** : Réinitialisation des préférences d'affichage enregistrées dans le navigateur

---

## 🚀 Démarrage rapide

### Prérequis

- **Node.js ≥ 22.22.2** ou **≥ 24.15** (jsdom 31 et Vitest 5 l'exigent pour les tests ; le build seul, avec Vite 8, fonctionne dès Node 20.19) et npm
- Un projet **Supabase** (gratuit) avec le provider **Google** activé
- Optionnel : la **CLI Supabase** installée globalement, pour les scripts `npm run supabase:*`

### Installation locale

```bash
# Cloner le repository
git clone https://github.com/votre-username/family-budget.git
cd family-budget

# Installer les dépendances (les conflits de peer dependencies des plugins ESLint
# sont résolus par la section "overrides" de package.json)
npm install

# Configurer les variables d'environnement
cp default.env.txt .env
# Éditez .env avec vos identifiants Supabase

# Lancer en développement
npm run dev
```

L'application sera accessible sur `http://localhost:3000`. Le serveur n'écoute que sur la machine ; pour tester sur mobile, lancez `npm run dev:lan` (accessible depuis le réseau local, à éviter sur un réseau public).

### Scripts npm

| Script                                                             | Rôle                                                                                                       |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `npm run dev` / `npm run dev:lan`                                  | Serveur de développement Vite (port 3000), local seulement / accessible depuis le réseau local             |
| `npm run build`                                                    | Build de production dans `dist/`                                                                           |
| `npm run preview`                                                  | Sert le build de production en local                                                                       |
| `npm run tsc`                                                      | Vérification TypeScript (`tsc --noEmit`)                                                                   |
| `npm run lint` / `npm run lint:fix`                                | ESLint (zéro warning toléré) / correction automatique                                                      |
| `npm run format` / `npm run format:check`                          | Prettier : formatage / vérification                                                                        |
| `npm test` / `npm run test:watch`                                  | Vitest en une exécution / en mode watch                                                                    |
| `npm run test:coverage`                                            | Tests en une exécution + couverture v8 (lancé par la CI, rapport dans `coverage/`)                         |
| `npm run "check commit"`                                           | Format + lint:fix + tsc + tests (une exécution)                                                            |
| `npm run supabase:check` / `supabase:link` / `supabase:migrations` | Vérifie le projet Supabase lié, le lie, liste les migrations distantes (CLI Supabase requise)              |
| `npm run supabase:push:dry` / `supabase:push`                      | Affiche / applique les migrations en attente sur le projet de production lié (`supabase db push --remote`) |
| `npm run supabase:types`                                           | Régénère `services/database.types.ts` depuis le schéma de production (après chaque migration appliquée)    |

### Déploiement complet

Suivez le guide de déploiement complet : **[startup/README.md](./startup/README.md)**

**Sommaire du guide** :

1. [Configurer Supabase](./startup/deploy_supabase.md) (~15 min)
2. [Déployer sur Vercel](./startup/deploy_vercel.md) (~10 min)

> ℹ️ Le script `database_complete.sql` reproduit le schéma de production et peut être réexécuté sans erreur : voir la section [Base de données](#base-de-données) ci-dessous.

---

## 🛠️ Configuration

### Variables d'environnement

Créez un fichier `.env` à la racine (jamais commité, il est dans `.gitignore`) :

```env
VITE_SUPABASE_PROJECT_ID=votre_project_id
VITE_SUPABASE_ANON_KEY=votre_anon_key
# Optionnel : active les logs de debug même en production
# VITE_ENABLE_DEBUG_LOGS=false
```

**Obtention des identifiants** :

1. Créez un projet sur [supabase.com](https://supabase.com)
2. Allez dans Settings > API
3. Copiez le Project ID et l'anon/public key

L'URL Supabase est construite automatiquement à partir du Project ID. Sur Vercel, déclarez les mêmes variables dans Project Settings > Environment Variables. N'utilisez jamais la clé `service_role` dans cette application.

### Authentification Google OAuth

1. Dans Google Cloud Console, créez un identifiant OAuth 2.0 (application Web) et ajoutez l'URL de callback Supabase comme URI de redirection autorisée : `https://<project-id>.supabase.co/auth/v1/callback`.
2. Dans Supabase > Authentication > Providers, activez **Google** avec le Client ID et le Client Secret.
3. Dans Supabase > Authentication > URL Configuration, renseignez l'URL de l'application (ex. `https://votre-app.vercel.app`) comme **Site URL** et ajoutez-la aux **Redirect URLs**, ainsi que `http://localhost:3000` pour le développement. L'application redirige vers sa propre origine après connexion : il n'y a pas de route `/auth/callback`.
4. Désactivez le provider **Email** si vous ne l'utilisez pas : l'interface ne propose que Google, et laisser l'inscription par email ouverte permettrait de créer un compte avec l'adresse d'un utilisateur autorisé.

**Premier accès** : à la première connexion, l'utilisateur est ajouté à `authorized_users` avec `is_allowed = false` et voit l'écran "Accès refusé". Un administrateur l'approuve dans Réglages > Utilisateurs. Le premier administrateur doit être créé directement en SQL (`is_allowed = true`, `is_admin = true`).

### Base de données

**Initialisation complète** :

```bash
# Via Supabase SQL Editor
# Exécutez le fichier database_complete.sql
```

Le script crée :

- ✅ 14 tables : `people`, `accounts`, `categories`, `sub_categories`, `authorized_users`, `app_settings`, `saved_labels`, `expense_configs`, `income_configs`, `paid_items`, `paid_item_beneficiaries`, `transfers`, `projects`, `operation_reviews`
- ✅ Les index de performance
- ✅ Les politiques Row Level Security (lecture : utilisateurs approuvés, écriture : administrateurs)
- ✅ Contraintes, colonnes de tri manuel (`operations_sorting` / `accounts_sorting` / `transfers_sorting`) et fonction RPC transactionnelle des opérations (`upsert_paid_item_atomic`)

Les évolutions de schéma sont versionnées dans [supabase/migrations/](./supabase/migrations/) (migrations horodatées) et reportées dans `database_complete.sql`. Depuis 2.27.1, ce dossier commence par une migration de référence, [20261221120000_baseline.sql](./supabase/migrations/20261221120000_baseline.sql) : le schéma de production complet, qui permet de reconstruire la base avec les seules migrations (`supabase db reset` en local). Les migrations antérieures, citées ci-dessous, sont archivées dans [supabase/archive/migrations/](./supabase/archive/migrations/).

L'application est **mono-foyer** : toutes les données d'un projet Supabase appartiennent à un seul foyer, et les réglages sont stockés dans une ligne unique `app_settings` (`id = 'global'`).

**Détails** : Voir [startup/database_complete.sql](./startup/database_complete.sql) (commenté)

### 🔐 Sécurité

Depuis la version 2.15.0, la liste blanche et le rôle administrateur sont appliqués **dans la base** par les politiques Row Level Security, et plus seulement dans l'interface :

| Qui                                                 | Lecture des données                      | Écriture des données             |
| --------------------------------------------------- | ---------------------------------------- | -------------------------------- |
| Visiteur non connecté                               | ❌                                       | ❌                               |
| Compte Google non approuvé (en attente)             | ❌ (seulement sa propre demande d'accès) | ❌                               |
| Utilisateur approuvé (`is_allowed`)                 | ✅                                       | ❌                               |
| Administrateur approuvé (`is_allowed` + `is_admin`) | ✅                                       | ✅ (et gestion des utilisateurs) |

- Migration : [supabase/archive/migrations/20261208173704_secure_rls_whitelist.sql](./supabase/archive/migrations/20261208173704_secure_rls_whitelist.sql), également intégrée à `database_complete.sql`.
- **Avant d'appliquer la migration** sur une base existante, vérifiez qu'au moins un compte a `is_allowed = true` et `is_admin = true` : sans administrateur, plus personne ne peut modifier les données.
- Le rôle administrateur se donne en SQL : `UPDATE authorized_users SET is_admin = true WHERE email = '...';`
- Désactivez le provider Email dans Supabase si vous ne l'utilisez pas.

**Soldes des comptes (2.16.0)** : les soldes sont ajustés par la base elle-même (triggers sur `paid_items` et `transfers`), dans la même transaction que l'opération. Le navigateur n'écrit jamais un solde ; une régularisation manuelle passe par la fonction `set_account_balance`, réservée aux administrateurs. Migration : [supabase/archive/migrations/20261208180207_atomic_account_balances.sql](./supabase/archive/migrations/20261208180207_atomic_account_balances.sql), à appliquer avant de déployer la 2.16.0.

**Saisies et accès (2.17.0)** : montants, dates et libellés sont validés dans les formulaires et bornés en base (montant ≤ 1 000 000 €, libellé non vide de 500 caractères au plus) ; la règle pivot de l'épargne (tout virement depuis ou vers l'épargne passe par le compte joint) est aussi appliquée par un trigger. La connexion Google utilise le flux PKCE et l'autorisation est revérifiée au retour sur l'onglet (au plus toutes les 5 minutes). Migration : [supabase/archive/migrations/20261208211040_input_constraints.sql](./supabase/archive/migrations/20261208211040_input_constraints.sql).

**Intégrité (2.18.0)** : les données ne sont chargées qu'après l'autorisation ; un compte ou une personne encore utilisé par une opération, un virement, une ventilation ou une règle ne peut plus être supprimé (l'historique n'est jamais effacé en cascade) ; catégories et sous-catégories sont enregistrées en une seule transaction ; les montants sont arrondis au centime avant écriture. Migration : [supabase/archive/migrations/20261208213138_data_integrity.sql](./supabase/archive/migrations/20261208213138_data_integrity.sql), à appliquer avant de déployer la 2.18.0. Le script `startup/database_complete.sql` reproduit désormais le schéma de production.

**Montants et en-têtes (2.19.0)** : toutes les colonnes de montants sont en `numeric(12,2)` (au centime) ; migration [supabase/archive/migrations/20261208230000_money_two_decimals.sql](./supabase/archive/migrations/20261208230000_money_two_decimals.sql), qui s'arrête sans rien modifier si une valeur a plus de deux décimales. Le fichier [vercel.json](./vercel.json) ajoute une Content Security Policy et des en-têtes de sécurité (anti-iframe, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) ; l'export CSV neutralise les cellules qui commencent par `=`, `+`, `-` ou `@` (injection de formules dans un tableur) ; les vues réservées aux administrateurs ne sont plus accessibles par balayage à un non-administrateur.

Ce qu'il reste à faire (constats de l'audit du 2026-12-23, points en veille, risques acceptés) est dans [AUDIT.md](./AUDIT.md).

---

## 🔧 Stack technique

### Frontend

- **React 19** : Framework UI moderne avec Hooks
- **TypeScript 5.9** : Typage strict pour robustesse maximale
- **Vite 8** : Build tool ultra-rapide (~1s hot reload)
- **Tailwind CSS 4** : Design system utilitaire (plugin `@tailwindcss/vite`, configuration dans `src/index.css` ; Safari 16.4+, Chrome 111+, Firefox 128+)
- **Lucide React** : Bibliothèque d'icônes modernes
- **DnD Kit** : Drag & drop (souris, tactile et clavier)
- **date-fns** : Utilitaires de dates
- **Inter** : police auto-hébergée (`@fontsource/inter`), aucun appel à Google Fonts
- **PWA** : Manifest (icônes PNG et `maskable`) et service worker écrit à la main : l'interface reste disponible hors ligne, les données Supabase ne sont jamais mises en cache

Les visualisations sont réalisées en Tailwind, sans bibliothèque de graphiques.

Les vues autres que le tableau de bord sont chargées à la demande (`React.lazy`) et les dépendances lourdes (React, Supabase, DnD Kit) sont dans des fichiers séparés (groupes `codeSplitting` dans `vite.config.ts`). Les montants s'affichent avec `formatCurrency` ([services/currencyFormat.ts](./services/currencyFormat.ts), format français) ; les dates `YYYY-MM-DD` se lisent avec `parseLocalDate` ([services/dateUtils.ts](./services/dateUtils.ts)), jamais avec `new Date("YYYY-MM-DD")` qui les interprète en UTC.

### Backend & Infrastructure

- **Supabase** : Backend-as-a-Service (PostgreSQL + Auth) ; Supabase Storage n'est pas utilisé
- **PostgreSQL** : Base de données relationnelle, fonction RPC transactionnelle pour le pointage, triggers d'ajustement des soldes
- **Row Level Security** : Activée sur toutes les tables (voir la section Sécurité)
- **Google OAuth** : Authentification via Google Sign-In (flux PKCE)

### Hébergement & CI/CD

- **Vercel** : Déploiement automatique depuis `main` et CDN global
- **GitHub Actions** :
  - `ci.yml` : formatage, TypeScript, lint, tests et build (Node 22) à chaque push / pull request sur `main`
  - `release.yml` : après une CI réussie sur `main`, crée le tag `vX.Y.Z` et la release GitHub à partir du `CHANGELOG.md` quand la version change

### Outils de développement

- **ESLint** : Linter JavaScript/TypeScript, configuration flat native (typescript-eslint, React, React Hooks, jsx-a11y pour l'accessibilité), appliqué aussi aux tests
- **Prettier** : Formatage du code
- **Vitest** + **Testing Library 16** + **jsdom** : Tests unitaires et de hooks (Vitest réutilise la config Vite, l'alias `@/` fonctionne dans les tests)
- **CLI Supabase** : Vérification du projet lié et des migrations

### Gestion d'erreurs

- **ErrorContext** : State management global des erreurs
- **ErrorDisplay** : Composant réutilisable pour UI unifiée
- **ErrorModal** : Modal overlay pour les erreurs signalées par `showError`
- **ErrorBoundary** : une frontière par vue (la vue fautive est remplacée par une modale d'erreur) + une frontière racine
- **Actions sans exception** : chaque action de `useBudget` renvoie un `ActionResult` et affiche elle-même son erreur (voir [Architecture](#-architecture))

---

## 🤖 AI Readiness Score

**Score global : 8/10**

### 📊 Détail de l’évaluation

- 🧱 Structuration des données (LLM-ready) : 8.5/10
- 🧩 Séparation des responsabilités : 9/10
- 🔌 Compatibilité API / tool calling : 7.5/10
- 🤖 Intégration IA native actuelle : 6/10
- 📚 Extensibilité vers RAG / agents : 8/10

### 🎯 Conclusion

Architecture solide et déjà adaptée à une intégration d’une couche IA (LLM / RAG / agents). Le projet est un bon candidat pour évolution vers assistant financier intelligent.

## 🏗️ Architecture

### Atomic Design

```
components/
├── ui/
│   ├── atoms/          # Primitives (ClickableAmount, ConfirmModal, FormField, SearchBar, StatCard…)
│   ├── molecules/      # Composants composés (FilterBar, MonthNavigator, PeriodNavigationBar, DataList…)
│   ├── keyboard.ts     # onActivationKey : Entrée / Espace sur les éléments cliquables non natifs
│   └── *.tsx           # Modal, Card, Toast, ErrorDisplay, ErrorModal…
├── features/           # Vues métier
│   ├── Dashboard/
│   ├── Operations/
│   ├── Balances/
│   ├── Transfers/
│   ├── Analytics/
│   ├── Configuration/
│   │   └── components/
│   │       ├── molecules/   # Cartes de réglages (période, budget, version…)
│   │       └── organisms/   # Gestionnaires complets (CategoryManager, PeopleManager, ProjectManager…)
│   └── Auth/           # Connexion et accès refusé
├── Layout/             # Header, menu utilisateur
└── ErrorBoundary.tsx
```

L'application n'a pas de routeur : `App.tsx` vérifie la configuration, l'authentification et l'autorisation, puis affiche la vue courante (navigation par onglets et par balayage sur mobile). Les vues Comptes, Analyses et Réglages sont réservées aux administrateurs (`ADMIN_ONLY_VIEWS` dans `constants/navigation.ts`) ; chaque vue est chargée à la demande et entourée de sa propre `ErrorBoundary`.

### Hooks métier

```
hooks/
├── useBudget.ts        # Hub central des données (single source of truth)
├── budget/             # useBudgetActions (CRUD + rechargement), useBudgetBalances (calcul des variations, affichage optimiste), actionResult (contrat ActionResult)
├── ui/                 # useDialog : rôle dialog, piège du focus, Échap, retour du focus (Modal, ConfirmModal, ErrorDisplay)
├── usePlanner.ts       # Génération des instances mensuelles
├── usePlannerUI.ts     # État UI des Opérations (recherche, modales de pointage)
├── useAuth.ts          # Authentification Supabase
├── useAuthorization.ts # Whitelist utilisateur
├── useAppNavigation.ts # Vue courante et navigation par balayage, limitées aux vues autorisées (constants/navigation.ts)
├── useCsvExport.ts     # Export CSV (cellules échappées contre l'injection de formules)
├── accounts/ balances/ dashboard/ filterBar/ operations/ sorting/ transactions/ transfers/
│                       # Hooks par domaine (données dérivées, filtres, tris, formulaires)
contexts/               # AdminViewContext, BudgetActionsContext, ErrorContext, PeriodNavigationContext
```

### Services

```
services/
├── api.ts              # Chargement des données (READ)
├── apiCrud.ts          # Opérations CRUD (CREATE/UPDATE/DELETE) et appels RPC
├── apiMappers.ts       # Conversion DB ↔ App (snake_case ↔ camelCase)
├── database.types.ts   # Types générés depuis le schéma (npm run supabase:types, ne pas modifier)
├── supabaseSchema.ts   # Corrections des limites du générateur (arguments nullables, RPC récentes)
├── dbTypes.ts          # Types des lignes lues (snake_case), dérivés des types générés
├── financeUtils.ts     # Règles de calcul partagées (exclusions, extra/standard, parts bénéficiaires, centimes)
├── dateUtils.ts        # Date du jour en heure locale (toLocalISODate), lecture locale des dates YYYY-MM-DD (parseLocalDate)
├── currencyFormat.ts   # formatCurrency : affichage des montants au format français
├── validation.ts       # Validation des saisies (montant, date, libellé)
├── transferRules.ts    # Règle pivot de l'épargne pour les virements
├── avatarUtils.ts      # Filtrage des URL d'avatar
├── changelogParser.ts  # Lecture du CHANGELOG pour l'écran Système
├── supabase.ts         # Client Supabase typé
├── logger.ts           # Logs développement
└── errorFormatter.ts   # Messages d'erreur utilisateur
```

### Gestion d'erreurs

#### Architecture unifiée

**Système global avec design élégant pour toutes les erreurs applicatives.**

```
Erreurs applicatives
        ↓
┌──────────────────────────┬──────────────────────────┐
│  Actions de useBudget    │  Erreurs de rendu        │
│  (ActionResult, jamais   │  ErrorBoundary par vue   │
│   d'exception)           │  + ErrorBoundary racine  │
└────────────┬─────────────┴────────────┬─────────────┘
             ↓                          ↓
  showError() → ErrorContext     ErrorDisplay
             ↓                   (modale si la vue a planté,
        ErrorModal                plein écran sinon)
```

**Composants clés** :

- **ErrorContext** : état global des erreurs (hook `useError`)
- **ErrorDisplay** : composant réutilisable avec design unifié
- **ErrorModal** : modale pour les erreurs signalées par `showError`
- **ErrorBoundary** : chaque vue est entourée de sa propre frontière (`key` = vue courante) ; une vue qui plante affiche l'erreur en modale, et « Fermer » ramène au tableau de bord sans perdre le reste de l'application. Une frontière racine dans `index.tsx` couvre le reste.

**Contrat des actions (2.19.0)** : `useBudget(showError)` reçoit la fonction de signalement. Chaque action (`actions.*`) renvoie un `ActionResult` (`{ ok: true, data }` ou `{ ok: false, error }`, [hooks/budget/actionResult.ts](./hooks/budget/actionResult.ts)) et ne lève jamais d'exception : en cas d'échec, l'erreur est déjà affichée dans la modale avec un contexte en français et un message lisible (contraintes de base expliquées par `services/errorFormatter.ts`). L'écran d'erreur global n'apparaît que si le premier chargement échoue ; un rechargement silencieux qui échoue est signalé dans la modale.

**Pattern standard** :

```typescript
const handleDelete = async (id: string) => {
  const result = await actions.deleteTransfer(id);
  if (!result.ok) return; // erreur déjà affichée, on garde le formulaire ouvert
  onClose();
};
```

Pour une erreur qui ne vient pas d'une action (lecture d'un fichier importé, presse-papiers…), utilisez `useError().showError(err, "Contexte descriptif")` dans un `try/catch`.

**Design unifié** :

- Header gradient rose-50 to orange-50
- Stack trace pliable avec chevrons
- Contexte coloré (blue pour info, rose pour erreur)
- Actions : Fermer, Rafraîchir, Retour accueil

### Concepts clés

#### Configs vs Instances

- **Configs** : Règles récurrentes stockées en DB (loyer, salaire)
- **Instances** : Opérations mensuelles générées dynamiquement
- **PaidItems** : Pointages et ajustements des instances

**Exemple** :

```typescript
// Config (règle permanente)
const loyer: ExpenseConfig = {
  id: "exp_001",
  label: "Loyer appartement",
  amount: 800,
  dayOfMonth: 5,
  // ...
};

// Instance générée pour janvier 2026
const instanceId = "exp_001-2026-01"; // Format : configId-YYYY-MM
```

#### Mapping Base de Données

- **Convention stricte** : `snake_case` (DB) → `camelCase` (TypeScript)
- **Mappers obligatoires** : Jamais d'accès direct aux noms DB
- **Type safety** : Types DB séparés des types App

```typescript
// ❌ Mauvais
const name = dbRecord.owner_id;

// ✅ Correct
const account = mapDbAccount(dbRecord);
const name = account.ownerId;
```

#### Hub Central (useBudget)

- **Unique point d'entrée** pour les données
- **Actions centralisées** : CRUD via `actions.*`
- **Mise à jour automatique** : Recharge après modification

```typescript
// Seul App.tsx appelle useBudget() : chaque appel recharge toutes les tables.
// Les composants reçoivent les données par props et lisent les actions dans le contexte,
// sans jamais appeler Supabase directement.
const actions = useBudgetActionsContext();

// Créer un compte : l'action ne lève pas d'erreur, elle la signale et renvoie un résultat
const result = await actions.upsertAccount(newAccount);
if (result.ok) closeForm();
// → useBudget recharge automatiquement les données
```

---

## 🤖 Historique de conception

**Phase 1 : Développement initial (décembre 2025 - 6 janvier 2026)**

Conception et aide au développement réalisées via l'interface **Google AI Studio**.

**Phase 2 : Migration vers GitHub Copilot (depuis le 6 janvier 2026)**

À partir du commit **"feat(auth): Implement user authentication and login flow"**, migration de l'environnement de travail vers **VS Code**, utilisant :

- **GitHub Copilot Pro (VS Code)** : assistance principale au développement, avec sélection de modèles selon les besoins et les coûts : GPT-5.3-Codex, Claude Sonnet 4.6, Gemini 3 Flash, GPT-5.4, GPT-5.4 mini, GPT-5 mini
- **OpenAI Codex (VS Code)** : utilisation avec GPT-5.5 via forfait gratuit pour génération et refactorisation de code
- **Claude (Anthropic)** : utilisation de Sonnet 4.6 via forfait gratuit pour raisonnement, architecture et refactorisation complexe
- **Gemini (Google)** : utilisation de Gemini 3.5 Flash et 3.1 Pro via forfait gratuit pour assistance alternative et vérification de solutions

Cette approche hybride combine plusieurs environnements IA afin d’optimiser la qualité du code, la rapidité de développement et la diversité des suggestions.

---

## 🤝 Contribution

### Conventions de code

- **Atomic Design** : Organisation stricte des composants
- **TypeScript strict** : Aucun `any` toléré
- **No direct DB access** : Toutes les opérations via `useBudget`
- **Mappers obligatoires** : Conversion DB ↔ App systématique

### Git Workflow

```bash
# Créer une branche feature
git checkout -b feature/nouvelle-fonction

# Commiter avec message descriptif
git commit -m "feat(operations): Ajouter filtre par bénéficiaire"

# Pusher et ouvrir une Pull Request
git push -u origin feature/nouvelle-fonction
```

### Tests

Les tests Vitest se trouvent dans `tests/` (environnement jsdom). Ils couvrent les règles de calcul (`financeUtils`, budgets, écarts, enveloppe famille, montants au centime), les variations de solde et les soldes à date, les filtres des opérations (dont le filtre actif mais vide), la règle pivot de l'épargne, les mappers, les appels RPC, l'autorisation, la validation des saisies, les rechargements concurrents, le contrat d'erreur des actions, la navigation selon les droits, l'accessibilité des modales, l'export CSV, le formatage monétaire et les dates locales. Des seuils de couverture sont fixés dans `vitest.config.ts` pour les fichiers les plus sensibles.

```bash
# Tous les tests, une seule exécution
npm test

# Avec la couverture (comme la CI)
npm run test:coverage

# Un fichier / un test
npx vitest run tests/usePlanner.test.ts
npx vitest run -t "nom du test"

# Vérifications exécutées par la CI
npm run format:check && npm run tsc && npm run lint && npm run test:coverage && npm run build

# Build de production
npm run build
npm run preview
```

---

## 📚 Documentation

### Guides principaux

- **[CHANGELOG.md](./CHANGELOG.md)** : Historique complet des versions
- **[startup/README.md](./startup/README.md)** : Guide de déploiement
- **[startup/deploy_supabase.md](./startup/deploy_supabase.md)** : Configuration Supabase
- **[startup/deploy_vercel.md](./startup/deploy_vercel.md)** : Déploiement Vercel

### Documentation technique

- **[.github/copilot-instructions.md](./.github/copilot-instructions.md)** : Guide complet pour développeurs (includes système Extra)
- **[startup/database_complete.sql](./startup/database_complete.sql)** : Schéma PostgreSQL avec commentaires

---

## 🙏 Remerciements

- **Supabase** pour le backend gratuit
- **Vercel** pour l'hébergement
- **Google AI Studio** pour l'assistance initiale au développement
- **GitHub Copilot** et **Claude 3.5 Sonnet** pour l'assistance continue

---

**Fait avec ❤️ pour une gestion budgétaire sereine**

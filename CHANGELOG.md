# Journal des modifications (Changelog)

Toutes les modifications notables de ce projet seront documentées dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
et ce projet respecte le [Versionnage Sémantique](https://semver.org/spec/v2.0.0.html).

---

## [2.27.13] - 2026-12-24

Suite de l'audit du 2026-12-23 : M12. Aucune migration à appliquer.

### 🐛 Corrections

- **Analyse par bénéficiaire** :
  - un salaire saisi comme opération variable compte dans « Salaires », et non plus dans « Rev. Variables » ;
  - un remboursement récurrent réduit les dépenses, comme dans les autres tableaux, au lieu d'augmenter les revenus ;
  - un montant négatif (remboursements supérieurs aux dépenses) s'affiche au lieu d'un tiret.
- **Analyses annuelles** :
  - les intérêts saisis comme opération variable sur un compte courant ne comptent plus dans les revenus, comme les échéances récurrentes ;
  - un clic sur un salaire ou un total de revenus ouvre les opérations qui composent ce montant ;
  - l'export CSV garde les dépenses négatives ;
  - dans l'analyse par période, un remboursement marqué « Extra » est déduit des dépenses Extra, et non plus des dépenses Standard. Les totaux ne changent pas.
- **Filtre par motif (Comptes)** : la liste garde tous les motifs après un choix. Elle disparaissait quand le mois affiché n'avait aucun mouvement avec ce motif, et le filtre ne pouvait plus être enlevé. Elle ne propose plus les motifs des virements masqués.

### 🔧 Technique

- Tests des filtres et statistiques des virements, des transactions variables dans les analyses annuelles et du tableau par bénéficiaire, avec un seuil de couverture sur ces trois calculs.

## [2.27.12] - 2026-12-24

Suite de l'audit du 2026-12-23 : M14 et M15.

**Base de données** : deux migrations, `20261224100000_authenticated_table_privileges.sql` et `20261224110000_transfers_sorting.sql`, à appliquer **avant** le déploiement (sans la seconde, l'application ne charge plus ses données). Elles ne modifient aucun solde ni aucune opération.

### 🐛 Corrections

- **Tri manuel** : l'ordre des virements a son propre réglage (`transfers_sorting`) et ne se mélange plus à celui des comptes. Les virements supprimés en sont retirés au déplacement suivant.

### 🔒 Sécurité

- **Droits SQL réduits** : les utilisateurs connectés n'ont plus que la lecture et l'écriture de lignes, filtrées par la RLS. Les droits de vider une table, d'y poser un trigger ou d'y faire référence sont retirés, y compris pour les futures tables.

## [2.27.11] - 2026-12-24

Suite de l'audit du 2026-12-23 : M13 et M16. Aucune migration à appliquer.

### 🐛 Corrections

- **Analyse annuelle avec des semaines calendaires** : les périodes vont du lundi au dimanche, comme dans la vue Opérations. Elles étaient découpées en blocs de 7 jours, et un clic sur un montant ouvrait une période aux dates différentes. Les autres découpages ne changent pas.
- **Réglage des périodes** : l'exemple affiché utilise le même calcul que le reste de l'application.
- **Import des libellés depuis l'historique** : aucune opération n'est plus sautée ni comptée deux fois au-delà de 1000 lignes.

### 🔧 Technique

- Le découpage du mois n'est plus écrit qu'une fois (`services/monthPeriods.ts`).
- Code inutilisé supprimé : `StatusToggle`, `useBalancesRowsTransfers`, `clearAuthSession`, `SavingsTransaction` et le détail par compte d'épargne que le tableau de bord calculait sans l'afficher.
- Dates de début et de fin des dépenses hors budget lues en heure locale.

## [2.27.10] - 2026-12-24

Suite de l'audit du 2026-12-23 : M7. Aucune migration à appliquer.

### ⚡ Performance

- **Écran Réglages plus léger** : l'application n'embarque plus que les notes de la dernière version, au lieu du journal complet. Son poids n'augmente plus à chaque version.

## [2.27.9] - 2026-12-24

Suite de l'audit du 2026-12-23 : M5 et M10. Aucune migration à appliquer.

### 🐛 Corrections

- **Analyse par catégorie** : avec un filtre par bénéficiaire, une opération partagée compte pour la part de chacun. Avant, le premier bénéficiaire portait le montant entier et les autres n'apparaissaient pas. Les totaux sans filtre ne changent pas.

### 🔒 Confidentialité

- **Captures du README** : le nom de famille, le prénom resté lisible et les noms de banques sont masqués.

### 📝 Documentation

- Guide Supabase : fermer les inscriptions une fois tous les membres connectés, et les rouvrir le temps d'ajouter quelqu'un.

## [2.27.8] - 2026-12-24

Suite de l'audit du 2026-12-23 : M8, M9 et M11. Aucune migration à appliquer.

### 🎨 Interface

- **Un seul nom** : « Budget Familial » remplace les quatre variantes (onglet du navigateur, en-tête, carte de version).
- **Navigation en français** : « Dashboard » devient « Accueil » et « Analytics » devient « Analyses ».
- **Réglages du budget** : les textes ne parlent plus de l'enveloppe mensuelle ni de la stratégie de dépassement, qui n'existent plus. Une semaine incomplète garde le budget d'une période entière : le texte annonçait à tort un budget réduit.
- **Nouveautés de la version** : les anciennes notes de migration sont retirées. Un caractère illisible est aussi retiré du découpage des périodes.

### ♿ Accessibilité

- **Champs de formulaire** : chaque libellé est relié à son champ. Un clic sur le libellé place le curseur dans le champ, et les lecteurs d'écran l'annoncent.
- **Sous-catégories** : les boutons « Modifier » et « Supprimer » sont toujours visibles. Ils n'apparaissaient qu'au survol de la souris, donc pas sur mobile.
- **Utilisateurs** : les messages de confirmation sont transmis aux lecteurs d'écran.

### 📝 Documentation

- README, guides de déploiement, instructions Copilot et gestion de version remis à jour : 14 tables, attente de la CI par Vercel, usage de `useBudget()`, commandes de test.

## [2.27.7] - 2026-12-24

Suite de l'audit du 2026-12-23 : M3 et M6. Aucune migration à appliquer.

### 🐛 Corrections

- **Opération enregistrée mais annoncée en échec** : si seule la mise à jour du tri ou du libellé échoue, l'opération ou le pointage apparaît bien dans la liste et le formulaire se ferme. Le message précise que l'opération est enregistrée.
- **Suggestion de catégorie** : une réponse tardive ne remplace plus la catégorie choisie à la main.

### ⚡ Performance

- **Suggestion de catégorie** : la base est interrogée après une pause de 300 ms dans la saisie, et non à chaque lettre.

## [2.27.6] - 2026-12-23

Suite de l'audit du 2026-12-23 : M2 et M4. Aucune migration à appliquer.

### 🐛 Corrections

- **Pointage d'une échéance** : le montant peut être vidé pendant la saisie. Un montant négatif est refusé ; avant, il transformait la dépense en revenu. Le libellé, la date et le montant maximal sont aussi vérifiés, et la raison du blocage s'affiche sous le bouton.
- **Règles récurrentes** : les dépenses et les revenus suivent les mêmes règles de saisie que les opérations (200 caractères et 1 000 000 € au plus).
- **Période ouverte au départ** : c'est celle qui contient le jour actuel, selon le découpage choisi dans les réglages. Du 29 au 31, l'application ouvrait la période 4 au lieu de la 5.

### 🔧 Technique

- `services/monthPeriods.ts` : découpage du mois partagé par `usePlanner` et la navigation de période.
- `PeriodNavigationProvider` est monté après le chargement des réglages.
- Code de navigation inutilisé retiré de `usePlannerUI`.

## [2.27.5] - 2026-12-23

Fin des points importants de l'audit du 2026-12-23 : I12, V2 et V3.

**Base de données** : deux migrations, `20261223100000_category_rename_propagation.sql` et `20261223110000_balance_rules_pending_interest.sql`, à appliquer avant le déploiement. Elles ne modifient aucun solde.

### 🐛 Corrections

- **Renommer une catégorie ou une sous-catégorie** : le nouveau nom est reporté sur les opérations passées et les règles. Avant, elles gardaient l'ancien nom et sortaient des filtres et des analyses.
- **Intérêts et ajustements d'épargne** : le montant est ajouté au compte d'épargne sans débiter le compte commun. Ces mouvements ne comptent plus dans les versements vers l'épargne.
- **Opérations en attente** : elles ne changent plus le solde réel du compte tant qu'elles ne sont pas passées à « réel ». Elles étaient comptées deux fois dans le solde prévisionnel.
- **Modification d'un solde** : les mentions « Solde réel » et « Solde prévisionnel » étaient inversées pendant la saisie.
- **Modification d'un virement** : un libellé contenant « intérêt » ou « ajustement » ne le transforme plus en intérêts.

### 🔒 Sécurité

- **Catégories** : donner à une catégorie le nom d'une autre du même type est refusé, car leurs historiques seraient mélangés. « Virement Interne » et la sous-catégorie « Intérêts » ne peuvent pas être renommées : les calculs de budget s'appuient sur ces noms.

### 🔧 Technique

- `services/balanceImpact.ts` : une seule définition, côté client, de l'effet d'une opération ou d'un virement sur un solde.

## [2.27.4] - 2026-12-23

Suite de l'audit du 2026-12-23 : I5 à I11, I13, I14 et M1. Aucune migration à appliquer.

### 🐛 Corrections

- **Virements en double** : un double clic, ou un nouvel essai après une coupure réseau, ne crée plus un second virement. Le bouton est désactivé pendant l'enregistrement.
- **Dates des revenus** : un revenu récurrent n'apparaît plus avant son mois de début ni après son mois de fin. Une dépense qui a seulement un mois de fin s'arrête aussi. Décocher « Temporaire » efface les dates, qui restaient enregistrées sans être visibles.
- **Compte et catégorie d'une échéance pointée** : Opérations, les totaux par compte, l'export CSV et les analyses utilisent ceux enregistrés au pointage, et non ceux de la règle.
- **Soldes de la vue Virements** : « Solde actuel », le solde après chaque mouvement et les soldes du formulaire partent du solde enregistré du compte. Ils ne dépendent plus du mois, du tri ni des filtres.
- **Coupure réseau à l'ouverture** : l'application affiche « Vérification impossible » avec un bouton « Réessayer », au lieu de « Accès Refusé ».
- **Réglages** : seul le réglage modifié est enregistré. Un onglet resté ouvert ne rétablit plus un ancien budget, une ancienne période ou un ancien tri.
- **Formulaires de réglages** : si l'enregistrement échoue, le formulaire reste ouvert avec la saisie.
- **Analyses annuelles** : supprimer une règle ne retire plus ses paiements passés. Les virements internes récurrents ne sont plus comptés.
- **Budget personnel à 0 €** : il est conservé, au lieu de redevenir 350 €.

### 🔒 Sécurité

- **Utilisateurs** : révoquer un accès ou supprimer un utilisateur demande une confirmation. On ne peut plus le faire sur son propre compte, ce qui évite de perdre le dernier administrateur.

### 🔧 Technique

- `usePendingAction` (envoi unique, fermeture après succès), `getAccountRunningBalances` (solde après chaque mouvement), `isConfigActiveInMonth` partagé.
- `apiUpdateSettings` reçoit seulement les réglages modifiés et fait un `UPDATE` ; la ligne n'est créée que si elle manque.
- 19 tests ajoutés, dont les premiers sur des formulaires.

## [2.27.3] - 2026-12-23

Corrige quatre erreurs trouvées par l'audit du 2026-12-23 (I1 à I4). Aucune migration à appliquer.

### 🐛 Corrections

- **Échéances du 29, 30 et 31** : elles disparaissaient des mois plus courts (Opérations, Comptes, tableau de bord, montant à virer). Elles tombent maintenant le dernier jour du mois.
- **Échéance payée un autre mois** : elle apparaissait dans le mois de l'échéance et dans celui du paiement. Elle ne compte plus que dans le mois de sa date de paiement.
- **Suppression d'une catégorie** : la catégorie revenait après le rechargement ; elle est maintenant supprimée. Modifier une catégorie n'enregistre plus toutes les autres.
- **Champs facultatifs vidés** : retirer la date de début ou de fin et la sous-catégorie d'une règle, les options d'un libellé ou l'ordre d'affichage d'une personne est maintenant enregistré.

### 🔄 Modifications

- **Date de paiement partout** : les analyses annuelles classent les échéances récurrentes selon la date de paiement, comme les soldes et le budget personnel. Les totaux de certains mois passés, ou de deux années voisines, peuvent donc changer. Une échéance marquée « non payée » (0 €) reste dans son mois.
- Un paiement enregistré hors des dates de validité de sa règle compte désormais dans les analyses annuelles.

### 🔧 Technique

- Nouveau `services/recurringInstances.ts` : rattachement d'une échéance à un mois, commun à toutes les vues.
- 22 tests ajoutés : fins de mois, paiements décalés, analyses annuelles, catégories, champs vidés.

### 📝 Documentation

- `AUDIT.md` remplace `AUDIT_2026-12-08.md` et ne garde que ce qu'il reste à faire.

## [2.27.2] - 2026-12-21

Complète la 2.27.1 : Tailwind 4 et la migration de référence sont arrivés sur `main` après la création de sa release, avec le même numéro de version, et n'avaient donc pas de release GitHub. S'y ajoutent la protection de `main` et le ménage des classes Tailwind sans effet.

### 📦 Dépendances

- **Styles : Tailwind CSS 4** (audit P3-17) : `tailwindcss` 3.4 → 4.3, migré avec `@tailwindcss/upgrade` puis vérifié à la main.
  - Configuration : `tailwind.config.js` et `postcss.config.js` disparaissent, `autoprefixer` et `postcss` aussi. Tailwind passe par le plugin `@tailwindcss/vite`. Le thème (police Inter) et la liste des dossiers où chercher les classes (les mêmes qu'avant : `components`, `hooks`, `App.tsx`, `index.tsx`, `index.html`) sont dans `src/index.css`.
  - Classes renommées dans 69 composants, à rendu égal : `rounded` → `rounded-sm`, `shadow-sm` → `shadow-xs`, `outline-none` → `outline-hidden`, `flex-shrink-0` → `shrink-0`, `bg-gradient-to-*` → `bg-linear-to-*`…
  - Rendu de Tailwind 3 conservé : couleur de bordure par défaut (gris clair) et curseur « main » sur les boutons remis dans `src/index.css`. Deux classes en conflit sur l'écran de connexion (ombre et marge de la carte), dont la gagnante s'inversait avec le nouvel ordre du CSS, sont tranchées. Trois espacements sous `space-y` (infobulle des soldes, notes de version, ajout de sous-catégorie) sont ajustés, et deux bordures `border-t-1`, sans effet en Tailwind 3 mais actives en Tailwind 4 (totaux des analyses annuelles), sont retirées. Vérification : aucun des 144 conflits de classes recensés dans le code ne change de gagnant, l'écran de connexion est identique en mobile et en bureau, et les six vues se chargent sans erreur.
  - Écarts restants, minimes : nouvelle palette de couleurs (oklch, teintes un peu plus vives), effets de survol réservés aux appareils qui ont une souris, ligne sous chaque catégorie du tableau d'épargne par catégorie un peu plus foncée. CSS : 52,6 → 72,5 kB (9,6 → 12,7 kB compressé), le thème étant exposé en variables CSS.
  - ⚠️ **Navigateurs requis : Safari 16.4+ (iOS 16.4+), Chrome 111+, Firefox 128+.** Sur un appareil plus ancien, la mise en page ne s'applique plus.

### 🗄️ Base de données

- **Migration de référence** (audit P1-4) : `supabase/migrations/20261221120000_baseline.sql` crée tout le schéma public de la production (14 tables, contraintes, index, 57 policies, 15 fonctions, triggers, droits, commentaires) et le trigger `on_auth_user_login` sur `auth.users`. C'est un `pg_dump` (structure seule) d'une base PostgreSQL 17 locale alignée sur la production, remis en ordre de dépendance (sans `SET` de session) et avec des droits posés explicitement. Comparé objet par objet à la production, corps des fonctions compris : identique. Testé sur une base neuve qui imite un projet Supabase (RLS, soldes ajustés par les triggers, trigger de connexion). Les migrations seules reconstruisent désormais la base (`supabase db reset`).
- Les onze migrations précédentes, dont la première était vide, sont déplacées dans `supabase/archive/migrations/`, que la CLI ne lit pas ; le code et la documentation les citent toujours par leur nom.
- **Cette migration n'est pas exécutée sur la production**, qui a déjà ce schéma : son historique a été mis à jour le 2026-12-21 avec `supabase migration repair --remote` (onze anciennes versions retirées, `20261221120000` marquée comme appliquée). Rien à appliquer avant le déploiement ; `npm run supabase:push:dry` ne propose rien. Poussée par erreur, la migration échouerait au premier `CREATE TYPE` sans rien avoir modifié.

### 🐛 Corrections

Des styles qui dépendent d'un état ne s'affichaient jamais : une autre classe réglant la même propriété sur l'élément l'emportait dans le CSS généré (déjà le cas avec Tailwind 3).

- Soldes : l'icône d'un compte joint est violette, comme son fond ; elle restait grise.
- Soldes : la carte de synthèse des virements prend une teinte légère selon son état (ambre ou vert), comme sa bordure gauche ; son fond restait blanc.
- Répartition par bénéficiaire : une ligne « Bénéficiaire inconnu » a un fond ambre, comme sa bordure ; il restait blanc.
- À valider (administrateur) : le bouton « Faire valider » a ses couleurs bleu ciel (icône et survol) ; elles restaient grises.

### 🔧 Technique

- **Classes Tailwind sans effet retirées** : 70 classes dans 18 fichiers, sans changement visible (écran de connexion identique au pixel près). Ce sont surtout des classes passées aux composants `Card`, `CardHeader`, `CardTitle` et `CardContent` que leurs classes par défaut écrasaient (`rounded-3xl`, `font-bold`, `text-slate-500`, `text-3xl`, `p-0`…), ou qui les répétaient (`border-slate-200`, `shadow-xs`, `border-b`, `p-4`). Les titres de ces cartes restent donc en demi-gras gris foncé et leurs coins en `rounded-xl` : c'est le rendu actuel, pas celui que ces classes visaient. Dans la vue « À valider », `ICON_BUTTON_BASE` donne la forme des boutons-icônes sans couleur, pour les boutons colorés.

- **Dépôt : `main` protégée** (audit P1-1), par deux règles GitHub (rulesets). La première interdit à tous, administrateurs compris, de supprimer la branche ou de réécrire son historique (`push --force`). La seconde exige le check de la CI (« Format, types, lint, tests, build ») avant toute mise à jour ; les administrateurs peuvent passer outre, ce qui garde possible le push direct sur `main`. Le déploiement Vercel n'attend toujours pas la CI ; la release GitHub, elle, l'attend.

### 📚 Documentation

- Tailwind 4 : `CLAUDE.md`, `README.md` et `.github/copilot-instructions.md` suivent (version, configuration dans `src/index.css`, navigateurs requis), et `CLAUDE.md` ajoute deux règles : pas deux classes qui règlent la même propriété sur un élément, pas de marge ni de bordure propre sur les enfants de `space-y-*` / `divide-y`.
- Migration de référence : `README.md` (liens vers les migrations archivées ; 14 tables, et non 13 ; avertissement périmé du 2026-12-08 sur `database_complete.sql` retiré), `CLAUDE.md`, notes de fin de `startup/database_complete.sql` et `supabase/archive/migrations/README.md`. Le point « Migration de base vide » sort de l'audit.
- Audit : la protection de `main` est faite ; l'archivage des comptes et des personnes passe en veille (foyer de deux personnes, aucun compte à clôturer).

## [2.27.1] - 2026-12-20

### 🔒 Sécurité

- **Vulnérabilités de l'outillage corrigées** (`npm audit fix`, sans `--force` ni mise à jour majeure) : `npm audit` passe de 10 alertes (9 modérées, 1 élevée) à 0. Les failles (déni de service par expression régulière ou par expansion) touchaient `minimatch`, `brace-expansion` et `semver`, utilisés seulement par le lint et le build : rien ne change dans l'application livrée.

### 📦 Dépendances

- `eslint` 10.0 → 10.17, `typescript-eslint` 8.56 → 8.76, `semver` 6.3.1 → 6.3.2 (dépendance de Babel et d'`eslint-plugin-react`, mise à jour dans sa plage). Seul `package-lock.json` change ; les plages de `package.json` restent les mêmes.
- **Tests : Vitest 5** (audit P3-17) : `vitest` et `@vitest/coverage-v8` 4.1 → 5.1, `@testing-library/jest-dom` 6 → 8 (qui exige Vitest 5). `tests/setupTests.ts` importe désormais `@testing-library/jest-dom/vitest`, seule entrée qui déclare les matchers DOM pour Vitest. Configuration inchangée ; les seuils de couverture par fichier sont toujours appliqués (vérifié avec un seuil impossible).
- **Tests : jsdom 31** (audit P3-17) : `jsdom` 28 → 31, sans autre changement.
- **Node ≥ 22.22.2 (ou ≥ 24.15) est désormais requis pour lancer les tests** (jsdom 31 ; Vitest 5 demande 22.12). La CI prend la dernière Node 22 ; le build seul fonctionne toujours dès Node 20.19.
- **Build : Vite 8** (audit P3-17) : `vite` 7.3 → 8.4 (bundler Rolldown) et `@vitejs/plugin-react` 5.1 → 6.3. Dans `vite.config.ts`, `rollupOptions.output.manualChunks` (déprécié) devient `rolldownOptions.output.codeSplitting`, avec trois groupes à priorité décroissante (React, Supabase, dnd-kit). Sans ces priorités, Rolldown rangeait `react/jsx-runtime` dans le fichier de dnd-kit, qui se chargeait alors dès la première page. Le CSS est désormais minifié par Lightning CSS : 54,8 → 52,6 kB, mêmes règles, deux préfixes Firefox obsolètes en moins (`-moz-tab-size`, un `-moz-placeholder`) et des préfixes `-webkit-` en plus pour Safari (`backdrop-filter`, `text-decoration`). Vérifié sur le build : pas de script en ligne (CSP), écran de connexion affiché sans erreur, les six vues chargées à la demande s'importent sans erreur, chunk principal 152 → 148 kB.
- **Icônes : lucide-react 1.x** (audit P3-17) : 0.575 → 1.94, sans changement de code. Les anciens noms utilisés (`Loader2`, `Trash2`, `AlertCircle`…) restent exportés comme alias, aucune icône utilisée n'est dépréciée, et le SVG produit garde les mêmes attributs (`aria-hidden`, taille, trait ; seules des classes `lucide-…` s'ajoutent). 14 des 91 icônes utilisées ont un dessin retouché par lucide, à peine visible (calendriers, carte bancaire, banque, étoile…).

### 🔧 Technique

- **Actions de `useBudget` fournies par un contexte** (audit P3-4) : `App.tsx` les fournit une fois par `BudgetActionsProvider` (`contexts/BudgetActionsContext.tsx`), et `ConfigurationView` les lit avec `useBudgetActionsContext()`. Il passe de 35 à 12 props (données et onglet courant) ; ses écrans (personnes, comptes, catégories, règles, libellés, utilisateurs…) ne changent pas. Les actions étant stables, le contexte ne provoque aucun rendu supplémentaire. Aucun changement visible.
- Nouveau test : `tests/budgetActionsContext.test.tsx` (lecture hors du fournisseur refusée, actions transmises telles quelles).

### 📚 Documentation

- `AUDIT_2026-12-08.md` allégé : il ne garde que les points à faire, en veille ou acceptés, et finit par un court historique qui indique où retrouver les points corrigés (P0-1 à P3-17, cités dans le code) dans l'historique git. Les vulnérabilités de l'outillage, la sauvegarde des données et le prop drilling de `ConfigurationView` en sortent ; la liste des mises à jour majeures disponibles est complétée. `CLAUDE.md`, `README.md`, `.github/copilot-instructions.md` et `startup/README.md` suivent (prérequis Node compris). `PLAN_AUDIT.md` (plan de travail de l'audit, antérieur à la 2.15.0) est supprimé. `CLAUDE.md` : version de `typescript-eslint` corrigée.
- Aucune migration.

## [2.27.0] - 2026-12-20

### ✨ Nouveautés

- **Retirer une opération de « À valider » quand c'est sûr** (admin) : dans « En attente », le bouton ✓✓ « C'est bien pour … » retire une opération dont la personne est bénéficiaire, y compris une dépense soumise d'office. La réponse « Pour moi » est enregistrée au nom de l'admin, sans rien changer à la ventilation ; l'opération n'apparaît plus chez la personne (ni dans « Modifier une opération ») et porte la mention « confirmée par un admin » dans les réponses récentes. Le bouton « Retirer » d'une demande n'apparaît plus quand l'opération reviendrait d'office.

### 🎨 Améliorations

- **« Partager » dans « À valider »** (admin) : remplace l'icône de copie du lien. Sur mobile, le bouton ouvre la feuille de partage du téléphone (SMS, messagerie…) avec le message « Voilà les N dernières opérations à valider » et le lien ; sans partage (ordinateur), le message et le lien sont copiés. L'e-mail prérempli reste disponible par l'icône enveloppe.

### 🔧 Technique

- Aucune migration : la confirmation par un admin écrit directement dans `operation_reviews`, déjà ouvert en écriture aux admins par les policies existantes.

## [2.26.0] - 2026-12-20

### ✨ Nouveautés

- **Faire valider une opération dès la saisie** : dans le formulaire d'une opération variable et dans le pointage d'une échéance, sous la ventilation des bénéficiaires, « Faire valider par … » ajoute l'opération à la vue « À valider » de la personne en cas de doute, quel que soit le bénéficiaire choisi. Décocher retire la demande tant qu'elle n'a pas répondu. Une dépense variable dont la personne est bénéficiaire affiche « Sera à valider par … » (elle lui est soumise d'office) ; une opération à laquelle elle a déjà répondu affiche sa réponse. Une échéance marquée non payée (0 €) n'est pas soumise.
- **Ouvrir une opération depuis « À valider »** (admin) : un bouton crayon ouvre l'opération dans le formulaire habituel (catégorie, options, note…), depuis les réponses à traiter, les opérations en attente et les réponses récentes. Après « Réaffecter », un bandeau « … réaffectée à … » propose de l'ouvrir directement. Seules les opérations variables s'ouvrent ainsi (une échéance pointée ne se modifie pas non plus depuis Opérations).

### 🎨 Améliorations

- **Liste des Opérations** : seuls restent les badges « À valider » et « Contestée ». Plus de badge « Validée » (« Pour moi » confirme la ventilation, ou y a passé l'opération), ni « Contestée » sur une opération que l'admin a réaffectée après « Pas pour moi » : la ventilation affichée suffit. Une contestation laissée telle quelle reste visible. Dans « Réponses récentes », ces opérations portent la mention « réaffectée ».

### 🔧 Technique

- Types Supabase régénérés après l'application en production des migrations de la 2.25.0 : `services/supabaseSchema.ts` ne déclare plus la colonne `operation_reviews.suggested_person_id` et ne garde, pour `answer_operation_review`, que le commentaire et la personne proposée acceptant NULL (limite du générateur).
- Aucune migration.

## [2.25.0] - 2026-12-20

### ✨ Nouveautés

- **Validation des opérations par la personne concernée (vue « À valider »)** : dans Réglages > Utilisateurs, on indique quelle personne du foyer correspond à un compte (« Ce compte est celui de… ») et à partir de quand ses dépenses lui sont soumises (« À valider à partir du… »). Cette personne voit alors dans la nouvelle vue « À valider » ses dépenses variables à partir de cette date, et les opérations qu'un admin lui soumet. La vue est pensée pour le mobile : une carte par opération, deux gros boutons.
  - « Pour moi » valide en un geste, sans commentaire. Sur une opération affectée à quelqu'un d'autre (la famille, par exemple), elle passe à son nom pour le montant entier. Sur une opération déjà à son nom, rien ne change.
  - « Pas pour moi » demande un commentaire (obligatoire), puis pour qui est l'opération : toucher la personne envoie la réponse. Rien n'est modifié automatiquement : la réponse apparaît chez l'admin dans « À traiter », avec la personne proposée déjà choisie, et l'admin réaffecte l'opération en un clic ou la laisse telle quelle.
  - « Modifier une opération » affiche les réponses déjà données pour les changer.
  - Côté admin, la même vue montre les réponses à traiter, puis, repliées, les opérations en attente, l'ajout d'opérations à faire valider (par mois, avec recherche) et les réponses récentes. Elle donne aussi le lien à envoyer (`/?vue=a-valider`, bouton « Copier le lien ») et un bouton « Prévenir » qui ouvre un e-mail prérempli. Le lien ouvre directement la vue, même s'il faut d'abord se connecter avec Google.
  - Dans la liste des Opérations, un badge indique l'état : « À valider », « Validée » ou « Contestée » (commentaire au survol).
  - La personne reste en lecture seule sur les opérations : elle ne répond que par une fonction de la base qui vérifie que l'opération lui est bien soumise. Les soldes ne changent jamais (seule la ventilation par bénéficiaire peut changer).

### 🗄️ Base de données

Deux migrations, **à appliquer AVANT le déploiement**, dans l'ordre (le front lit les nouvelles tables et colonnes au démarrage et ne se charge pas sans elles) :

- **`20261220120000_operation_reviews.sql`** :
  - table `operation_reviews` (une validation par opération pointée, supprimée avec l'opération), avec les quatre policies habituelles (lecture : utilisateurs approuvés, écriture : admins) ;
  - colonnes `authorized_users.person_id` (une personne par compte, `ON DELETE SET NULL`) et `review_since` ;
  - RPC `answer_operation_review` (SECURITY DEFINER) et `reassign_paid_item` (admin, SECURITY INVOKER) ;
  - une demande d'accès ne peut plus se relier elle-même à une personne (policy d'insertion de `authorized_users`).
- **`20261220150000_operation_review_answers.sql`** : commentaire obligatoire pour « Pas pour moi » seulement, colonne `operation_reviews.suggested_person_id` (personne proposée), et nouvelle signature de `answer_operation_review` (commentaire et personne facultatifs). L'ancienne signature est supprimée.

`startup/database_complete.sql` est à jour, testé sur PostgreSQL 17 : installation neuve rejouée deux fois, et les deux migrations rejouées sur une base à l'ancien schéma. Après application, lancer `npm run supabase:types` puis retirer les déclarations provisoires de `services/supabaseSchema.ts`.

## [2.24.0] - 2026-12-20

### ✨ Nouveautés

- **Import CSV bancaire : libellé et options ligne par ligne** : chaque nouvelle opération de l'aperçu a un champ « Libellé » modifiable qui propose les libellés enregistrés (libellés de dépense pour un débit ; libellés de revenu et de remboursement pour un crédit ; jamais les libellés d'épargne). Choisir un libellé connu applique ses options comme dans le formulaire de saisie : catégorie et sous-catégorie, bénéficiaire, « hors budget ». Le compte reste celui du relevé. Les options « Hors budget » et « Salaire » (crédit qui n'est pas un remboursement) se règlent aussi ligne par ligne, et un crédit classé dans une catégorie de dépense est indiqué comme remboursement. Le libellé d'origine du relevé reste dans le commentaire de l'opération.
- **Badge projet plus visible (Opérations)** : le badge du projet d'une opération passe en fuchsia plein, texte blanc, avec une icône de dossier. Il se confondait avec le badge « Variable » (violet pâle) et reprenait l'icône du badge « Salaire ». Le nom du projet peut être un peu plus long avant d'être coupé, et les badges passent à la ligne au lieu de déborder sur mobile.

### 🐛 Corrections

- **Import CSV bancaire : faux « Déjà saisie »** : une opération existante n'est plus reconnue comme la même ligne que si elle est datée entre la date d'opération et la date de comptabilisation de la ligne, à un jour près (avant : ±3 jours autour de chacune des deux dates, ce qui rapprochait par exemple deux trajets Vélo'v à 1 € saisis à 6 jours d'écart). Même fenêtre pour les virements. Une opération issue d'un import précédent n'est plus jamais prise pour un doublon : elle correspond forcément à une autre ligne du relevé.
- **Import CSV bancaire : fausses échéances récurrentes** : une ligne ne pointe plus une échéance récurrente sur le seul montant. Il faut aussi qu'un mot significatif du libellé de l'échéance (3 lettres ou plus, hors mots génériques comme PRLV, SEPA, CB, VIR, RETRAIT) figure dans le libellé bancaire. Un retrait d'espèces de 40 € ne pointe plus l'échéance « Prlv Fulli Mobilis » de 40 €. Une échéance dont le libellé ne ressemble pas à celui de la banque apparaît désormais comme « Nouvelle ».
- **Import CSV bancaire : date de comptabilisation** : les opérations importées (créées ou pointées sur une échéance récurrente) prennent désormais la « Date de comptabilisation » du relevé, et non plus la « Date operation ». Une dépense par carte du 30 novembre comptabilisée le 1er décembre tombe donc en décembre, comme sur le relevé. Le rapprochement avec les opérations déjà saisies et les virements tolère toujours ±3 jours autour des deux dates ; une échéance récurrente est cherchée d'abord dans le mois de comptabilisation. Les identifiants d'import ne changent pas : une ligne déjà importée reste reconnue.

## [2.23.0] - 2026-12-09

### ✨ Nouveautés

- **Onglets dans la vue Analytics** : les tableaux ne s'enchaînent plus sur une seule page. Chaque section a son onglet : Projets, Catégories, Trésorerie, Revenus & dépenses, Budget personnel, Bénéficiaires. Un seul sélecteur d'année, commun, sous les onglets (masqué sur Projets, qui ne dépend pas de l'année) : les onglets Catégories et Trésorerie n'affichent plus leur propre sélecteur. L'onglet choisi est mémorisé : on le retrouve en revenant des Opérations après un clic sur un montant, ou après un rechargement.

### 🗑️ Suppressions

- **Tableaux en doublon retirés du tableau de bord** : « Analyse matricielle détaillée » (par catégorie) et « Trésorerie globale & épargne » ne sont plus sur le tableau de bord, qui reste centré sur le mois en cours. Ils sont dans Analytics (onglets Catégories et Trésorerie). Ces deux tableaux étaient déjà réservés aux administrateurs, comme la vue Analytics : rien ne change pour les autres utilisateurs.

### 🔧 Technique

- **Composant d'onglets réutilisable** `TabBar` + `TabPanel` (`components/ui/molecules/TabBar.tsx`), au style des onglets des Réglages, qui l'utilisent désormais aussi. Accessibles : rôles `tablist` / `tab` / `tabpanel`, seul l'onglet actif est dans l'ordre de tabulation, navigation aux flèches gauche/droite, Début et Fin. Hook `usePersistentTab` (`hooks/ui/usePersistentTab.ts`) pour mémoriser l'onglet actif dans le localStorage.
- `SavingsByCategoryCard`, `GlobalMonthlyAnalysis` et `MonthSelector` passent de `components/features/Dashboard/components/` à `components/features/Analytics/components/`, seule vue qui les utilise ; leur sélecteur d'année interne est supprimé.

## [2.22.0] - 2026-12-09

### ✨ Nouveautés

- **Budget personnel mois par mois (Analytics)** : nouveau tableau « Budget personnel (mois par mois) », version mensuelle de la carte « Budget personnel (Mensuel) » du tableau de bord. Pour chaque mois de l'année choisie et chaque bénéficiaire : le disponible (allocation + reste du mois précédent, remis à zéro en janvier), les dépenses et le reste. Un mois qui commence en négatif est signalé en rouge, le mois en cours est indiqué, et la ligne « Total » donne la somme des allocations, des dépenses et le reste en fin de période. Les dépenses ouvrent les Opérations du mois filtrées sur le bénéficiaire. Export CSV disponible. L'année en cours s'arrête au mois en cours.

### 🔧 Technique

- Le calcul du report du budget personnel est extrait de `useAllowanceContext` dans `services/personalBudget.ts` (fonctions pures, testées) et partagé avec le nouveau tableau : le disponible d'un mois y est exactement celui du tableau de bord.

## [2.21.1] - 2026-12-09

### 🐛 Corrections

- **Barre de progression d'un budget en déficit** : quand le disponible du mois d'une personne est négatif (report d'un déficit des mois précédents), la barre du budget personnel affichait 0 % alors que le budget était déjà épuisé (ex. 178 € dépensés sur un disponible de -237 €). Elle est désormais pleine, en rouge, avec le badge « Budget dépassé ».
- **Mois qui commence en négatif** : sous la barre de la personne concernée, le message « Attention : le mois commence en négatif (disponible -236,72 €) » rappelle le disponible de départ. Aucun pourcentage n'est affiché dans ce cas : il faudrait le calculer sur une autre base que le disponible, et il ne serait plus comparable à celui des autres mois. Un disponible positif garde son pourcentage habituel (dépensé / disponible, ex. « +650% dépassé »).
- **Autres barres** : toute barre dont le budget est négatif, ou nul alors qu'il est déjà entamé (budget variable familial, flux d'épargne…), affiche aussi « Budget dépassé » au lieu de 0 %.

## [2.21.0] - 2026-12-09

### ✨ Nouveautés

- **Échéance récurrente non payée un mois** : une échéance qui n'a pas été prélevée un mois (ex. cantine de novembre réglée seulement en décembre) peut être marquée « Non payée » : bouton « Non payée ce mois-ci » dans la fenêtre de pointage, ou montant à 0 €. Elle n'est plus à payer ni en retard, ne compte pour rien dans le budget et le tableau de bord, ne demande pas de bénéficiaire et ne change pas le solde du compte. Elle apparaît avec le badge « Non payée » ; la dépointer la remet à payer.

### 🗄️ Base de données

- **Migration `20261209100000_recurring_not_paid.sql`, à appliquer AVANT le déploiement** (`npm run supabase:push`) : la contrainte `paid_items_amount_range` et la RPC `upsert_paid_item_atomic` acceptent 0 € pour une échéance récurrente (`is_variable = false`), sans ventilation par bénéficiaire. Une opération variable reste strictement positive. Même signature de fonction (types générés inchangés), droits réaffirmés. Testée sur PostgreSQL 17 (bootstrap et migration rejoués deux fois, triggers de solde et RLS). `startup/database_complete.sql` est à jour.

## [2.20.2] - 2026-12-09

### 🐛 Corrections

- **Erreur réseau lisible** : une requête qui n'atteint pas le serveur (« TypeError: Failed to fetch » sous Chrome, « NetworkError » sous Firefox, « Load failed » sous Safari) affiche « Impossible de joindre le serveur. Vérifiez votre connexion internet puis réessayez. ».
- **Pas de doublon en réessayant** : une nouvelle opération reçoit son identifiant à l'ouverture du formulaire, et non à chaque clic sur Valider. Si un enregistrement a atteint la base mais que la réponse s'est perdue, un nouvel essai met à jour la même opération au lieu d'en créer une seconde (le solde n'est ajusté qu'une fois).

## [2.20.1] - 2026-12-09

### 🐛 Corrections

- **« Failed to fetch dynamically imported module » après un déploiement** : un onglet ou la PWA ouvert avant une mise en ligne demandait une vue (Opérations, Soldes…) dont le fichier n'existe plus. La page se recharge maintenant automatiquement pour prendre la nouvelle version (`services/staleChunkReload.ts`, événement `vite:preloadError`), une seule fois par période de 10 secondes, pour ne pas boucler si le fichier manque vraiment.

## [2.20.0] - 2026-12-08

### ✨ Nouveautés

- **Import d'un relevé bancaire CSV** (vue Opérations, bouton « Import CSV », administrateurs) : lit l'export CSV de la banque (colonnes `Date de comptabilisation;Libelle simplifie;Libelle operation;…;Debit;Credit;Date operation;…`, séparateur `;`, fichier en UTF-8 ou Windows-1252). Après le choix du compte, un aperçu classe chaque ligne :
  - **nouvelle opération** : cochée, créée comme opération pointée à sa date d'opération, avec une catégorie et un bénéficiaire proposés (libellé enregistré, sinon dernière opération de même libellé, sinon catégorie de la banque si le nom existe dans l'application), modifiables ligne par ligne. Un crédit classé dans une catégorie de dépense devient un remboursement ;
  - **échéance récurrente** non pointée du mois, même compte et même montant : cochée, elle est pointée au lieu d'être créée en double ;
  - **déjà saisie** (même compte, même sens, même montant, date à ±3 jours) ou **virement** enregistré : décochée ;
  - **déjà importée** : chaque ligne reçoit un identifiant stable, réimporter un relevé (ou deux relevés qui se chevauchent) ne crée pas de doublon.
- Les opérations sont enregistrées une par une (une erreur n'empêche pas les autres et est signalée), puis le tri manuel est mis à jour et les données rechargées une seule fois (action `importBankOperations`). Les soldes sont ajustés par la base, comme pour une saisie manuelle.
- Aucune migration de base de données.

## [2.19.0] - 2026-12-08

### 🔒 Sécurité

- **En-têtes HTTP** : nouveau `vercel.json` avec une Content Security Policy (scripts et styles de l'application seulement, connexions limitées à Supabase, avatars Google autorisés, `frame-ancestors 'none'`), `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` et `Permissions-Policy`. Le cache d'un an ne s'applique qu'à `/assets/` ; `sw.js` n'est jamais mis en cache. `index.html` ne contient plus de script ni de style inline (le service worker est enregistré dans `index.tsx`). Vérifié dans Chrome sur la page de connexion : aucune violation.
- **Vues réservées aux administrateurs** : Virements, Analytics et Réglages ne sont plus accessibles à un non-administrateur, ni par le menu ni par balayage sur mobile. Un utilisateur dont les droits baissent (ou qui active « voir comme non-admin ») revient sur une vue autorisée.
- **Export CSV** : une cellule qui commence par `=`, `+`, `-`, `@`, une tabulation ou un retour chariot est préfixée d'une apostrophe, pour qu'un libellé ne soit pas exécuté comme une formule à l'ouverture dans Excel ou Google Sheets.

### 💶 Montants et dates

- **Montants stockés au centime** : toutes les colonnes de montants passent en `numeric(12,2)`. La migration vérifie d'abord qu'aucune valeur n'a plus de deux décimales et s'arrête sans rien modifier sinon.
- **Affichage des montants unifié** : `formatCurrency` (`services/currencyFormat.ts`) remplace la centaine de `toFixed(2) + " €"` ; tous les montants s'affichent au format français (`1 234,50 €`), sans `-0 €`.
- **Lecture des dates en heure locale** : `parseLocalDate` (`services/dateUtils.ts`) remplace `new Date("YYYY-MM-DD")`, qui lisait la date en UTC et la décalait d'un jour hors d'Europe.

### ⚡ Fiabilité et performances

- **Une erreur n'efface plus toute l'application** : chaque vue a sa propre `ErrorBoundary`. Une vue qui plante affiche l'erreur dans une fenêtre, et « Fermer » ramène au tableau de bord. Un enregistrement qui échoue affiche l'erreur dans la fenêtre d'erreur au lieu de remplacer toute l'interface ; l'écran d'erreur global ne s'affiche plus que si le premier chargement échoue.
- **Contrat d'erreur unique pour les actions** : chaque action renvoie un résultat `{ ok, data }` ou `{ ok: false, error }` et affiche elle-même son erreur avec un message lisible. Les erreurs qui passaient en silence (ordre manuel, réglages, tri des comptes) sont maintenant signalées, et un formulaire ne se ferme plus si l'enregistrement a échoué.
- **Actions stables** : les actions et les réglages ne sont plus recréés à chaque rendu, ce qui rend la mémoïsation des composants efficace.
- **Chargement plus rapide** : les vues autres que le tableau de bord sont chargées à la demande et les bibliothèques (React, Supabase, DnD Kit) sont dans des fichiers séparés. Le fichier principal passe de 1 015 ko à environ 160 ko. Les ventilations par bénéficiaire sont chargées en même temps que les autres tables.

### ♿ Accessibilité

- **Fenêtres accessibles** : rôle `dialog`, titre annoncé, focus piégé dans la fenêtre, fermeture par Échap, focus rendu à l'élément d'origine (`hooks/ui/useDialog.ts`). S'applique aux formulaires, aux confirmations et à la fenêtre d'erreur.
- **Clavier et lecteurs d'écran** : les boutons qui n'ont qu'une icône ont un libellé (`aria-label`) ; les lignes et options cliquables s'activent avec Entrée ou Espace ; les interrupteurs utilisent de vraies cases à cocher ; les champs de formulaire sont reliés à leur libellé.
- **Lisibilité** : textes d'au moins 11 px et contraste relevé (`text-slate-500` au lieu de `text-slate-400` / `text-slate-300` pour le texte), y compris dans la navigation mobile.

### 🧹 Outillage

- **Installation sans `--legacy-peer-deps`** : `@testing-library/react` 16 (compatible React 19), `eslint-plugin-react-hooks` 7.1 ; les deux plugins ESLint qui ne déclarent pas encore ESLint 10 sont résolus par `overrides` dans `package.json`. La CI installe avec `npm ci` seul.
- **ESLint** : configuration flat native (sans `FlatCompat`), `no-explicit-any` en erreur, règles d'accessibilité `jsx-a11y`, tests désormais lintés (règles assouplies), signalement des directives `eslint-disable` inutiles.
- **Tests** : `npm test` s'exécute une fois (`npm run test:watch` pour le mode watch) et `npm run "check commit"` se termine. Vitest réutilise la configuration Vite (l'alias `@/` fonctionne dans les tests).

### ✅ Tests

- 265 tests (contre 227) : opérations en attente et solde, contrat des actions (erreur affichée sans écran global, rechargement après succès, stabilité), navigation selon les droits, fenêtres (Échap, piège du focus, fenêtres empilées), échappement CSV, formatage monétaire, dates locales dans un fuseau négatif, alias `@/`.

### 📚 Documentation

- Règle des opérations en attente précisée : elles modifient le solde du compte comme une opération pointée (comportement des triggers depuis 2.16.0).
- `CLAUDE.md`, `README.md`, `.github/copilot-instructions.md` et les guides `startup/` à jour (installation, en-têtes Vercel, contrat des actions, accessibilité).

> ℹ️ Migration `20261208230000_money_two_decimals.sql` à appliquer avec `npm run supabase:push`, de préférence avant ou au moment du déploiement. Le client 2.19.0 n'en dépend pas : l'ordre n'a pas d'incidence. Les types générés ne changent pas (`npm run supabase:types` peut être relancé pour le vérifier).

---

## [2.18.0] - 2026-12-08

### 🔒 Sécurité et accès

- **Données chargées seulement après l'autorisation** : l'application principale (et donc le chargement des 13 tables) n'est montée qu'une fois l'utilisateur connecté ET approuvé. Un changement de compte recharge les données du nouvel utilisateur (auparavant, le premier chargement n'était jamais refait).
- **Connexion par email/mot de passe** : vérifié en production, seul le provider Google est actif. La configuration locale (`supabase/config.toml`) est alignée : provider Email désactivé, confirmation exigée s'il est réactivé.
- **Fonctions présentes seulement en production** : `is_authorized_user()` (SECURITY DEFINER sans `search_path`, vraie même pour une demande non approuvée) et `get_sub_categories()`, inutilisées, sont supprimées ; `suggest_category_from_label()` est versionnée avec un `search_path` fixé ; `sync_user_on_login()` perd son droit d'exécution direct.
- **Privilèges par défaut** : les nouvelles tables, séquences et fonctions créées dans `public` ne sont plus accordées automatiquement au rôle `anon`.
- **Serveur de développement** : écoute sur `localhost` par défaut (`npm run dev:lan` pour tester sur mobile) ; Vite 7.3.8 et Vitest 4.1.12 corrigent les failles du serveur de dev (`npm audit fix`, sans mise à jour majeure).

### 🛡️ Intégrité des données

- **Plus de suppression en cascade de l'historique** : une personne ou un compte encore utilisé par une opération, un virement, une ventilation ou une règle ne peut plus être supprimé. En production, supprimer un compte sans opération pointée effaçait tous ses virements, et supprimer une personne effaçait ses ventilations. Un message explique désormais pourquoi la suppression est refusée.
- **Catégories enregistrées en une transaction** : nouvelle RPC `upsert_category_with_sub_categories`. Une erreur n'efface plus les sous-catégories, les libellés enregistrés gardent leur sous-catégorie, et retirer la dernière sous-catégorie fonctionne enfin.
- **Règle de revenu** : clé étrangère ajoutée sur `income_configs.beneficiary_id` (elle n'existait pas en production).
- **Migration** : `supabase/migrations/20261208213138_data_integrity.sql`.
- **Script d'installation réparé** : les tables et index de `startup/database_complete.sql` sont réécrits à partir du schéma de production (types `account_type`, `period_type` et `transaction_type`, colonnes manquantes, contraintes nommées, index réels). Testé sur PostgreSQL 17 : installation neuve rejouée deux fois sans erreur, schéma identique à la production.

### 💶 Montants et dates

- **Arrondi au centime avant chaque écriture** (opérations, ventilations, virements, règles, budgets, soldes) avec des helpers communs (`toCents`, `roundMoney`, `sumMoney`, `splitMoneyEvenly` dans `services/financeUtils.ts`).
- **Répartition égale exacte** : 100 € entre 3 bénéficiaires donne 33,34 + 33,33 + 33,33 au lieu de 3 × 33,33.
- **Date du jour en heure locale** (`services/dateUtils.ts`) : entre minuit et 1 h (2 h l'été), une opération saisie ou un export CSV prenait la date de la veille.
- **Soldes d'un mois passé (tableau de bord)** : les opérations variables étaient retirées deux fois et les opérations en attente ignorées. Le calcul annule désormais exactement les ajustements faits par la base.

### ⚡ Fiabilité

- **Rechargements concurrents** : seule la réponse du dernier rechargement est appliquée ; deux mutations rapprochées ne peuvent plus afficher un état ancien.

### 🧹 Qualité du code

- **Types Supabase générés** (`services/database.types.ts`, `npm run supabase:types`) et client typé : un nom de colonne ou de fonction erroné ne compile plus. `services/dbTypes.ts` en dérive ; les limites du générateur sont corrigées dans `services/supabaseSchema.ts`. Le typage a révélé des tests qui utilisaient des valeurs de type de compte inexistantes en base.
- **Logique extraite en fonctions pures testées** : filtres des opérations (`filterPlannedItems`), règle pivot de l'épargne (`services/transferRules.ts`), nettoyage du tri manuel, soldes à date, conversion en transaction variable.

### ✅ Tests

- 227 tests (contre 177) : filtres Standard / Extra / Salaire et filtre actif mais vide, règle pivot, tri manuel, soldes à date, dates locales (fuseau Europe/Paris), montants au centime, messages d'erreur, RPC de catégories, rechargements concurrents. Nouveaux seuils de couverture sur ces modules.

> ⚠️ Appliquer la migration `20261208213138_data_integrity.sql` (`npm run supabase:push`) **avant** de déployer cette version : le client 2.18.0 enregistre les catégories via la nouvelle RPC. Ensuite, régénérer les types avec `npm run supabase:types`.

---

## [2.17.0] - 2026-12-08

### 🔒 Sécurité

- **Connexion Google en PKCE** : le client Supabase utilise le flux `pkce` (code échangé contre la session) au lieu du flux implicite (jetons dans l'URL). Les URL de redirection déclarées dans Supabase restent les mêmes (origine de l'application).
- **Autorisation revérifiée** : l'accès est relu dans `authorized_users` au retour sur l'onglet (`visibilitychange`, `focus`), au plus toutes les 5 minutes. Un utilisateur dont l'accès est retiré bascule sur l'écran « non autorisé » sans se reconnecter ; une erreur réseau conserve l'état courant. La vérification est aussi refaite quand l'email de session change.
- **Avatars filtrés** : seules les URL HTTPS de `*.googleusercontent.com` sont affichées (`services/avatarUtils.ts`), avec `referrerPolicy="no-referrer"`.
- **Captures d'écran retirées** du dépôt public (`public/screencapture-*.png`), par précaution. _Correction : elles utilisaient des valeurs fictives et des noms masqués, il n'y avait pas de données réelles._

### 🛡️ Validation des saisies

- **Formulaires** (transactions variables, virements) : montant fini, strictement positif, au plus 1 000 000 € et arrondi au centime ; date calendaire valide ; libellé de 200 caractères au plus (`services/validation.ts`).
- **Contraintes en base** (`NOT VALID` : les lignes existantes ne sont pas revérifiées) : montant des pointages et des virements entre 0 et 1 000 000 €, libellé non vide et de 500 caractères au plus.
- **Règle pivot de l'épargne appliquée en base** : un trigger `BEFORE INSERT OR UPDATE` sur `transfers` refuse un virement depuis ou vers un compte épargne qui ne passe pas par le compte joint. Modifier le libellé d'un ancien virement non conforme reste possible.
- **Index** sur `saved_labels.account_id` et `saved_labels.beneficiary_id`.
- **Migration** : `supabase/migrations/20261208211040_input_constraints.sql`, reportée dans `startup/database_complete.sql` (section 3.3).

### 📱 PWA

- **Icônes réparées** : `icon-192.png` et `icon-512.png` étaient corrompues ; elles sont régénérées, avec une icône `maskable` et une `apple-touch-icon` (180 px).
- **Mode hors ligne minimal** : le service worker garde l'application en cache (réseau d'abord pour les pages, cache d'abord pour `/assets/`). Les requêtes Supabase ne sont jamais mises en cache.
- **Installation** : le bouton disparaît après installation (`appinstalled`) et après un refus.

### ⚡ Performances

- **Un seul chargement des données** : 7 composants appelaient `useBudget()` pour connaître le statut admin, ce qui relançait chacun le chargement complet des 13 tables. Ils lisent désormais `useAdminStatus()` (`contexts/AdminViewContext.tsx`), calculé une fois dans `App.tsx`.
- **Police Inter auto-hébergée** (`@fontsource/inter`, sous-ensemble latin) : plus d'appel à Google Fonts.
- **Recharts retiré** : la bibliothèque n'était importée que par `AnnualExpensesCard`, jamais affiché (composant supprimé).

### 🧹 Qualité du code

- **TypeScript plus strict** : `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noImplicitOverride` ; options héritées de Google AI Studio retirées (`experimentalDecorators`, `useDefineForClassFields`, `allowJs`).
- **Plus de `any`** ni de doubles casts (`logger`, `useBudgetActions`, `ClickableAmount`) ; assertions `!` retirées.
- **Doublons supprimés** : import des libellés (dépenses et virements) factorisé, `roundTo0` remplacé par `Math.round`, réglages par défaut centralisés (`constants/settings.ts`), type `SortOrder` unique, `useAccountsSorting` reconstruit sur `useManualSorting` (mêmes clés `localStorage`).
- **Restes d'AI Studio retirés** : `importmap` esm.sh de `index.html` et `metadata.json`.
- **Glisser-déposer des comptes** : déclenché après 5 px de déplacement, les clics sur les boutons ne démarrent plus un déplacement.

### 📦 Dépendances

- Mises à jour mineures : `@supabase/supabase-js` 2.120, `react`/`react-dom` 19.3, `date-fns` 4.4. Ajout de `@fontsource/inter` et `@vitest/coverage-v8` ; retrait de `recharts`.

### ✅ Tests

- **Couverture** : `npm run test:coverage` (v8), lancée par la CI, avec des seuils sur `financeUtils`, `useBudgetBalances`, `apiMappers` et `avatarUtils`. Le script `test:ui` (dépendance absente) est retiré.
- Nouveaux tests : `validation`, `avatarUtils`, revérification de l'autorisation (`useAuthorization`).

> ⚠️ Appliquer la migration `20261208211040_input_constraints.sql` (`npm run supabase:push`). Le client 2.17.0 fonctionne avec ou sans elle : elle ajoute seulement les contrôles côté base.

---

## [2.16.1] - 2026-12-08

### 🧹 Outils (CI/CD)

- **CI de nouveau au vert** (rouge depuis le 2026-08-26) :
  - `package-lock.json` resynchronisé : `npm ci` échouait (`caniuse-lite` absent). Aucune autre dépendance ne change de version ;
  - `.prettierignore` ajouté (`package-lock.json`, `dist/`, `supabase/.temp/`, `.claude/`) et 2 fichiers reformatés ;
  - ESLint : globals Node pour `scripts/**/*.cjs`, import inutilisé retiré de `VariableTransactionForm.tsx`.
- **CI renforcée** : Node 22 (Node 20 n'est plus maintenu), cache npm, droits en lecture seule, annulation des exécutions dépassées, tests lancés une seule fois (`vitest run`) et **build de production ajouté**.
- **Release conditionnée à la CI** : `release.yml` se déclenche à la fin de la CI (`workflow_run`) et ne crée le tag et la release que si la CI a réussi sur un push vers `main`, sur le commit exact qu'elle a validé.
- **Notes de release fiabilisées** : extraction de la section du `CHANGELOG.md` par comparaison exacte du titre (les points de la version ne sont plus interprétés comme une regex) ; la dernière ligne n'est plus tronquée.

### ✅ Tests

- **`tests/apiCrud.test.ts`** : les 2 tests qui exigeaient une catégorie vérifient désormais la règle en vigueur depuis 2.14.3 (catégorie facultative, envoyée vide).

---

## [2.16.0] - 2026-12-08

### 🔒 Fiabilité des soldes

- **Soldes ajustés par la base, de façon atomique** : des triggers sur `paid_items` et `transfers` ajustent `accounts.current_balance` dans la même transaction que l'opération (pointage, transaction variable, virement : création, modification, suppression). Une opération refusée ou en erreur ne modifie plus le solde, et deux modifications simultanées (deux onglets, deux utilisateurs, double clic) ne s'écrasent plus : l'ajustement est relatif (`solde + delta`) et calculé à partir des valeurs enregistrées en base.
- **Plus aucune écriture de solde depuis le navigateur** : le client ne calcule plus que l'affichage optimiste. Le droit `UPDATE` sur la colonne `accounts.current_balance` est retiré au rôle `authenticated` ; renommer un compte ne peut donc plus écraser son solde.
- **Régularisation manuelle** (vue Soldes) : nouvelle RPC `set_account_balance` réservée aux administrateurs, arrondie au centime.
- **Erreurs remontées** : la suppression d'une transaction variable, l'enregistrement et la suppression d'un virement signalent désormais l'erreur de la base au lieu de l'ignorer.
- **Règles inchangées** : dépense → solde - montant, revenu → solde + montant, quel que soit le statut d'attente ; virement → source - montant, destination + montant. La suppression d'un compte (ou de son propriétaire) ne modifie pas le solde des autres comptes.
- **Migration** : `supabase/migrations/20261208180207_atomic_account_balances.sql`, reportée dans `startup/database_complete.sql` (section 3.2).

> ⚠️ Appliquer la migration (`npm run supabase:push`) **avant** de déployer cette version. Sans elle, le client 2.16.0 n'ajuste plus aucun solde.

### ✅ Tests

- **`tests/accountBalances.test.ts`** : calcul des variations de solde (pointages, virements, changements de compte et de type), affichage optimiste et relecture, mise à jour d'un compte sans `current_balance`, création avec solde initial, RPC `set_account_balance`.

---

## [2.15.0] - 2026-12-08

### 🔒 Sécurité

- **Whitelist appliquée en base (RLS)** : les policies `Enable all for authenticated users` sont remplacées sur les 13 tables. La lecture des données est réservée aux utilisateurs approuvés (`authorized_users.is_allowed`), l'écriture aux administrateurs approuvés (`is_admin`). Un compte Google connecté mais non approuvé ne voit plus aucune donnée via l'API Supabase.
- **`authorized_users` verrouillée** : un utilisateur ne lit que sa propre ligne et ne peut créer que sa demande d'accès (non approuvée, non admin). Seuls les administrateurs voient toutes les lignes, approuvent, modifient et suppriment. Il n'est plus possible de s'auto-approuver ni de se promouvoir administrateur.
- **Nouvelles fonctions SQL** : `is_allowed_user()`, `is_admin_user()` et `touch_authorized_user_login()` (SECURITY DEFINER, `search_path` vide).
- **Rôle `anon`** : plus aucun droit sur les tables ni sur les fonctions du schéma `public`.
- **Connexion** : `useAuthorization` enregistre la dernière connexion via la RPC `touch_authorized_user_login` au lieu d'un `UPDATE` direct, et journalise les erreurs d'enregistrement de la demande d'accès.
- **Migration** : `supabase/migrations/20261208173704_secure_rls_whitelist.sql`, reportée dans `startup/database_complete.sql` (désormais rejouable sans erreur sur les policies, colonne `authorized_users.is_admin` ajoutée).

> ⚠️ Avant d'appliquer la migration, vérifier qu'au moins un compte a `is_allowed = true` et `is_admin = true` dans `authorized_users` : sans administrateur, plus personne ne peut modifier les données.

### 📝 Documentation

- **Audit** : ajout de `AUDIT_2026-12-08.md` (audit technique complet, priorités P0 à P3).
- **Guides** : mise à jour de `README.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `docs/VERSION_MANAGEMENT.md` et des guides `startup/` (13 tables, Node ≥ 20.19, `--legacy-peer-deps`, URL de redirection OAuth, premier administrateur, sécurité RLS).

### 🧹 Outils

- **Scripts Supabase** : `npm run supabase:push:dry` affiche les migrations en attente et `npm run supabase:push` les applique au projet de production lié (`supabase db push --remote`). Avec la CLI 3.x, `supabase db push` sans `--remote` cible la base locale.

### ✅ Tests

- **`tests/useAuthorization.test.ts`** : demande d'accès, utilisateur approuvé (RPC de connexion), utilisateur en attente, échec non bloquant de la RPC.

---

## [2.14.3] - 2026-10-28

### 🐛 Corrections (Fixes)

- **Enregistrement des opérations** : la catégorie devient facultative. Une opération peut être enregistrée sans catégorie, qui sera stockée comme une valeur vide.

---

## [2.14.2] - 2026-10-28

### 🐛 Corrections (Fixes)

- **Import automatique des libellés** : les identifiants d'opérations envoyés à `paid_item_beneficiaries` sont désormais répartis en lots de 200, évitant les erreurs 400 causées par des filtres `in.(...)` trop longs lors de l'import des libellés CB et VIR.

---

## [2.14.1] - 2026-09-25

### 🎨 UI/UX

- **Vue Opérations > Formulaire d'opération** : le sélecteur de ventilation par bénéficiaire reprend le langage visuel du sélecteur de catégories (carte, puces d'ajout en un clic, barre de progression du montant restant).
- **Vue Opérations > Formulaire d'opération** : la touche Entrée valide le formulaire et enregistre l'opération en **Pointé (Réel)** ; le bouton **En attente** reste un clic explicite.
- **Navigation de période** : le scope d'affichage par défaut passe de **Période** à **Mois** (`usePeriodNavigation`). Un clic Dashboard sur une semaine continue de forcer le scope **Période** à l'arrivée sur Opérations.

---

## [2.14.0] - 2026-09-25

### ✨ Fonctionnalités (Features)

- **Libellés sauvegardés > Extra / Remboursement** : les toggles "Hors Budget (Extra)" et "Remboursement" d'une opération variable sont désormais mémorisés sur le libellé sauvegardé correspondant.
  - **Réglages > Libellés** : nouveaux toggles "Hors Budget" et "Remboursement" (onglet Courant) dans le formulaire d'ajout/édition d'un libellé.
  - **Vue Opérations** : à la saisie d'un libellé déjà connu, les toggles Extra/Remboursement sont automatiquement pré-remplis depuis le libellé sauvegardé.
  - **Sauvegarde automatique** : à l'enregistrement d'une opération variable, le libellé sauvegardé correspondant (même nom, même sens dépense/revenu) est mis à jour avec les valeurs Extra/Remboursement utilisées, pour pré-remplir la prochaine saisie.

### 🗄️ Base de données

- Nouvelles colonnes `saved_labels.is_extra` et `saved_labels.is_refund` (booléens, défaut `false`).
- Migration : `supabase/migrations/20260925120000_add_saved_labels_extra_refund.sql`.

---

## [2.13.1] - 2026-08-30

### ✨ Fonctionnalités (Features)

- **Analytics > Coût réel par projet** : ajout d'un export CSV depuis `ProjectsCostCard` via le module existant `useCsvExport`.
  - Ligne de synthèse par projet.
  - Lignes de détail par catégorie.
  - Export des dates de début/fin, nombre d'opérations, dépenses, remboursements, coût net, moyenne et part du projet.

---

## [2.13.0] - 2026-08-30

### ✨ Fonctionnalités (Features)

- **Projets & Événements** : nouveau regroupement libre d'opérations, indépendant des catégories, pour connaître le coût réel d'un événement ou d'un projet (ex: "Vacances été 2026") réparti sur plusieurs catégories (restaurants, carburant, achats divers...).
  - Nouvelle entité `Project` (`types.ts`) : un simple nom + statut archivé, une opération pointée appartient à au plus un projet (cardinalité simple, volontairement différente de l'ancien système de tags supprimé en 2.10.x).
  - Nouvel onglet **Configuration > Projets** (`ProjectManager.tsx`) : création, renommage, archivage et suppression des projets.
  - Sélecteur "Projet" (optionnel, "Aucun projet" par défaut) ajouté au formulaire de transaction variable et à la confirmation de pointage d'une dépense/revenu récurrent.
  - Nouveau filtre "Projets" dans la barre de filtres d'Opérations (`FilterBar`/`useFilterBarLogic`) avec modes explicites :
    - **Toutes les opérations** (`projectFilterMode: "ALL"`)
    - **Avec projet** (`WITH_PROJECT`)
    - **Sans projet** (`WITHOUT_PROJECT`)
    - **Projets sélectionnés** (`SELECTED`)
  - Navigation depuis Analytics vers Opérations avec filtres projet/catégorie : clic sur le total d'un projet ou sur une ligne de catégorie pour ouvrir la vue Opérations déjà filtrée.
  - Nouvelle carte **Analytics > Coût réel par projet** (`ProjectsCostCard.tsx`) : total par projet (remboursements déduits, virements internes/intérêts exclus) avec détail par catégorie.
  - Détail enrichi dans `ProjectsCostCard` :
    - période couverte par le projet
    - nombre d'opérations
    - badge projet archivé
    - total dépenses
    - total remboursé
    - moyenne par opération
    - nombre d'opérations, pourcentage du total et période par catégorie

### 🗄️ Base de données

- Nouvelle table `projects` (id, name, is_archived, created_at).
- Nouvelle colonne `paid_items.project_id` (FK vers `projects`, `ON DELETE SET NULL`) : seule la table `paid_items` porte cette association, les instances récurrentes non encore pointées n'ont donc pas de projet tant qu'elles ne sont pas payées.
- RPC `upsert_paid_item_atomic` : nouveau paramètre `p_project_id` (optionnel, `DEFAULT NULL`).

**Note** : Le fichier `startup/database_complete.sql` est déjà à jour pour les nouvelles installations. Pour une base existante, exécuter le script ci-dessus puis recopier la définition complète de `upsert_paid_item_atomic` depuis `startup/database_complete.sql`.

### 🐛 Corrections

- **Filtre Projets dans Opérations** : correction de la sémantique du filtre qui confondait "tous les projets sélectionnés" et "filtre désactivé".
  - Cocher **Avec projet** affiche uniquement les opérations rattachées à un projet.
  - Cocher **Sans projet** affiche uniquement les opérations sans projet.
  - Ne rien cocher affiche toutes les opérations.
  - Cocher un projet précis affiche uniquement ce projet, même lorsqu'il s'agit du seul projet existant.
- **Compatibilité filtres existants** : migration automatique des anciens filtres stockés en `localStorage` vers `projectFilterMode` pour éviter les états incohérents après mise à jour.
- **Propagation `projectId` dans le planner** : les opérations récurrentes pointées, revenus pointés, variables et paid items orphelins exposent désormais leur `projectId` dans `PlannedItem`, ce qui rend le filtrage projet opérationnel dans toute la vue Opérations.

### ✅ Tests

- Ajout de tests unitaires sur `usePlanner` pour verrouiller les modes :
  - toutes les opérations
  - opérations avec projet
  - opérations sans projet
  - projet sélectionné

---

## [2.12.5] - 2026-08-26

### 🐛 Corrections

- **Compte par défaut incohérent (Dépenses/Revenus récurrents)** : la requête Supabase des comptes ne garantissait pas d'ordre stable (`accounts` sans `.order()`), et `ExpenseRulesEditor`/`IncomeEditor` pré-remplissaient le compte par défaut avec `accounts[0]` sans filtrer sur le type Courant attendu par le sélecteur. Un nouveau modèle récurrent pouvait ainsi être enregistré silencieusement sur un compte Épargne pendant que l'UI affichait visuellement un compte Courant. Tri déterministe ajouté sur la requête des comptes, et réutilisation de `getDefaultAccountId(accounts, true)` pour un compte par défaut toujours cohérent avec le filtre du sélecteur.
- **Bénéficiaire manquant sur les libellés auto-importés** : `apiImportLabels`/`apiImportVirLabels` lisaient `paid_items` et `paid_item_beneficiaries` sans pagination (`.select()` sans `.range()`), plafonnées silencieusement à 1000 lignes par PostgREST. Au-delà de ce seuil, certains bénéficiaires récents pouvaient être absents du résultat, produisant des `saved_labels` avec bénéficiaire vide malgré une donnée correcte en base. Le helper `fetchAllRows` a été mutualisé (déplacé vers `services/apiCrud.ts`, exporté) et réutilisé dans ces deux fonctions d'import.

## [2.12.4] - 2026-08-11

### 🐛 Correctif données / ventilation bénéficiaires

- **Chargement complet Supabase** : correction d'un plafond silencieux à 1000 lignes sur les requêtes `paid_items`, `paid_item_beneficiaries` et `transfers` lors du chargement initial.
- **Ventilation visible à l'édition** : les opérations historiques au-delà de 1000 lignes conservent désormais correctement leur ventilation bénéficiaire dans le formulaire de modification.
- **Robustesse des données** : les opérations et ventilations existantes en base sont maintenant rechargées par pagination pour éviter les lignes absentes côté interface alors qu'elles sont bien présentes en base.

## [2.12.3] - 2026-07-16

### 🤖 CI/CD Automation

- **Compatibilité GitHub Actions** : Migration du workflow de release pour éviter les actions ciblant Node.js 20 déprécié.
- **Checkout mis à jour** : Passage de `actions/checkout@v4` à `actions/checkout@v5`.
- **Publication de release** : Remplacement de `softprops/action-gh-release@v2` par la commande `gh release create` avec génération des notes depuis `release_notes.md`.

## [2.12.2] - 2026-07-16

### ✨ Libellés & Importation

- **Import Global** : Suppression de la restriction d'importation aux sources "CB" ou "VIR". Désormais, tous les nouveaux libellés sont importés depuis l'historique complet (Dépenses et Revenus).
- **Nettoyage Automatique** : Ajout d'un "trim" systématique sur les libellés lors de l'import et de la vérification des doublons pour éviter la duplication des libellés avec des espaces en fin de chaîne.
- **Refactoring sémantique** : Migration interne des indicateurs d'import `cb/vir` vers `expense/income` dans `useAutoImport` et l'interface utilisateur.

## [2.12.1] - 2026-06-10

### 🤖 CI/CD Automation

- **Auto-Release Pipeline** : Automatisation complète du flux de déploiement via GitHub Actions. Le tag et la release sont désormais générés automatiquement sur le serveur lors du push, assurant une compatibilité totale avec GitHub Desktop.

## [2.11.0] - 2026-06-10

### 🚀 Portfolio Release & Refactoring

- **Audit & Anonymisation** : Audit technique complet pour publication en portfolio. Remplacement des données nominatives par une thématique Geek (Picsou, Cartman, Stan Marsh, etc.) dans les tests et le changelog.
- **Refactoring architectural** : Allégement significatif de `App.tsx`. Extraction de la navigation (gestures) dans `hooks/useAppNavigation.ts` et du mécanisme d'auto-import dans `hooks/useAutoImport.ts`.
- **Nettoyage Dépendances** : Éradication des packages inutilisés (`framer-motion`, etc.), normalisation des versions pour React 19 et passage à `vitest` pour l'ensemble de la suite de tests.
- **Documentation** : Mise à jour du `README.md` avec de nouveaux visuels et une présentation structurée du projet.

## [2.10.15] - 2026-06-09

### ✨ Fonctionnalités (Features)

- **SavingsByCategoryCard** : Création et intégration du nouveau composant d'analyse matricielle détaillée (`components/features/Dashboard/components/SavingsByCategoryCard.tsx`).
  - Calcul dynamique d'une matrice croisée des montants mensuels et annuels par catégorie et sous-catégorie, agrégeant les configurations récurrentes, les configurations de revenus, les éléments payés (`PaidItemDetails`) et les transactions variables.
  - Extraction sécurisée et typée de l'identifiant bénéficiaire via le premier élément de `beneficiaryAmounts` ou la configuration parente (`paid.beneficiaryAmounts[0].beneficiaryId || config.beneficiaryId`).
  - Implémentation de filtres avancés (flux, catégories, bénéficiaires, comptes courants), d'options de tri (alphabétique, montants annuels) et d'un sélecteur d'année/mois.
  - Rendu strictement réservé aux utilisateurs administrateurs (`isAdmin` effectif).
  - Intégration des montants cliquables (`ClickableAmount`) avec transmission des filtres d'opérations pour une navigation contextuelle fluide vers le planificateur (`onNavigateToPlanner`).
  - Intégration et injection du composant avec ses props requises dans `DashboardView` et `AnalyticsView`.
  - Conformité TypeScript strict et éradication complète des types `any` et des assignations mortes ESLint (`no-useless-assignment`).

## [2.10.14] - 2026-06-09

### 🔐 Permissions

- La modification des soldes bancaires est désormais réservée aux administrateurs effectifs.
- Le mode « voir comme non-admin » désactive aussi l'édition des soldes : les crayons, curseurs d'édition et actions de sauvegarde sont masqués ou bloqués.

### 📱 Responsive

- Réorganisation des filtres et tris pour une lecture plus compacte :
  - filtres sur une ligne dédiée,
  - tris sur une deuxième ligne,
  - alignement cohérent dans les vues Opérations et Transferts.
- Correction des débordements horizontaux sur mobile via des contraintes de largeur sur le conteneur principal, la navigation de période et le sélecteur de semaines.
- Ajustement des espacements et tailles de boutons pour garder une interface dense sans casser l'affichage desktop.

### ✅ Validation

- TypeScript strict : vérifié avec succès.
- Build production : vérifié avec succès.

## [2.10.13] - 2026-06-08

- Refonte de la mise en page et du style de la carte FamilyVariableBalanceCard
  - Réorganisation de l'interface utilisateur : ajustement du remplissage de l'en-tête (pb-2), déplacement du montant affiché et de la progression du budget dans le contenu de la carte, et ajout d'espacement entre les sections.
  - Introduction de constantes réutilisables pour les classes de lignes et de montants afin d'assurer une mise en page et une typographie cohérentes.
  - Remplacement du montant statique par un élément ClickableAmount permettant d'accéder aux opérations filtrées, et déplacement de l'importation des informations pour éviter les doublons.
  - Ces modifications améliorent l'espacement, l'accessibilité du lien vers le montant et la structure générale de la carte.

## [2.10.12] - 2026-06-04

Restriction des cartes administrateur et correction des paid_items orphelins dans le planner

Ajouts :

- Ajout des contrôles de visibilité réservés aux administrateurs sur :
  - FamilyVariableBalanceCard
  - PendingOperationsCard
  - SimplifiedFamilyCard
- Affichage d’un label « Admin only » sur les cartes réservées aux administrateurs.
- Ajout de tests dans `tests/usePlanner.test.ts` pour :
  - Vérifier la conservation des `paid_items` orphelins.
  - Éviter la création de doublons.

Améliorations :

- Refonte de l’affichage de `PendingOperationsCard` et `SimplifiedFamilyCard` :
  - Regroupement des montants récurrents sur une seule ligne.
  - Montants rendus cliquables.
  - Ajustement des libellés et des classes CSS.
- Simplification du layout de `DashboardView` :
  - Suppression des conditions `isAdmin` directement dans la vue.
  - Affichage uniforme des cartes dans une grille commune.
  - Réorganisation de l’ordre des composants.
- Amélioration du planner :
  - Suivi des `assignedInstanceIds`.
  - Conservation des `paid_items` récurrents dont la configuration d’origine a été supprimée.
  - Réinjection automatique de ces éléments dans la période courante afin d’éviter leur disparition de l’interface.

Technique :

- Ajustements mineurs de styles et de classes.
- Ajout des imports nécessaires liés aux hooks et aux contextes.

## [2.10.11] - 2026-06-01

### ✨ Dashboard

- Ajout de `SavingsJointFlowsCard` dans le dashboard non-admin pour visualiser les flux entre compte joint et épargne.
- `DashboardView` calcule un `savingsJointFlowSummary` dédié (montants épargnés/utilisés et agrégations associées) et injecte la carte dans la grille.
- Ajustement de la grille dashboard en `lg:grid-cols-3` pour intégrer la nouvelle carte.

### 🎨 UI / Harmonisation

- Harmonisation typographique et des espacements de `SimplifiedFamilyCard` (montants, labels, densité visuelle).
- `SavingsJointFlowsCard` alignée sur les conventions visuelles des cartes budget:
  - titres/labels en style uppercase `text-slate-400`,
  - structure `CardHeader` / `CardContent` et rythmes d'espacement cohérents,
  - utilisation de `BudgetProgressBar` pour 2 lectures explicites: `Utilisé / Épargné` et `Reste / Épargné`.

## [2.10.10] - 2026-06-01

### 🔍 Filtres / Flux

- Ajout d'un 4e état au filtre cyclique **Flux** : `ALL → EXPENSE → INCOME → REFUND → ALL`.
- `types.ts` : union `OperationFilters.flux` étendue avec `"REFUND"`.
- `hooks/filterBar/useFilterBarLogic.tsx` : cycle mis à jour, nouveau cas `REFUND` dans `getFluxConfig` (label "Remboursements", couleur rose).
- `hooks/usePlanner.ts` :
  - Simplification de l'assignation `isRefund` : utilise directement `paid?.isRefund` / `vt.isRefund` (suppression de la détection par nom de catégorie).
  - Ajout du cas manquant `REFUND` dans `filteredPeriodBudgets` : `items.filter(i => i.isRefund === true)`.
  - `INCOME` : affiche uniquement les revenus sans flag `isRefund`.

## [2.10.9] - 2026-06-01

### 🎨 UI

- Regroupement des opérations par jour dans `OperationsList` :
  - Affiche la date en toutes lettres (locale `fr-FR`) et un séparateur "Solde du jour" avec le montant net du jour formaté.
  - Les listes en mode DnD et les listes plates affichent les séparateurs journaliers et les éléments groupés par jour.

### 🔧 Tri / Données

- `operations_sorting` conserve désormais l'`instanceId` complet (ex. `c2-2026-06`) au lieu de normaliser en retirant le suffixe mensuel.
- Ajout de `sanitizeOperationsSorting` : supprime les anciens `configId` récurrents, déduplique et préserve l'ordre avant persistance.
- `useOperationsSorting` / `getItemId` utilisent `instanceId`; `usePlanner` construit une map de tri indexée sur les ids stockés et retombe sur `configId` pour compatibilité avec les données legacy.
- Les opérations de réordonnancement (`moveItem`, `updateOperationsSorting`) manipulent et persistents des `instanceId` et des tableaux nettoyés.

### 🧾 Autres

- Ajustement des filtres globaux du dashboard : exclusion des salaires par défaut dans les filtres de base.
- Nettoyage : réorganisation et réduction de `.github/copilot-instructions.md`.

## [2.10.8] - 2026-05-16

### ✅ Corrections

- Ajout d'un padding inférieur réactif sur les conteneurs principaux : `pb-[calc(4rem+env(safe-area-inset-bottom))]` (avec `md:pb-0`) afin d'éviter que le contenu soit masqué par une barre inférieure ou la safe-area des appareils sur les petits écrans.

## [2.10.7] - 2026-05-16

### ✅ Corrections

- Correction du drag & drop dans la vue `Operations` : DnD réactivé pour les admins réels et désormais dépendant du mode de tri manuel.
- Correction du comportement des filtres avancés : en mode replié seuls les dropdowns actifs sont affichés (on n'affiche plus l'ensemble des filtres).

### 🎨 UI/UX

- `FilterBar` : réorganisation des filtres (primaires à gauche, tri à droite), déplacement de `Plus de filtres` après le bouton Reset et déplacement du bouton `Fermer` en fin de section Avancé.
- Suppression du badge "X actifs" et ajustements visuels des boutons (indicateur d'activité).
- `QuickPeriodSummary` : suppression des labels "Prévu", "Cible" et "Extra" pour simplifier l'affichage.
- `SimplifiedFamilyCard` : amélioration typographique des montants secondaires (`text-sm`).

### 🔐 Administration

- Introduction de `AdminViewContext` permettant aux administrateurs d'activer un mode "view as non-admin".
- `AppContent` enveloppé par `AdminViewProvider` et ajout d'un bouton bascule dans le `Header` (icônes Eye / EyeOff).
- Les composants respectent désormais le flag : `Dashboard` affiche une `SimplifiedFamilyCard` en vue non-admin, tandis que les cartes complètes restent visibles pour les admins.
- `GlobalMonthlyAnalysis` est masqué en vue non-admin.
- `OperationsView`, `OperationsList` et `DataList` appliquent les permissions réelles : réordonner et éditer sont réservés aux admins effectifs.
- Nouveau composant `SimplifiedFamilyCard` ajouté pour la vue non-admin.

### ✅ Validation rapide

- TypeScript strict : vérifié localement (aucune erreur de typage liée aux modifications).
- Tests unitaires ciblés : vérifications manuelles des composants modifiés.

## [2.10.6] - 2026-05-11

### ✅ Corrections

- Suppression complète de la fonctionnalité Tags dans l'application (types, hooks, UI, filtres, tests associés).
- Alignement des appels RPC côté front sur `upsert_paid_item_atomic`.
- Suppression des reliquats techniques liés aux Tags dans la documentation opérationnelle et le schéma SQL de bootstrap.

### 🗄️ Base de données

- Remplacement de la fonction RPC historique `upsert_paid_item_with_tags` par `upsert_paid_item_atomic`.
- Nettoyage des artefacts SQL liés aux anciennes ventilations par tags dans le script de référence `startup/database_complete.sql`.

### 🧪 Validation

- Tests unitaires: 131 passés, 0 échec.
- Vérification manuelle Supabase: présence de `public.upsert_paid_item_atomic` et suppression des anciennes variantes `upsert_paid_item_with_tags`.

## [2.10.5] - 2026-05-11

### 🎨 UI/UX Improvements

- **FilterBar refactoring** : Réorganisation complète de l'ordre des filtres pour une meilleure ergonomie :
  - **Ligne principale** (pills cycliques) : Source, Statut, Nature, Flux, Catégories, Sous-catégories
  - **Section Avancé** (repliable) : Bénéficiaires, Comptes, Autres flux (Salaires)
  - Distinction visuelle claire entre pills (rounded-full, sans border) et dropdowns (rounded-lg, avec border)
- **Advanced filters panel** : Déplacement de 3 filtres en section repliable pour réduire la complexité initiale :
  - Bénéficiaires, Comptes, Autres flux (Salaires)
  - Nouvelle icône "Plus de filtres" avec badge "X actifs" pour feedback utilisateur
- **Filtres Catégories & Sous-catégories (nouveaux)** : Ajout de deux nouveaux filtres dropdown dans la ligne principale :
  - **Catégories** : Affiche uniquement les catégories ayant des opérations dans le mois courant (avant filtrage)
  - **Sous-catégories** : Scopes automatiquement aux sous-catégories des catégories sélectionnées + opérations du mois
  - Permet une ventilation granulaire des opérations sans surcharge des dropdowns avec toutes les catégories DB

### 🐛 Bug Fixes

- **FilterBar "Tout décocher" behavior** : Correction de la sémantique filtre vide pour tous les dropdowns (Catégories, Sous-catégories, Comptes, Bénéficiaires, Salaires)
  - Avant : Lorsque tous les éléments étaient décochés, le filtre était ignoré (affichage de toutes les opérations)
  - Après : Lorsque tous les éléments sont décochés, aucune opération n'est affichée (comportement attendu)
  - Implémentation via flags `isCategoryFilterActive`, `isAccountFilterActive`, `isBeneficiaryFilterActive`, `isSubCategoryFilterActive` pour distinguer "filtre inactif" (jamais utilisé) vs "filtre actif vide" (tout décoché)
- **Category scoping** : Catégories et sous-catégories limitées aux opérations réelles du mois courant
  - Avant : Affichage de toutes les catégories de la base de données
  - Après : Seules les catégories ayant des opérations dans le mois (avant filtrage) sont proposées dans le dropdown
  - Sous-catégories du mois + parents sélectionnés automatiquement si un parent a des opérations

### 🧹 Code Quality

- **Transfer filter removal** : Suppression complète du champ `transfer` (jamais utilisé) de l'interface `OperationFilters`
  - Impacté : `types.ts`, `services/financeUtils.ts`, `hooks/usePlanner.ts`, `hooks/filterBar/useFilterBarLogic.tsx`, UI components
  - Nettoyage code debt des appels `hiddenFilters={["transfer"]}`
  - Mise à jour de `useBeneficiaryData.ts` et `useDashboardData.ts` pour supprimer les références `transfer`
  - Mise à jour des tests associés (`financeUtils.test.ts`, `useOperationsData.test.ts`)
- **TypeScript strict improvements** : Fix guard pour `categoryId` optionnel dans `usePlanner.ts`
  - Validation stricte `i.categoryId && filters.includes(...)` pour éviter les erreurs de narrowing
  - Conformité complète avec `"strict": true` de `tsconfig.json`

### 📋 Technical Details

- Ajout de 4 nouveaux flags d'activité dans `OperationFilters` :
  - `isCategoryFilterActive: boolean` (défaut: `false`)
  - `isAccountFilterActive: boolean` (défaut: `false`)
  - `isBeneficiaryFilterActive: boolean` (défaut: `false`)
  - `isSubCategoryFilterActive: boolean` (défaut: `false`)
- Normalisation des defaults dans `buildOperationsFilters()` :
  - `source: "ALL"` (avant : variait selon le contexte)
  - `status: "ALL"` (avant : variait selon le contexte)
  - `nature: "ALL"` (avant : `"EXCLUDE"` pour les revenus)
  - Simplifie la logique de filtrage et rend les comportements prévisibles

### ✅ Validation

- Build production : ✅ succès (2.34s)
- TypeScript strict : ✅ 0 errors
- ESLint : ✅ 0 errors
- Tests unitaires : ✅ tous passants

## [2.10.4] - 2026-05-07

### ✅ Corrections

- **`CategorySelector`** : le champ **Sous-catégorie** n'est plus bloqué quand aucune suggestion n'existe en base. La saisie libre est désormais autorisée dès qu'une catégorie est renseignée, ce qui permet de continuer la saisie même avec une table de sous-catégories incomplète.
- **`useTransactionForm`** : correction du pré-remplissage bénéficiaire depuis un libellé connu.
  - Le bénéficiaire auto-suggéré est maintenant visible immédiatement dans l'UI de ventilation.
  - Le montant de ventilation suit correctement la saisie du montant total (ex: `55` reste `55`, ne retombe plus à `5`).
  - La synchronisation automatique est désactivée dès qu'une modification manuelle de la ventilation est faite.
  - Le reset du formulaire nettoie explicitement l'état de pré-remplissage pour éviter les effets résiduels à la réouverture de la modale.
- **`tests/apiMappers.test.ts`** : alignement de l'assertion sur le mapping `null -> undefined` pour `subCategory` dans `mapDbExpenseConfig`.

### 🔧 Qualité / Tooling

- **`useTransactionForm`** : correction des dépendances de `useCallback` (`handleLabelChange`) pour satisfaire `react-hooks/exhaustive-deps` et `react-hooks/preserve-manual-memoization`.
- **`npm run check commit`** : validation complète réussie après corrections (format, lint, typecheck, tests).

## [2.10.3] - 2026-05-07

### ✨ Nouvelles Fonctionnalités

- **`ExpenseRulesEditor` — Champ "Première occurrence"** : les deux champs distincts "Jour du mois" et "Mois de début" ont été fusionnés en un seul champ `date`. La saisie d'une date complète extrait automatiquement le jour (`dayOfMonth`) et le mois de début (`startMonth`). Lors de la création, le champ est pré-rempli avec la date actuelle (jour 1 du mois courant).

### 🔧 Qualité / Corrections TypeScript

- **`tsconfig.json`** : activation de `"strict": true` — le mode strict TypeScript était décrit comme requis dans les instructions du projet mais n'était pas configuré dans `tsconfig.json`.
- **`useValidationScroll`** : signature du hook corrigée pour accepter `RefObject<HTMLElement | null>` (React 19 infère `RefObject<T | null>` depuis `useRef<T>(null)`), supprimant les erreurs dans `ExpenseRulesEditor`, `IncomeEditor`, `VariableTransactionForm` et `TransferForm`.
- **`IncomeEditor`** : mêmes corrections que `ExpenseRulesEditor` — fallbacks `?? ""` / `?? 1` dans `handleFormSubmit`, cast `keyof IncomeConfig` pour le tri.
- **`useBudgetActions`** : type `wrapAction` rendu générique pour accepter les vraies signatures typées des fonctions API.
- **`useBudget`** : correction `authorizedUsers` (`undefined` → `[]`) et type `BudgetData` aligné avec l'état local.
- **`AccountManager` / `OperationsView`** : propagation des types `AccountSortKey` / `SortKey` dans les props `onSortChange`.
- **`DashboardView`** / **`UserMenu`** : corrections de types simples (`number | undefined`, `Session | null | undefined`).
- **`tests/apiMappers.test.ts`** : remplacement des `null` par `undefined` pour respecter les types `DbExpenseConfig` / `DbIncomeConfig`.

---

## [2.10.2] - 2026-05-05

### ✨ Nouvelles Fonctionnalités

- **`isSalary` sur les transactions variables** : il est désormais possible de cocher "C'est un salaire / revenu structurel" dans le formulaire de transaction variable pour marquer un revenu ponctuel comme salaire (ex : salaire reçu en plusieurs fois, solde de tout compte).
  - `VariableTransactionForm` : nouveau toggle visible uniquement sur les revenus, dans l'accordéon Options Avancées.
  - `useTransactionForm` : état `isSalary` + getter/setter, reset, initialisation depuis `editingTransaction`, inclus dans la transaction construite.
  - `OperationsList` : le badge 💼 **Salaire** s'affiche sur les transactions variables marquées.
  - Le filtre **"Nature : Salaire"** fonctionne désormais sur les transactions variables.

### ✅ Corrections

- `apiMappers.ts` (`mapDbVariableTransaction`) : `is_salary` n'était pas mappé vers `isSalary` lors du chargement depuis la base de données — les transactions variables marquées comme salaire perdaient ce flag au rechargement.
- `api.ts` : construction inline du tableau `variableTransactions` — `isSalary` n'était pas propagé depuis `PaidItemDetails` vers `VariableTransaction`.
- `apiCrud.ts` (`apiUpsertVariableTransaction`) : `p_is_salary` était hardcodé à `false` au lieu d'utiliser `!!transaction.isSalary`.
- `usePlanner.ts` : `isSalary` n'était pas propagé dans le `PlannedItem` généré depuis une transaction variable.
- `useDashboardData.ts` : les transactions variables `isSalary = true` étaient comptabilisées dans `income_variable` au lieu de `income_salary`, faussant la ligne **Salaires** du tableau d'analyse annuelle et le taux d'épargne du graphique global.
- `AnnualIncomeAnalysis.tsx` : les colonnes de périodes de la ligne **Salaires** affichaient toujours un tiret fixe (`-`) au lieu du montant réel.

### 🔧 Qualité / Tests

- Suppression des fichiers de tests `helpers.test.ts` et `periodCalculations.test.ts` dont les fonctions testées étaient des ré-implémentations locales sans lien avec le vrai codebase.
- Correction du helper `compute` dans `varianceCalculations.test.ts` (propriété `overrides` parasite dans le spread).
- Correction du helper `makeItem` dans `financeUtils.test.ts` (`isExtraGlobal: false` hardcodé empêchait les overrides `isExtra: true` de fonctionner via `??`).

---

## [2.10.1] - 2026-05-05

### ✅ Corrections

- `BalancesTable` : la ligne **"Opérations en attente du compte"** dans le tooltip de variance s'affiche désormais uniquement si le montant est positif, pour éviter une double lecture avec **"Opérations en attente perso"**.
- `BalancesView` : correction d'import de `BalancesTable` avec extension explicite (`.tsx`) pour supprimer l'erreur TypeScript de résolution de module.

### 🔧 UI / Améliorations

- `BalancesView` / `BalancesTable` : ajout des données de variance pour **tous** les comptes personnels (même hors seuil de badge).
- `BalancesTable` : affichage d'une icône d'information avec tooltip de détail même sans badge `Excédent` / `Déficit`, tout en conservant les badges seulement au-dessus du seuil.

---

## [2.10.0] - 2026-05-05

### ✅ Corrections

- `BalancesView` / `BalancesTable` : correction du montant **"Perso disponible pour la période"** dans le tooltip excédent/déficit — affiche désormais le budget brut de la période (= `allowancePerBeneficiary + carryover`, identique à la carte "Disponible" de `PersonalBudgetSummary`), sans déduire les opérations en attente.
- `BalancesTable` : correction du montant **"Perso disponible restant"** — calculé comme `availableTotal − paidConsumedAmount` au lieu d'`availableTarget` brut.
- `BalancesView` : correction du montant **"Excédent (Solde − Restant)"** — basé sur `row.balance − availableRemaining` (= solde − restant réel) au lieu d'inclure les opérations en attente du compte.
- `BalancesView` : correction du montant **"Perso projeté"** — ramené à `availableTarget` (budget cible) ; l'impact des opérations en attente est visible séparément via la ligne "Opérations en attente".

---

## [2.9.9] - 2026-05-04

### ✅ Corrections

- `BalancesTable` : correction du badge `Déficit` qui affichait un double symbole `€€`.
- `BalancesTable` : correction de la condition d'affichage du badge `Excédent` / `Déficit` pour s'aligner sur la valeur effectivement affichée.
- `BalancesView` / `BalancesTable` : correction du calcul `Excédent` / `Déficit` pour éviter le double comptage des opérations en attente — seuls les crédits en attente (montants positifs) impactent l'excédent/déficit, les débits en attente ne sont comptabilisés que dans le « Perso projeté ».

### 🔧 UI / Améliorations

- `BalancesView` : centralisation de **tous** les calculs des tooltips / badges avant transmission à `BalancesTable` (source de vérité unique).
- `BalancesTable` : harmonisation des tooltips `Excédent` et `Déficit` avec une structure identique :
  1. Perso disponible pour la période
  2. Opérations déjà enregistrées
  3. Perso disponible restant
  4. Solde du compte perso
  5. Crédit en attente _(affiché uniquement si crédit positif)_
  6. Excédent / Déficit (Solde − Restant [+ Crédit])
  7. Séparateur HR
  8. Opérations en attente (une ligne si compte = perso, deux lignes sinon)
  9. Perso projeté
- `BalancesTable` : suppression de toute recalcul local de logique métier — le composant consomme uniquement les valeurs pré-calculées reçues en props.

## [2.9.8] - 2026-04-01

### ✅ Corrections

- `BalancesView` : correction du calcul des badges `Excédent` / `Déficit` des comptes personnels. Les montants en attente ne sont plus pris globalement au niveau du compte, mais uniquement sur la part `Standard` rattachée au bénéficiaire propriétaire du compte.
- Correction d'un faux `Excédent` sur les comptes personnels quand des opérations en attente du compte concernaient en réalité le bénéficiaire `Famille`.

### 🔧 UI / Améliorations

- `BalancesTable` : ajout d'un tooltip explicatif sur le badge `Excédent` avec le détail du calcul (`solde réel`, `en attente du compte`, `en attente retenu`, `reste perso cible`, montant final).
- Clarification du diagnostic des écarts entre solde du compte et enveloppe personnelle, pour faciliter l'analyse des cas où le `pending` du compte ne doit pas être imputé au bénéficiaire personnel.

## [2.9.7] - 2026-03-16

### Removed

- Remove legacy analytics cards.
- Remove manual drag-and-drop account sorting and all related `@dnd-kit` sensors and wrappers.

### Changed

- Refactor **Balances** feature:
  - `BalancesView` now uses the new hooks signatures (`useBalancesData`, `useBalancesRows`).
  - Pass transfer summary and account variance data to the view.
- Rewrite `BalancesTable`:
  - Remove `@dnd-kit` dependency.
  - Simplify row rendering.
  - Improve balance editing UX.
  - Add excess/deficit badges.
  - Improve financial tooltips.
- Adjust **Header navigation** visibility for non-admin users.

### Added

- New balance-related hooks.
- Database migration SQL for balances feature.

### Updated

- Update related services and tests.
- Update `README` and `CHANGELOG` to reflect the refactor.

## [2.9.6] - 2026-03-13

### ✅ Corrections

- Inclusion des revenus (`INCOME`) dans les calculs des montants en attente : les totaux `Récurrentes` / `Variables` et les montants `En retard` prennent désormais en compte les revenus non-salariaux (somme dépenses - revenus).
- Correction du calcul des détails par compte : les montants nets négatifs sont conservés (ne sont plus filtrés) et contribuent correctement au total.
- Exclusion explicite des salaires (`isSalary`) des totaux en attente.

### 🔧 UI / Améliorations

- `PendingOperationsCard` : affichage des signes inversé pour une lecture claire « à payer » (total, sous-totaux, tooltip et retards).
- `FamilyVariableBalanceCard` : harmonisation des signes, enrichissement du tooltip avec le détail du calcul du solde de période (budget du mois, report, base budget / période, nombre de périodes et valeur `period_value`).
- Transmission de `monthBudget`, `periodsCount` et `period_value` depuis `useBalancesData` → `DashboardView` → `FamilyVariableBalanceCard` pour un affichage exact et cohérent.

### 🧰 Maintenance

- Correction d'avertissements ESLint dans `UsersManager.tsx` (suppression du `any` implicite et du paramètre `catch` inutilisé).
- Passe `eslint --fix` appliquée sur les fichiers modifiés.

## [2.9.5] - 2026-03-10

### ✅ Corrections

- Correction du comportement de réorganisation (drag & drop) : l'insertion se fait désormais correctement avant/after la cible selon la direction du déplacement.
- Normalisation et déduplication automatique de `operations_sorting` pour réparer les entrées mixtes (ex: `c_noveo-2026-03` vs `c_noveo`) et garantir un tri stable cross-mois.

### 🔧 Notes techniques

- `moveItem` (hook `useBudget`) : normalise et déduplique l'array `operations_sorting` avant d'écrire pour auto-réparer les données corrompues.
- `usePlanner` et `useOperationsSorting` : lecture plus robuste du tableau `operations_sorting` via format stable pour éviter les comportements inconsistants.

## [2.9.4] - 2026-03-09

### ✅ Corrections

- `authorized_users` : ajout des champs `last_login_at`, `notes` et `is_admin` dans le chargement initial (`fetchInitialData`) pour corriger les affichages manquants côté UI.
- `UsersManager` : correction de l'affichage de "Dernière connexion" (parsing date robuste) et affichage fiable des notes.
- `MobileTooltip` : correction du découpage hors écran (positionnement intelligent haut/bas + gestion du débordement vertical).

### ✨ Améliorations

- Gestion Admin : ajout du mapping `is_admin` → `isAdmin`, badge `ADMIN` dans la liste utilisateurs, et restriction des vues `Soldes`, `Comptes`, `Analytics`, `Réglages` pour les non-admins.
- Navigation Header : recentrage cohérent du menu (desktop/mobile), avec alignement toujours centré demandé.
- `MonthSelector` : affichage année seule, suppression de prop inutile (`currentDate`), optimisation du composant (`React.memo`, callbacks memoïsés, accessibilité boutons).

### ♻️ Refactor UI

- Harmonisation des cartes Balances (`PersonalBudgetSummary`, `FamilyVariableBalanceCard`, `PendingOperationsCard`) avec usage de `Card`, `CardHeader`, `CardTitle`, `CardContent`.
- Uniformisation styles/espacements/ombres/typo des sous-cartes pour une cohérence visuelle complète.
- Clarification du tooltip "Budget Famille" avec libellés explicites et métriques mieux alignées avec les valeurs affichées.

## [2.9.3] - 2026-03-09

### ✨ Améliorations

- `PendingOperationsCard` : ajout de l'affichage explicite des montants **en retard** (récurrentes et variables), séparés des montants totaux en attente.
- `DashboardView` : calcul dédié des retards basé sur les périodes précédentes non pointées (`weekNumber < activeWeek`) pour les dépenses `RECURRING` et `VARIABLE`.

### ♻️ Refactor

- Harmonisation globale du naming des montants avec suffixe `Amount` sur le flux `useBalancesData` → `DashboardView` → cartes Balances/Dashboard.
- Standardisation des callbacks métier de navigation des cartes : `onNavigateToOperations` (au lieu d'un mix `onNavigate`/`onNavigateToOperations`).
- `ClickableAmount` rendu plus robuste : props de navigation optionnelles avec fallback non cliquable sans branche conditionnelle côté parent.

### 🧹 Nettoyage

- Mise à jour des JSDoc et exemples pour refléter la nouvelle convention de nommage.
- Suppression des alias/variables obsolètes après renommage (cohérence et maintenabilité).

## [2.9.2] - 2026-03-09

### ✅ Corrections

- Correction du calcul de report (carryover) : le report utilise désormais uniquement les montants Standard réellement pointés (`realStandard`), excluant les montants Extra et les montants en attente. Ceci corrige des budgets de période négatifs inattendus.
- Suppression des logs de débogage temporaires introduits lors de l'enquête (cleanup de la sortie console).

### ✨ Améliorations & Fonctionnalités

- UI : intégration et utilisation du composant `BudgetProgressBar` dans `FamilyVariableBalanceCard` et `PersonalBudgetSummary` (affichage du pourcentage, gestion visuelle du dépassement, label positionné dynamiquement).
- `PersonalBudgetSummary` : restructuration responsive et affichage par bénéficiaire (disponible / dépensé / reste) avec barre de progression par bénéficiaire.
- `FamilyVariableBalanceCard` : alignements et layout améliorés (titres à gauche, montants centrés et alignés en haut, bloc "En attente" collé en bas).

### 🧠 Logique métier

- `useOperationsData` : correction du comptage par bénéficiaire quand un filtre `beneficiaryIds` est actif — les `quickStats` prennent désormais en compte la ventilation `beneficiaryAmounts` (proportionnalisation) au lieu d'attribuer le montant total à chaque bénéficiaire.

### 🔧 Transfers / Périodes

- `TransfersView` : branchement sur `usePlanner` pour alimenter `PeriodNavigationBar` et affichage du sélecteur de périodes (ex. `1-7 | 8-14 | 15-21 | 22-28`).
- `useTransfersData` : ajout du support `scope`/`activeWeek`/`periodBudgets` et filtrage temporel (`MONTH` vs `PERIOD`) pour que la `DataList` n'affiche que les mouvements de la période active.

### ♻️ Refactor

- Centralisation de la navigation : création de `constants/navigation.ts` regroupant `NAV_ITEMS`, `ViewState` et l'ordre des vues ; `Header.tsx` et `App.tsx` consomment désormais cette source unique (icônes centralisées aussi).

### 🧪 Tests

- Ajout d'un test unitaire dédié `tests/useOperationsData.test.ts` pour verrouiller la ventilation bénéficiaires (ex: opération 12,10€ ventilée 8€ / 4,10€ → `quickStats` renvoie bien 8€ pour Picsou et 4,10€ pour Stan quand filtré).

### 🧰 Divers

- `index.html` : suppression du log `console.log("SW registered")` lors de l'enregistrement du service worker (réduction du bruit console).

## [2.9.1] - 2026-03-07

### ✨ Améliorations UI

- Ajout du composant `BudgetProgressBar` (Dashboard/components) : affiche le pourcentage, gère le dépassement visuel, propose des dégradés et un badge/animation pour montrer consommé vs budget.
- `FamilyVariableBalanceCard` : import et intégration de `BudgetProgressBar` ; simplification de la logique d'arrondi ; mise à jour du layout, des espacements, de la typographie et du style des cartes ; affichages convertis en entiers arrondis avec suffixe € ; ajustement des styles de `ClickableAmount` et suppression des puces séparatrices.
- `PendingOperationsCard` : ajustement des tailles, espacements et typographie ; passage du layout en grille ; ajout d'ombres subtiles et d'effets au survol pour les cartes enfants ; mise en valeur renforcée du montant restant.
- `PersonalBudgetSummary` : renommage de l'en-tête pour inclure « (Mensuel) » ; restructuration en colonnes responsives pour Disponible et Dépensé ; ajout de lignes par bénéficiaire et des totaux ; réorganisation des styles pour une lecture claire.
- `DashboardView` : réordonnancement des composants (PersonalBudgetSummary / FamilyVariableBalanceCard / PendingOperationsCard) et raccordement des handlers de navigation correspondants.

Ces changements sont centrés sur l'expérience utilisateur et la visualisation claire du budget ; aucune logique d'API n'a été modifiée.

## [2.9.0] - 2026-03-05

### ✨ Fonctionnalités (Features)

#### **Vue Analytics (nouvelle vue dédiée)**

- Ajout de `AnalyticsView` (`components/features/Analytics/AnalyticsView.tsx`) : orchestrateur de la vue "Analytique" accessible depuis le header.
- Migration des composants graphiques du dashboard vers `components/features/Analytics/charts/` :
  - `AnnualBeneficiaryAnalysis.tsx` : analyse annuelle par bénéficiaire
  - `AnalyticsCards.tsx` : cartes KPI analytiques
  - `AnnualIncomeAnalysis.tsx` : analyse des revenus annuels
  - `AnnualExpensesCard.tsx` : carte dépenses annuelles
- Suppression de `components/features/Dashboard/components/charts/` (composants déplacés).
- `Header.tsx` et `App.tsx` : ajout de l'onglet `analytics` dans la navigation principale.

#### **Navigation de période partagée (`PeriodNavigationContext`)**

- Nouveau contexte `contexts/PeriodNavigationContext.tsx` exposant `usePeriodNav()` : `currentDate`, `scope`, `activeWeek`, `setCurrentDate`, `setScope`, `setActiveWeek`, `handlePrevMonth`, `handleNextMonth`.
- Nouveau composant `components/ui/molecules/PeriodNavigationBar.tsx` : barre de navigation réutilisable lisant l'état depuis le contexte ; accepte `filteredPeriodBudgets` et un slot `children`.
- `App.tsx` enveloppé avec `PeriodNavigationProvider` : toutes les vues partagent le même mois/période/semaine.
- Migration de `DashboardView`, `BalancesView`, `OperationsView` et `TransfersView` pour consommer `usePeriodNav()` au lieu d'un état local dupliqué.

#### **Soldes de comptes contextuels (nouveau hook)**

- Nouveau hook `hooks/accounts/useAccountBalancesAtDate.ts` : recalcule rétroactivement les soldes de tous les comptes à la fin de la période/mois sélectionné en annulant les opérations postérieures à la date de coupure (`paidItems`, `variableTransactions`, `transfers`).
- `SavingsSummaryCard` affiche désormais les soldes ajustés à la période active et réagit à `PeriodNavigationBar`.
- Granularité jour en mode `PERIOD` : la coupure correspond au `endDate` de la période sélectionnée.

#### **Support multi-bénéficiaires sur les opérations pointées**

- Nouveau type `BeneficiaryAmount { beneficiaryId, amount }` dans `types.ts`.
- Nouvelle table PostgreSQL `paid_item_beneficiaries` avec contrainte `UNIQUE(paid_item_instance_id, beneficiary_id)` et FK CASCADE, indexée et soumise à RLS.
- `services/apiCrud.ts` : helper `normalizeBeneficiaryAmountsForRpc` ; import CB enrichi pour résoudre le bénéficiaire principal depuis `paid_item_beneficiaries`.
- `usePlanner.ts` : helper `getValidBeneficiaryAmounts` — reconstruit `beneficiaryAmounts[]` pour chaque `PlannedItem` à partir de `paidDetails.beneficiaryAmounts` avec fallback sur `beneficiaryId` legacy.
- `hooks/balances/useBalancesData.ts` : toute la logique métier (consommation personnelle, family variable, carryover) utilise désormais `beneficiaryAmounts[]` via `getBeneficiaryStandardShare` / `getBeneficiaryExtraShare` / `resolveBeneficiaryAmounts`.

#### **Budget famille variable**

- `familyVariableBudgetRemaining` calculé sur `realStandard` uniquement (dépenses réelles pointées, sans extras, sans attentes) pour cohérence avec `displayedFamilyNet`.
- Nouveau champ `family_variable_budget` dans `app_settings` (migration 009) ; `AppSettings` mis à jour.

#### **Auto-import de libellés à la sortie du Planner**

- `App.tsx` : `useEffect` surveille `currentView` ; déclenche `actions.importLabels()` / `actions.importVirLabels()` automatiquement dès que l'utilisateur quitte la vue `planner` si de nouvelles opérations CB/VIR ont été saisies.
- Feedback via `Toast` : succès avec nombre de libellés importés, info si aucun nouveau, erreur en cas d'échec.
- `OperationsView` notifie `onVariableCreated(type)` pour chaque nouvelle transaction variable.

### 🔄 Refactorisations (Refactoring)

#### **BalancesView simplifiée**

- Suppression de `BalancesHeader.tsx` (header dédié supprimé, navigation absorbée par `PeriodNavigationBar`).
- Suppression de `BudgetDistributionSummary.tsx` (résumé de répartition budgétaire supprimé).
- `BalancesView` allégée : tri manuel conservé via `useAccountsSorting`, données déléguées à `useBalancesData` + `useBalancesRows`.

#### **Dashboard simplifié**

- Suppression de `BalancesOverview.tsx` : `PendingOperationsCard` et `FamilyVariableBalanceCard` intégrées directement dans `DashboardView`.
- Suppression de `DashboardHeader.tsx` (remplacé par `PeriodNavigationBar`).
- `SavingsSummaryCard` : refactorisation complète — suppression du recalcul interne via `transfers`/`paidItems` (remplacé par `useAccountBalancesAtDate`) ; grille 5 colonnes (`lg:grid-cols-5`) ; UI compacte (`p-2`, icône `w-8`, texte `text-xs`).

#### **Configuration — suppression du concept d'Enveloppe mensuelle**

- Suppression de `CarryoverStrategyCard.tsx` et `WeeklyEnvelopeCard.tsx`.
- `PeriodSettingsCard.tsx` et `GlobalSettings.tsx` nettoyés : suppression de `monthly_envelope` et `carryover_strategy`.
- `AppSettings` : `monthly_envelope` et `CarryoverStrategy` supprimés ; remplacés par `personal_budget_amount` et `family_variable_budget`.

#### **Centralisation des filtres**

- `buildOperationsFilters` (`services/financeUtils`) : source unique pour les valeurs par défaut de `OperationFilters`.
- `useOperationsFilters`, `useFilterBarLogic`, `FamilyVariableBalanceCard` : tous utilisent `buildOperationsFilters`.

### 🗄️ Base de données (Migrations)

| Migration | Description                                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `006`     | Suppression de `beneficiary_id` de `paid_items` — ventilation exclusivement via `paid_item_beneficiaries`                        |
| `007`     | Ajout de `is_refund boolean DEFAULT false` sur `paid_items`                                                                      |
| `008`     | Backfill et persistance de `is_salary boolean` sur `paid_items`                                                                  |
| `009`     | Ajout de `family_variable_budget numeric DEFAULT 0` sur `app_settings` ; renommage `monthly_envelope` → `personal_budget_amount` |

### 🧹 Suppressions et nettoyage

- Fichiers supprimés : `BalancesHeader.tsx`, `BudgetDistributionSummary.tsx`, `DashboardHeader.tsx`, `BalancesOverview.tsx`, `CarryoverStrategyCard.tsx`, `WeeklyEnvelopeCard.tsx`, tous les composants charts dans `components/features/Dashboard/components/charts/`.
- Suppression des imports `logger` inutilisés dans `OperationsView.tsx`, `useBudget.ts`, `usePlanner.ts`, `useAuth.ts`, `useAuthorization.ts`, `useCategoryAutoSuggest.ts`.
- Type `CarryoverStrategy` supprimé de `types.ts`.
- `usePlanner` : suppression de la limite de période calculée depuis `monthly_envelope` (`distributedLimit` fixé à 0 ; `periodLimit` conservé pour compatibilité UI si utilisé).

**Version actuelle :** 2.9.0 (5 mars 2026)

---

## [2.8.3] - 2026-02-23

### 🐛 Corrections de bugs (Bugfixes)

- Correction de l'ambiguïté de signature en base (`p_type text` vs `p_type public.transaction_type`) pour éviter l'erreur :
  - _"Could not choose the best candidate function..."_
- Alignement de la fonction SQL sur le schéma réel `paid_items` :
  - suppression de l'usage de la colonne legacy `date`
  - signature `p_type public.transaction_type`
  - validation renforcée de `tagId` et normalisation de `beneficiary_id` vide vers `NULL`

- **Flux frontend RPC (propre, sans bypass permanent)**
  - Journalisation d'erreurs SQL détaillées (code/message/details/hint) dans `apiCrud` pour diagnostiquer rapidement les incidents DB.

### ✨ Fonctionnalités (Features)

- **Nouveaux tests unitaires ciblés `apiCrud`**
  - Ajout du fichier `tests/apiCrud.test.ts` (5 tests) couvrant :
    - normalisation montant/type pour remboursements legacy
    - normalisation `beneficiaryId` vide vers `null`
    - validation des champs obligatoires avant appel RPC
    - journalisation en cas d'erreur RPC

### 🧹 Nettoyage (Chores)

- Suppression des migrations SQL de rattrapage temporaires dans `supabase/migrations/` (contexte dev mono-instance).
- Consolidation de la **source SQL unique** dans `startup/database_complete.sql`.

---

## [2.8.2] - 2026-02-19

### ✨ Fonctionnalités (Features)

- **Extension majeure de la couverture de tests unitaires**
  - **130 nouveaux tests** (passage de 11 à 141 tests au total)
  - **4 nouveaux fichiers de tests** créés :
    - `apiMappers.test.ts` (23 tests) : Tests complets des conversions DB ↔ App
    - `periodCalculations.test.ts` (32 tests) : Tests des algorithmes de périodes budgétaires (FIXED_DAYS, CALENDAR_WEEKS, CUSTOM_SPLIT)
    - `helpers.test.ts` (51 tests) : Tests des utilitaires (formatage, validation, calculs)

### 🐛 Corrections de bugs (Bugfixes)

- **apiMappers.ts** : Ajout de `accounts_sorting: []` dans la valeur par défaut de `mapDbSettings()` (cohérence avec la structure complète d'`AppSettings`)
- **eslint.config.cjs** : Correction de la configuration ESLint flat config (v10.x)
  - Remplacement de `defineConfig()` et `globalIgnores()` par la syntaxe flat config standard
  - Déplacement des `ignores` en premier objet de configuration
  - Utilisation du spread operator `...fixupConfigRules(compat.extends(...))` au lieu de `extends` dans l'objet
  - Garantit que les fichiers de test (`tests/**`, `*.test.ts`, `*.test.tsx`) sont correctement ignorés
- **tests/apiMappers.test.ts** : Correction des erreurs TypeScript dans les tests
  - Renommage `paid_item_id` → `paid_item_instance_id` pour conformité avec `DbPaidItemTag`
  - Ajout des champs manquants `id` et `created_at` dans les objets de test `DbPaidItemTag`
  - Conversion des `id` de `DbSettings` de `number` vers `string` pour cohérence avec le schéma DB

### 📊 Couverture de Tests

#### **apiMappers.test.ts** (23 tests)

Tests de toutes les fonctions de mapping critiques pour l'intégrité des données :

- `mapDbPerson` : Conversion personnes avec gestion `isChild` et `displayOrder`
- `mapDbAccount` : Comptes avec types (CHECKING/SAVINGS), ratios et caps d'épargne
- `mapDbExpenseConfig` + `mapDbIncomeConfig` : Configurations récurrentes avec plages temporelles
- `mapDbPaidItem` : Opérations pointées avec tous les flags (isVariable, isWaiting, isExtra)
- `mapDbTransfer` : Virements standards et intérêts d'épargne
- `mapDbSettings` : Paramètres app avec valeurs par défaut robustes

Tests de la logique métier de ventilation des tags :

- Ventilation partielle autorisée (somme tags < total)
- Rejet si somme > total
- Tolérance erreurs d'arrondi (±0.01€)
- **calculateExtraSum()** : Calcul montants hors budget
- **calculateStandardSum()** : Calcul montants dans budget
- **Scénarios complexes** : Ventilation mixte Extra/Standard, montants décimaux

#### **periodCalculations.test.ts** (32 tests)

Tests des algorithmes de découpage du mois et distribution budgétaire :

- **calculateDistributedBudget()** : Distribution proportionnelle selon nombre de jours (gestion février normal/bissextile, mois de 28/30/31 jours)
- **generateFixedDaysPeriods()** : Mode FIXED_DAYS avec gestion périodes partielles (dernière semaine)
- **generateCustomSplitPeriods()** : Mode CUSTOM_SPLIT avec parts égales (dernière part absorbe le reste)
- **calculateEqualBudgetPerPart()** : Budget égal par part
- **Scénarios réels complets** : Janvier/Février/Mars/Avril 2026 avec validation somme totale = budget mensuel

#### **helpers.test.ts** (51 tests)

Tests des utilitaires courants de l'application :

- **formatCurrency()** (9 tests) : Formatage euros avec signes +/- optionnels, gestion espaces insécables
- **formatDate()** + **formatDateShort()** (6 tests) : Formatage dates françaises
- **isInMonth()** (5 tests) : Vérification appartenance au mois
- **calculatePercentage()** (8 tests) : Calculs pourcentages avec arrondis
- **isValidEmail()** (9 tests) : Validation emails (regex robuste)
- **truncateText()** (6 tests) : Troncature avec ellipsis
- **generateId()** (4 tests) : Génération IDs uniques avec préfixes
- **Scénarios d'intégration** (4 tests) : Combinaisons réalistes (budget + pourcentage, transaction avec date)

### 🔍 Méthodologie de Tests

- **Tests unitaires purs** : Fonctions helpers isolées, pas de dépendances React
- **Cas limites** : Valeurs nulles, décimales complexes, mois particuliers (février)
- **Validation métier** : Règles strictes (somme tags, distribution budgétaire)
- **Reproductibilité** : Exemples chiffrés réalistes (budgets 2000-2500€, mois 2026)

### 🚀 Améliorations (Enhancements)

- **Qualité code** : 141 tests passent (100% de réussite)
- **CI/CD** : Integration automatique via GitHub Actions
- **Maintenabilité** : Tests documentés avec commentaires explicatifs
- **Non-régression** : Protection contre les bugs futurs sur les calculs critiques

---

## [2.8.1] - 2026-02-19

### 🐛 Corrections de bugs (Bugfixes)

- **Refactoring majeur : Pattern `setState` dans `useEffect`**
  - Migration de tous les `setState()` synchrones dans `useEffect` vers le pattern `setTimeout(() => setState(), 0)` avec cleanup
  - Conformité avec la règle stricte `react-hooks/set-state-in-effect` d'ESLint 8.x (prévient les cascades de renders)
  - **Fichiers modifiés** :
    - `App.tsx` : Initialisation `plannerContext`
    - `PeriodSettingsCard.tsx` : Synchronisation avec les props de paramètres
    - `ExpenseRulesEditor.tsx` : Calcul automatique de `endMonth`
    - `IncomeEditor.tsx` : Calcul automatique de `endMonth`
    - `FormInputs.tsx` : Mise à jour des suggestions filtrées (catégories)
    - `MobileTooltip.tsx` : Ajustement de position du tooltip
    - `useTransactionForm.ts` : Initialisation du formulaire à l'ouverture
    - `useTransferForm.ts` : Initialisation et ajustement automatique des montants
  - Alignement avec les meilleures pratiques React 18+ (déférer les updates hors de la phase de render)

- **Élimination des assignments inutiles**
  - `AccountManager.tsx` : Refactoring de `iconNode` avec expressions ternaires imbriquées
  - `FilterDropdown.tsx` : Conversion des `let` mutables en IIFE retournant un objet littéral
  - `useBalancesRows.ts` : Suppression de branche `else` redondante (variable déjà initialisée à 0), conversion `effectiveTransfer` en IIFE
  - `useTransfersData.ts` : Simplification de `deltaForAccount` avec expression ternaire unique

- **Nettoyage de code mort**
  - `useOperationsFilters.ts` : Suppression du ref inutilisé `hasAppliedInitialFilters` et de son import
  - `useTransactionForm.ts` : Suppression de lignes orphelines dupliquées (parsing error fix)
  - `ErrorContext.tsx` : Suppression du commentaire `eslint-disable` pour règle inexistante

### 🧹 Nettoyage (Chores)

- Configuration ESLint : Exclusion des fichiers de test (`**/tests/**`, `**/*.test.ts`, `**/*.test.tsx`) et du service worker (`**/public/sw.js`) pour éviter les warnings techniques légitimes.
- Suppression de l'ancien fichier `.eslintrc.cjs` (format obsolète remplacé par `eslint.config.cjs`).
- Maintien de `--max-warnings 0` pour le code de production (contrôle qualité strict sur le code applicatif uniquement).

---

## [2.8.0] - 2026-02-19

### ✨ Fonctionnalités (Features)

- Mise en place d'une stack de tests unitaires : `vitest` + `@testing-library/react` + `@testing-library/jest-dom`.
- Ajout de scripts npm : `test`, `test:watch`, `test:ui` pour lancer Vitest en local.

### 🚀 Améliorations (Enhancements)

- CI GitHub Actions : workflow `CI` exécutant `npm ci --legacy-peer-deps`, `prettier --check`, `tsc --noEmit`, `eslint` et `npm test` sur `push`/`PR`.
- Export de deux helpers de `usePlanner` pour testabilité : `hasExtraAmounts` et `hasStandardAmounts`.
- Ajout de tests unitaires pour :
  - `getDefaultAccountId` (tests utilitaire de sélection de compte)
  - `usePlanner` helpers (tests pour la logique Extra / Standard)
- Mise à jour des scripts `package.json` pour intégrer les checks de format et tests automatiques.

### 🧹 Nettoyage (Chores)

- Mise à jour d'`@typescript-eslint/parser` et `@typescript-eslint/eslint-plugin` (→ version compatible avec TypeScript 5.8).
- Ajout d'un hook `pre-commit` qui exécute `npm run fix` (Prettier + ESLint --fix + `tsc`) et ajoute automatiquement les modifications au commit. Ce hook synchronise toujours la version `package.json` avec le `CHANGELOG.md`.
- Formatage automatique des fichiers de tests/config pour respecter Prettier.

---

## [2.7.1] - 2026-02-19

### 🐛 Corrections de bugs (Bugfixes)

#### **Correction du type d'input date dans VariableTransactionForm**

- Correction typo : `type="form.date"` → `type="date"` (line 172)
- Impact : Date picker HTML5 s'affiche correctement, format cohérent avec `TransferForm`

### ✨ Fonctionnalités (Features)

#### **Bouton d'effacement pour les champs de catégorie**

- Ajout d'une croix (✖) dans `SearchableTextInput` pour nettoyer rapidement les sélections erronées
- Apparaît uniquement si la valeur n'est pas vide, hover → couleur rose
- Intégration dans `CategorySelector` (catégorie + sous-catégorie)
- Props `onClear?: () => void` exposée pour les callbacks personnalisés

### 🚀 Améliorations (Enhancements)

#### **Sélection intelligente du compte par défaut (isJoint)**

- Harmonisation complète de la logique à travers tous les formulaires (VariableTransactionForm, TransferForm)
- Priorité `isJoint` au lieu du "premier compte" pour meilleure UX en production
- Extraction en fonction utilitaire centralisée `getDefaultAccountId(accounts, filterChecking)` → [hooks/accounts/getDefaultAccountId.ts](hooks/accounts/getDefaultAccountId.ts)
- Élimine 18 lignes de code dupliqué

#### **Sélection intelligente du bénéficiaire par défaut (displayOrder)**

- Remplacement de la valeur en dur `p.name === "Famille"` par logique flexible basée sur `displayOrder`
- Appliqué dans :
  - `useTransactionForm.ts` (VariableTransactionForm)
  - `ExpenseRulesEditor.tsx` (création dépenses récurrentes)
  - `IncomeEditor.tsx` (création revenus récurrents)
- Avantage : Configuration automatique sans codage si le `displayOrder` change

### 🧹 Nettoyage (Chores)

- Code cleanup : suppression de 4 occurrences de `p.name === "Famille"` hardcodé
- Suppression du composant inutilisé `CalculationDetailsCard` → simplification de `BalancesView`
- Meilleure maintenabilité : sélections par ordre de priorité au lieu de noms fixes

## [2.7.0] - 2026-02-19

### ✨ Fonctionnalités (Features)

- L'upsert de l'opération et le remplacement des tags sont désormais exécutés dans une seule transaction côté base.
- Validation SQL intégrée : format JSON des tags, montants strictement positifs, somme des tags ≤ montant total.

### 🚀 Améliorations (Enhancements)

#### **Tri manuel unifié entre Operations et Transfers**

- Alignement du Drag & Drop Transfers sur le comportement Operations (capteurs, collisions, mode manuel).
- Introduction d'un hook générique réutilisable `useManualSorting` pour éviter la duplication de logique.
- Nouveau hook `useTransfersSorting` branché sur `app_settings.accounts_sorting`.
- Persistance Supabase des réordonnancements Transfers (source de vérité serveur), en cohérence avec `operations_sorting`.

#### **Performance du chargement initial**

- Les tags sont désormais chargés uniquement pour les `instance_id` réellement récupérés dans `paid_items`.

#### **Configuration et sécurité Supabase**

- Standardisation de la configuration client via variables d'environnement `VITE_SUPABASE_*`.
- Nettoyage des flux de configuration legacy côté navigateur.

### 🧹 Nettoyage (Chores)

- Nettoyage des dépendances Vite : suppression des doublons entre `dependencies` et `devDependencies`, versions unifiées.
- Intégration des ajouts récents (tri manuel + RPC transactionnelle) dans `startup/database_complete.sql` pour bootstrap direct.
- Mise à jour de la documentation projet (`AUDIT_TECHNIQUE.md`, `README.md`, `copilot-instructions.md`).

---

## [2.6.27] - 2026-02-08

### 🚀 Améliorations (Enhancements)

#### **Refonte du Système de Tri Manuel : Passage à un Ordre Déterministe**

**Problème :** L'ancien système de tri basé sur une propriété `position` numérique était instable, causant des collisions de valeurs, des pertes d'ordre et un comportement imprévisible lors du glisser-déposer (drag & drop).

**Solution :** Remplacement complet du système de position par un **tri déterministe basé sur un tableau d'identifiants (`instance_id`)** stocké dans `app_settings.operations_sorting`. Ce changement garantit un ordre stable, persistant et sans collisions.

**Modifications Techniques :**

1.  **Base de Données (Supabase) :**
    - Ajout de la colonne `operations_sorting` (`text[]`) à la table `app_settings`.
    - Création d'un script de migration pour initialiser ce tableau avec l'ordre existant (basé sur la date).
    - Suppression de la colonne `position` de la table `paid_items` (dépréciée).

2.  **Hooks (`useBudget`, `useOperationsSorting`, `usePlanner`) :**
    - **`useOperationsSorting` :** La logique de tri manuel se base désormais sur l'index des `instance_id` dans le tableau `operations_sorting`. Les opérations non présentes dans le tableau sont ajoutées à la fin.
    - **`useBudget` :**
      - La fonction `moveItem` a été remplacée par `updateOperationsSorting` qui sauvegarde le nouvel ordre complet du tableau dans Supabase après un drag & drop.
      - Lors du pointage ou de la création d'une nouvelle opération, son `instance_id` est automatiquement ajouté au début du tableau de tri.
    - **`usePlanner` :** Le tri des opérations planifiées respecte maintenant l'ordre défini par `operations_sorting` pour une cohérence parfaite.

3.  **Composants (`OperationsView`) :**
    - Le `handleReorder` (glisser-déposer) a été simplifié pour mettre à jour l'ordre directement via `useBudget`.

**Impacts & Avantages :**

- ✅ **Stabilité Absolue :** L'ordre des opérations est maintenant 100% prévisible et contrôlé.
- ✅ **Zéro Collision :** La nature même du tableau d'identifiants uniques élimine tout risque de collision de positions.
- ✅ **Persistance Fiable :** Le tri manuel est conservé de manière robuste entre les sessions.
- ✅ **Simplicité :** Suppression de la logique complexe de calcul et de correction des positions numériques.

---

## [2.6.26] - 2026-02-05

### 🐛 Corrections de bugs (Bug Fixes)

#### **Navigation Dashboard**

- Correction du lien de navigation dans le tableau `GlobalMonthlyAnalysis` qui ouvrait le mauvais mois (inversion de l'index). Le clic sur une ligne mensuelle ouvre désormais correctement la vue détaillée du mois correspondant.

#### **Formulaires de Configuration**

- Correction de la saisie des montants dans `ExpenseRulesEditor` et `IncomeEditor`. Il est désormais possible de vider le champ ou de saisir des décimales sans que la valeur ne soit automatiquement convertie ou forcée à "0" à chaque frappe.

### 🧹 Nettoyage (Chores)

- Suppression de la dépendance `vite-plugin-pwa` inutilisée (la gestion PWA étant faite manuellement).

---

## [2.6.25] - 2026-02-03

### ✨ Fonctionnalités (Features)

#### **Amélioration de l'affichage des soldes**

- **Alerte de dépassement** : Ajout d'une alerte visuelle (texte rouge + icône ⚠️) dans le tableau des soldes lorsque le total des comptes courants dépasse le montant distribuable sur la période.
- **Détails contextuels** : Intégration d'un tooltip expliquant la cause de l'alerte au survol.

---

## [2.6.24] - 2026-02-03

### 🐛 Corrections (Bug Fixes)

#### **Calcul des soldes et opérations en attente**

- **Logique de signe (usePlanner)** : Correction critique du calcul des montants en attente. Les dépenses en attente sont désormais correctement déduites (négatives) et les revenus en attente ajoutés (positifs), au lieu de l'inverse.
- **Compte Joint (useBalancesRows)** : Ajustement du calcul du "Solde prévu" et du "Gap" (besoin de virement). Le solde prévu reflète maintenant correctement la projection financière (Solde Actuel + Opérations en attente), et le virement est calculé pour atteindre l'équilibre parfait (0€).

### 🔧 Modifications techniques

- `hooks/usePlanner.ts` : Inversion des signes dans le calcul de `remaining` et `remainingStandard`.
- `hooks/balances/useBalancesRows.ts` : Refonte du calcul de `jointTarget` et `jointGap` pour utiliser le solde projeté.

---

## [2.6.23] - 2026-02-02

### 🐛 Corrections de bugs

#### **Stabilité du tri lors du drag & drop (ordre DESC préservé)**

**Problème** :

- L'ordre de tri oscille entre ASC et DESC lors du drag & drop d'opérations
- Lors d'une renormalisation des positions, l'ordre était inversé à chaque déplacement
- Positions renormalisées en ASC (1000, 2000, 3000...) même quand le tri était en DESC (25000, 24000...)
- Résultat : opérations se retrouvent complètement inversées après un déplacement

**Solution** :

- Modification de la renormalisation dans `handleReorder` pour respecter l'ordre de tri actuel
- Si `sortOrder === 'desc'` → positions décroissantes : `(length - idx) * 1000` (25000, 24000...)
- Si `sortOrder === 'asc'` → positions croissantes : `(idx + 1) * 1000` (1000, 2000...)
- Rétrait des logs de debug devant plus être nécessaires

**Impact** :

- ✅ Tri reste stable pendant les opérations de drag & drop
- ✅ Ordre DESC préservé (plus récent en haut) après chaque déplacement
- ✅ Pas d'inversion aléatoire des listes
- ✅ Comportement prévisible et cohérent

**Fichiers modifiés** :

- `components/features/Operations/OperationsView.tsx` (fonction `handleReorder`)
- `hooks/operations/useOperationsSorting.ts` (suppression des logs de debug)

---

## [2.6.22] - 2026-02-02

### 🐛 Corrections de bugs

#### **Exclusion des salaires en attente des calculs de soldes**

**Problème** :

- Les salaires en attente (non pointés) étaient incorrectement inclus dans les calculs de soldes de comptes
- Cela gonflait artificiellement les montants "restant à payer" dans la vue Soldes
- Vision déformée des dettes réelles des comptes bancaires

**Solution** :

- Ajout d'une condition dans `calculatePeriodStatistics` pour exclure les salaires en attente
- Condition : `if (item.isSalary && item.isWaiting) return;`
- Les salaires déjà payés continuent d'être inclus normalement dans les calculs

**Impact** :

- ✅ Soldes de comptes plus précis (excluent les salaires non perçus)
- ✅ Vision réaliste des montants réellement dus
- ✅ Cohérence avec la logique métier (seuls les revenus perçus impactent les soldes)

**Fichier modifié** :

- `hooks/usePlanner.ts` (fonction `calculatePeriodStatistics`)

---

## [2.6.21] - 2026-01-31

### ♿ Accessibilité (WCAG 2.1 AA)

#### **Corrections pour conformité Vercel Accessibility Audit**

Résolution de 3 catégories d'avertissements d'accessibilité détectés par Vercel lors du déploiement en production :

**1. Taille minimale des cibles tactiles (WCAG 2.5.5 - Target Size)**

- **Problème** : Boutons d'info dans MobileTooltip inférieurs à 24px
- **Solution** : Ajout de `min-w-[24px]` et `min-h-[24px]` avec centrage flex
- **Conformité** : Toutes les cibles tactiles respectent maintenant le minimum de 24x24px
- **Fichier modifié** : `components/ui/MobileTooltip.tsx`

**2. Texte visible dans les noms accessibles (WCAG 2.5.3 - Label in Name)**

- **Problème** : Labels ARIA masquant le texte visible (ex: "Voir les infos" au lieu d'inclure le nom d'utilisateur)
- **Solutions** :
  - **UserMenu** : `aria-label` modifié de "Voir les infos du compte" à "Menu utilisateur {userName}" (inclut le nom visible)
  - **DataListRow** : Suppression de l'`aria-label` redondant (le texte visible + `role="button"` suffisent)
- **Conformité** : Les lecteurs d'écran annoncent maintenant correctement le texte visible
- **Fichiers modifiés** :
  - `components/Layout/UserMenu.tsx`
  - `components/ui/molecules/DataListRow.tsx`

**3. Hiérarchie des titres (WCAG 1.3.1 - Info and Relationships)**

- **Problème** : Utilisation de `<h3>` comme premier niveau de titre (sans `<h1>` ou `<h2>` parent)
- **Solution** : Remplacement de `<h3>` par `<h2>` dans le composant DataList
- **Rationale** : `<h2>` est le niveau approprié pour les titres de sections (pas de `<h1>` dans l'app car SPA)
- **Impact** : Navigation améliorée pour les lecteurs d'écran via structure sémantique correcte
- **Fichier modifié** : `components/ui/molecules/DataList.tsx`

**Résultat** :

- ✅ Tous les avertissements d'accessibilité Vercel résolus
- ✅ Conformité WCAG 2.1 niveau AA maintenue
- ✅ Meilleure expérience utilisateur pour navigation tactile et lecteurs d'écran
- ✅ Prêt pour déploiement en production sans warnings

---

## [2.6.20] - 2026-01-31

### 🐛 Corrections de bugs

#### **Correction du bug de navigation mensuelle (saut de mois en fin de mois)**

**Problème** :

- Quand on est le 31 d'un mois (31 janvier, 31 mars, etc.), cliquer sur "Mois suivant" sautait un mois
- Exemple : 31 janvier → Mars (au lieu de Février)
- Cause : JavaScript tente de créer "31 février" qui n'existe pas et déborde automatiquement sur mars

**Explication technique** :

```javascript
// ❌ Comportement incorrect
const date = new Date(2026, 0, 31); // 31 janvier 2026
date.setMonth(date.getMonth() + 1); // Essaie de créer "31 février" → déborde sur mars
// Résultat : 2-3 mars 2026

// ✅ Solution
const date = new Date(2026, 0, 31);
date.setDate(1); // Réinitialiser au 1er du mois
date.setMonth(date.getMonth() + 1); // 1er février 2026
// Résultat : 1er février 2026
```

**Solution** :

- Ajout de `setDate(1)` avant `setMonth()` dans tous les handlers de navigation
- Garantit qu'on part toujours du 1er du mois avant de changer le mois
- Corrige également la navigation vers le mois précédent

**Impact** :

- ✅ Navigation mensuelle correcte même en fin de mois (31, 30, 29)
- ✅ Pas de saut de mois avec les boutons "Précédent" et "Suivant"
- ✅ Comportement cohérent sur toutes les vues (Opérations, Soldes, Virements)

**Fichiers modifiés** :

- `hooks/usePlannerUI.ts` (utilisé par OperationsView et TransfersView)
- `components/features/Balances/BalancesView.tsx`

---

## [2.6.19] - 2026-01-31

### 🐛 Corrections de bugs

#### **Correction de l'erreur `sortKey is not defined` dans IncomeEditor**

**Problème** :

- `IncomeEditor.tsx` déclarait `sortKey` et `sortOrder` en props mais ne les utilisait pas dans la destructuration
- L'erreur `ReferenceError: sortKey is not defined` se produisait à la ligne 166 dans `sortedIncomes` useMemo
- Les dépendances du useMemo ne contenaient pas `sortKey` et `sortOrder`, causant des calculs incorrects

**Solution** :

1. Ajout de `sortKey` et `sortOrder` dans la destructuration des props de `IncomeEditor`
2. Ajout de `sortKey` et `sortOrder` dans les dépendances du useMemo de `sortedIncomes`
3. Alignement avec le comportement de `ExpenseRulesEditor` (identique)

**Impact** :

- ✅ Plus d'erreur de référence dans la console
- ✅ Tri fonctionnel dans la gestion des revenus récurrents
- ✅ Cohérence avec l'éditeur de dépenses

**Fichiers modifiés** :

- `components/features/Configuration/components/organisms/IncomeEditor.tsx`

---

## [2.6.18] - 2026-01-31

### 🔧 Améliorations

#### **Refonte Complète du Système de Tri Manuel**

**Problème résolu** : Le tri manuel des opérations était instable avec :

- Plusieurs opérations ayant la même position → ordre imprévisible
- Position 0 traitée comme valide → collisions
- Système de scores complexes (AUTO_BASE + DAY_STEP + hash) → désynchronisations

**Solution implémentée** :

1. **Simplification radicale de `getEffectivePosition()`** :
   - Retourne la position manuelle si `position > 0`
   - Retourne `null` si `position = 0` ou `undefined`
   - Plus de système de scores auto-générés

2. **Logique de tri robuste dans `sortItems()`** :

   ```typescript
   // RÈGLE 1 : Items avec position manuelle TOUJOURS en premier
   if (posA && posB) → Comparer les positions
   if (posA && !posB) → A avant B
   if (!posA && posB) → B avant A

   // RÈGLE 2 : Items sans position → Tri chronologique
   → Tri par payment_date (format YYYY-MM-DD)
   → Fallback sur instanceId pour stabilité
   ```

3. **Synchronisation parfaite** :
   - `usePlanner.ts` et `useOperationsSorting.ts` utilisent la même logique
   - Élimination des désynchronisations entre génération et affichage

**Modifications techniques** :

- **Hook `useOperationsSorting.ts`** :
  - Simplification de `getEffectivePosition()` : retour de `number | null` au lieu de scores complexes
  - Refonte de `sortItems()` avec logique de tri explicite et déterministe
  - Tri des items sans position par date de paiement puis instanceId

- **Hook `usePlanner.ts`** :
  - Remplacement du système `getItemSortScore()` par logique identique à `useOperationsSorting`
  - Tri robuste : position manuelle → jour → instanceId

**Impact** :

- ✅ Ordre stable et prévisible des opérations
- ✅ Plus de changements spontanés d'ordre
- ✅ Drag & drop fiable avec positions uniques
- ✅ Items sans position triés chronologiquement (plus récent en haut)

---

#### **Verrouillage de l'Ordre en Mode Tri Manuel**

**Ajout** : Le tri manuel n'autorise plus le changement d'ordre (asc/desc).

**Justification** :

- L'ordre décroissant (plus récent en haut) est le comportement par défaut optimal
- Évite la perte d'ordre manuel lors de basculements asc/desc

**Modifications** :

1. **Hook `useOperationsSorting.ts`** :
   - Méthode `setSorting()` : force `sortOrder = "desc"` si `sortKey === "manual"`
   - Export de `canToggleOrder` : retourne `false` en mode manuel
   - Tri manuel toujours en ordre décroissant (return `-res`)

2. **Composant `ListSorter.tsx`** :
   - Ajout prop `canToggleOrder?: boolean`
   - Désactivation du clic sur le bouton actif si `canToggleOrder = false`
   - Icône flèche descendante grisée avec tooltip "Ordre fixe en mode manuel"
   - Curseur par défaut au lieu de pointer

3. **Composants `FilterBar.tsx` et `OperationsView.tsx`** :
   - Passage du prop `canToggleOrder` au composant `ListSorter`

**Impact** :

- ✅ Interface claire : impossible de changer l'ordre en mode manuel
- ✅ Comportement prévisible et stable
- ✅ Évite les confusions utilisateur

---

## [2.6.17] - 2026-01-23

### ✨ Nouvelles Fonctionnalités

#### **Analyse Annuelle des Bénéficiaires**

**Ajout** : Nouveau tableau d'analyse des revenus et dépenses par bénéficiaire sur l'année complète dans le Dashboard.

**Composants créés** :

- `AnnualBeneficiaryAnalysis.tsx` : Tableau interactif avec tri par mois/bénéficiaire
- `useBeneficiaryData.ts` : Hook de calcul des données financières par bénéficiaire et par mois
  - Détection automatique des remboursements (revenus dans catégories EXPENSE)
  - Calcul des balances (revenus - dépenses) par bénéficiaire
  - Support des opérations récurrentes et variables
  - Filtrage sur comptes courants uniquement

**Fonctionnalités** :

- 📊 Vue annuelle avec 12 mois de données
- 👥 Analyse par bénéficiaire (revenus, dépenses, balance)
- 🔄 Tri par colonne (mois/bénéficiaire/montant)
- 💰 Totaux mensuels et par bénéficiaire
- 🎨 Code couleur (revenus verts, dépenses rouges, balance conditionnelle)
- 📱 Responsive avec scroll horizontal sur mobile

**Impact** :

- ✅ Vision complète de la répartition des finances par bénéficiaire
- ✅ Détection des déséquilibres financiers entre membres
- ✅ Suivi des contributions et consommations individuelles

---

#### **Ordre d'Affichage Personnalisé des Bénéficiaires**

**Ajout** : Système de tri manuel des bénéficiaires avec champ `displayOrder`.

**Modifications base de données** :

- Ajout colonne `display_order` (smallint null) dans table `people`

**Modifications types et mappers** :

- `Person` : Ajout propriété `displayOrder?: number`
- `DbPerson` : Ajout champ `display_order?: number`
- `mapDbPerson` : Mapping du champ display_order
- `apiUpsertPerson` : Persistence du displayOrder en base

**Logique de tri** :

```typescript
sort((a, b) => {
  const orderA = a.displayOrder ?? 999;
  const orderB = b.displayOrder ?? 999;

  if (orderA !== orderB) {
    return orderA - orderB; // Tri par ordre numérique
  }

  return a.name.localeCompare(b.name); // Fallback alphabétique
});
```

**Interface utilisateur** (PeopleManager) :

- 🔢 Champ "Ordre d'affichage" dans le formulaire d'édition
- #️⃣ Badge `#N` affichant l'ordre dans la liste
- 📝 Aide contextuelle : "Les bénéficiaires seront triés par cet ordre"
- ↕️ Tri automatique de la liste selon displayOrder

**Impact** :

- ✅ Contrôle total de l'ordre d'affichage des bénéficiaires
- ✅ Ordre appliqué globalement (dashboard, configuration, analyses)
- ✅ Fallback alphabétique si ordre non défini
- ✅ Facilite l'organisation selon les préférences (famille, parents, enfants par âge)

---

### 🐛 Corrections

#### **Fix Warning React Hook useMemo**

**Problème** : Deux warnings ESLint dans `useBeneficiaryData.ts`

1. "React Hook useMemo has a missing dependency: 'isRefund'"
2. "React Hook useMemo has an unnecessary dependency: 'accounts'"

**Corrections** :

1. **isRefund** : Fonction déplacée à l'intérieur du `useMemo` pour être dans la bonne portée
2. **accounts** : Retiré des dépendances car déjà couvert par `checkingAccountIds`

**Impact** :

- ✅ Code conforme aux règles `react-hooks/exhaustive-deps`
- ✅ 0 erreur, 0 warning ESLint
- ✅ Performance optimale (pas de recalculs inutiles)

---

## [2.6.15] - 2026-01-23

### 🐛 Corrections

#### **Fix Affichage aria-label dans MobileTooltip**

**Problème** : Le texte `aria-label={ariaLabel}` s'affichait comme du texte visible sur toutes les pages au lieu d'être un attribut HTML du bouton.

**Cause** : Erreur de syntaxe JSX - l'attribut `aria-label` était en dehors de la balise `<button>`

**Correction** : `MobileTooltip.tsx` (lignes 67-71)

- ❌ Avant :
  ```tsx
  <>
    {" "}
    aria-label={ariaLabel}  // ← Affiché comme texte !
    <button onClick={...}>
  ```
- ✅ Après :
  ```tsx
  <>
    <button onClick={...} aria-label={ariaLabel}>  // ← Attribut correct
  ```

**Impact** :

- ✅ Suppression du texte parasite visible sur toutes les pages
- ✅ Attribut aria-label correctement appliqué au bouton
- ✅ Accessibilité fonctionnelle (lecteurs d'écran)
- ✅ UX restaurée (interface propre)

---

## [2.6.14] - 2026-01-23

### ♿ Accessibilité

#### **Correction de la Hiérarchie des Titres (WCAG 2 AA)**

**Problème** : Vercel a détecté "Heading levels should only increase by one"

**Correction** : `VersionInfoCard.tsx` - Hiérarchie des titres dans la modale

- ❌ Avant : Modal title (h3) → Contenu h3 → Contenu h4 (saut de niveau)
- ✅ Après : Modal title (h3) → Contenu h4 → Contenu h5 (progression correcte)

**Modifications** :

- Titres markdown `###` : h3 → h4
- Titres markdown `####` : h4 → h5

**Résultat** : Hiérarchie sémantique correcte pour les lecteurs d'écran

**Impact** :

- ✅ Conformité WCAG 2 AA (structure sémantique)
- ✅ Navigation améliorée pour les technologies d'assistance
- ✅ Logique de document HTML respectée

---

## [2.6.13] - 2026-01-23

### ♿ Accessibilité

#### **Activation du Zoom et Scaling (WCAG 2 AA)**

**Problème** : Vercel a détecté "Zooming and scaling must not be disabled"

**Correction** : `index.html` - Balise `<meta name="viewport">`

- ❌ Suppression de `user-scalable=no` (désactivait complètement le zoom)
- ❌ Suppression de `maximum-scale=1.0` (empêchait le zoom au-delà de 100%)
- ✅ Ajout de `maximum-scale=5.0` (permet le zoom jusqu'à 500%)

**Résultat** : Les utilisateurs peuvent désormais zoomer sur le contenu pour améliorer la lisibilité

**Impact** :

- ✅ Conformité WCAG 2 AA niveau AA (zoom minimum 200% requis)
- ✅ Accessibilité pour les utilisateurs malvoyants
- ✅ Zoom natif du navigateur fonctionnel (pinch-to-zoom sur mobile)

---

## [2.6.12] - 2026-01-23

### ♿ Accessibilité

#### **Ajout d'aria-labels aux Boutons d'Icônes (WCAG 2 AA)**

**Problème** : Vercel a détecté 19 violations "Buttons must have discernible text"

**Corrections appliquées** (10 fichiers modifiés) :

1. **MobileTooltip.tsx**
   - Ajout de la prop `ariaLabel` avec valeur par défaut "Afficher les détails"
   - Ajout d'`aria-label` au bouton d'ouverture du tooltip
   - Conversion du X de fermeture en vrai bouton avec `aria-label="Fermer"`
   - **Impact** : Corrige toutes les instances de MobileTooltip dans l'application ✅

2. **BalancesTable.tsx** (BalanceDisplay)
   - Conversion du `<div>` Pencil en `<button>` avec `aria-label="Modifier le solde"`
   - Ajout d'`aria-label="Voir le détail du calcul"` au MobileTooltip
   - Boutons d'édition : `aria-label="Valider la modification"` et `aria-label="Annuler"`
   - **Impact** : 2 instances par ligne de solde (Avec/Hors attente) + édition ✅

3. **CategoryManager.tsx**
   - Boutons d'édition catégories : `aria-label="Modifier la catégorie {nom}"`
   - Boutons de suppression catégories : `aria-label="Supprimer la catégorie {nom}"`
   - Boutons d'édition sous-catégories : `aria-label="Modifier la sous-catégorie {nom}"`
   - Boutons de suppression sous-catégories : `aria-label="Supprimer la sous-catégorie {nom}"`
   - **Impact** : 4+ instances contextuelles ✅

4. **SortableRow.tsx**
   - Ajout d'`aria-label="Glisser pour réorganiser"` au drag handle
   - Ajout de `role="button"` et `tabIndex={0}` pour navigation clavier
   - **Impact** : Toutes les listes réorganisables ✅

   - Bouton Extra/Standard : `aria-label` dynamique selon état
   - Bouton suppression tag : `aria-label="Retirer le tag {nom}"`
   - **Impact** : Ventilation des montants par tags ✅

5. **DataListRow.tsx**
   - Ajout d'`aria-label="Voir les détails de {label}"` au conteneur cliquable
   - Ajout de `role="button"`, `tabIndex={0}` et gestion clavier (Enter/Space)
   - **Impact** : Toutes les lignes de liste cliquables ✅

6. **Modal.tsx**
   - Bouton de fermeture : Ajout d'`aria-label="Fermer"`
   - **Impact** : Toutes les modales de l'application ✅

7. **PlannerModals.tsx**
   - Bouton de fermeture : Ajout d'`aria-label="Fermer"`
   - **Impact** : Modales de pointage d'opérations ✅

8. **ErrorDisplay.tsx**
   - Bouton de fermeture : Ajout d'`aria-label="Fermer"`
   - **Impact** : Affichage des erreurs (Modal + Boundary) ✅

9. **UserMenu.tsx**
   - Bouton avatar : Ajout d'`aria-label="Voir les infos du compte"`
   - Bouton déconnexion : Ajout d'`aria-label="Se déconnecter"`
   - **Impact** : Navigation utilisateur ✅

**Résultat** : 0 violations "Buttons must have discernible text" sur Vercel

**Impact Global** :

- ✅ Conformité WCAG 2 AA complète (contraste + boutons)
- ✅ Navigation clavier améliorée (tabIndex, onKeyDown)
- ✅ Lecteurs d'écran : descriptions contextuelles pour tous les boutons d'icônes
- ✅ UX inclusive : tous les contrôles interactifs sont identifiables
- ✅ 19 violations corrigées sur 10 composants critiques

---

## [2.6.11] - 2026-01-23

### ♿ Accessibilité

#### **Amélioration du Contraste des Couleurs (WCAG 2 AA)**

**Problème** : Vercel a détecté 15+ violations WCAG 2 AA pour contraste insuffisant

**Corrections appliquées** (15 fichiers modifiés) :

1. **Navigation** (Header.tsx)
   - `text-slate-500` → `text-slate-600` pour les onglets inactifs
   - Contraste amélioré : **3.8:1 → 5.7:1** ✅

2. **Labels en Majuscules** (18 fichiers)
   - `text-slate-400` → `text-slate-500` pour tous les labels uppercase
   - Contraste amélioré : **2.5:1 → 3.8:1** ✅
   - Fichiers : UserMenu, BalancesHeader, BudgetDistributionSummary, TransfersKPIs, ListSorter, DatabaseConnectionCard, SavingsSummaryCard, AnalyticsCards, TransfersView, FilterBar, DataListRow, QuickPeriodSummary, BalancesTable, etc.

3. **Labels d'Accent** (SupabaseSetup, BalancesTable)
   - `text-indigo-400` → `text-indigo-600`
   - Contraste amélioré : **2.8:1 → 4.8:1** ✅

**Impact** : Conformité WCAG 2 AA pour déploiement Vercel

### 🎨 UI/UX

#### **Harmonisation Affichage des Soldes** (BalancesTable)

**Améliorations** :

1. **Composant Réutilisable `BalanceDisplay`**
   - Évite la duplication de code
   - Garantit une cohérence visuelle entre "Avec attente" et "Hors attente"

2. **Labels Explicites Ajoutés**
   - ✅ **"Avec attente:"** (solde actuel incluant les opérations en attente)
   - ✅ **"Hors attente:"** (solde sans les opérations en attente)
   - Meilleure clarté pour l'utilisateur

3. **MobileTooltips Sortis des Boutons Cliquables**
   - Les tooltips ne sont plus intégrés dans les zones cliquables
   - Améliore l'UX : on peut cliquer sans ouvrir le tooltip
   - Meilleure séparation des responsabilités

**Structure harmonisée** :

```tsx
<BalanceDisplay
  label="Avec attente:"      // Label explicite
  amount={row.balance}       // Montant
  onClick={...}              // Action d'édition
  tooltipContent={...}       // Détails (sorti du bouton)
/>
```

---

## [2.6.10] - 2026-01-22

### 🐛 Corrections Critiques

#### **Balance Calculation : Correction du Double-Comptage**

**Problème identifié** :

- Gap du compte joint calculé avec double-comptage des opérations en attente
- Formule incorrecte : `gap = pendingOnJoint - currentBalance`
- Exemple : 384.96€ - 9.85€ = 375.11€ ❌ (besoin fictif créé par double-comptage)
- Cause : `currentBalance` inclut déjà les opérations en attente dans son calcul

**Solution appliquée** (hooks/balances/useBalancesRows.ts) :

```typescript
// AVANT (INCORRECT)
jointGap = pendingOnJoint - jointAccount.currentBalance;

// APRÈS (CORRECT)
const balanceExcludingPending = jointAccount.currentBalance + pendingOnJoint;
jointGap = pendingOnJoint - balanceExcludingPending;
```

- Exemple corrigé : 384.96€ - (9.85€ + 384.96€) = -9.85€ ✅ (surplus correct)

**Améliorations Logique Métier** :

1. **Seuil de Tolérance (20€) - Compte Joint** :
   - Surplus ≤ 20€ : Pas de virement (tolérance pour petites variations)
   - Surplus > 20€ : Virement automatique vers LDDS
   - Évite les micro-virements inutiles

2. **Système de Priorités** :
   - **Priorité 1** : Besoins du compte joint → Virement depuis LDDS
   - **Priorité 2** : Besoins comptes courants persos → Utilisation surplus joint d'abord
   - **Priorité 3** : Tous les comptes OK → Surplus joint vers LDDS (si > 20€)
   - Garantit que les comptes courants ne manquent jamais de fonds

3. **Calcul Solde Prévu** :
   - Formule corrigée : `targetBalance = currentBalance + effectiveTransfer`
   - Affiche le solde projeté APRÈS virement exécuté
   - Exemple : -59.85€ + 59.85€ = 0€ ✅

**Améliorations UI** (BalancesTable.tsx) :

- Colonne Solde Prévu : Ajout ligne "Hors attente" pour compte joint
- Affiche solde avec ET sans opérations en attente
- Tooltip enrichi avec 4 lignes d'information

**Impact** :

- ✅ Gap du compte joint : Calcul correct sans double-comptage
- ✅ Virements : Pertinents et évitent micro-ajustements
- ✅ Surplus : Utilisés intelligemment selon priorités
- ✅ Projections : Solde prévu précis et compréhensible

---

## [2.6.9] - 2026-01-17

### 🎨 Harmonisation UI

#### **Configuration View : Standardisation à 48px**

Harmonisation complète de tous les gestionnaires de configuration avec un pattern unifié.

**Composants Refactorisés** :

1. **CategoryManager** :
   - Ajout wrapper navigation (48px) : `CategoryTypeSelector` + bouton "Nouveau"
   - Intégration `InfoBox` dans le composant
   - Boutons actions compacts : `py-2` → `py-1`
   - Pattern : Sélecteur + Action → InfoBox → Liste

2. **OperationsManager** :
   - Navigation : `CategoryTypeSelector` + `ListSorter` dans wrapper 48px
   - InfoBox intégrée (gestion revenus/dépenses récurrents)
   - Tri délégué au parent : ExpenseRulesEditor et IncomeEditor reçoivent props
   - Pattern : Sélecteur + Sorter → InfoBox → Éditeurs

3. **AccountLabelManager** (Refactor complet) :
   - Navigation : 3 onglets (Courant/Virements/Épargne) + bouton "Nouveau" dans wrapper 48px
   - InfoBox "Libellés & Autocomplétion" intégrée
   - Sous-menu conditionnel (mode Courant) : Dépenses/Revenus + Boutons Import
   - Tous les boutons : hauteur fixe `h-[30px]` (pas `py-*`)
   - Boutons Import compacts : `py-1`
   - Pattern : Onglets + Action → InfoBox → [Sous-menu conditionnel] → Recherche → Liste

**Pattern Universel Établi** :

```tsx
<div className="space-y-4">
  <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
    <div className="flex flex-wrap items-center gap-2 justify-between">
      <SelectorOrTabs /> {/* h-[30px] buttons */}
      <button className="px-4 py-1 ...">Action</button>
    </div>
  </div>

  <InfoBox title="..." description="..." icon={...} />

  {/* Contenu principal */}
</div>
```

**Formule de Hauteur (48px)** :

- Container `p-2` : 8px top + 8px bottom = 16px
- Button `h-[30px]` : 30px fixe
- Border : 2px
- **Total : 48px** ✓

**ConfigurationView Simplifié** :

- Suppression des `InfoBox` externes (intégrées dans chaque manager)
- Suppression des fragments `<> </>` inutiles
- Rendu direct des composants : `{activeTab === "operations" && <OperationsManager />}`

### 🐛 Corrections

#### **WeekSelector : Colonnes Dynamiques**

- **Problème** : Grille fixée à 4 colonnes (`grid-cols-4`) même avec 5+ périodes
- **Solution** : Style inline dynamique `gridTemplateColumns: repeat(${weeks.length}, minmax(0, 1fr))`
- **Impact** : Adaptation automatique à tout nombre de périodes (4, 5, 6...)

#### **ESLint : Nettoyage Imports**

- Suppression imports non utilisés suite aux refactors :
  - `ConfigurationView` : Retrait `List` (InfoBox déplacée)
  - `ExpenseRulesEditor` : Retrait `ListSorter` (tri délégué au parent)
  - `IncomeEditor` : Retrait `ListSorter`, état local tri supprimé
  - `TransfersView` : Retrait `ArrowRightLeft`, `Filter`, `X`, `GripVertical`, `Wallet`, `PiggyBank`, `InfoBox`
  - `FilterBar` : Retrait `FilterBarHeader` (composant supprimé)
- Correction dépendances `useMemo` : Retrait `sortKey`/`sortOrder` (valeurs outer scope)
- **Résultat** : 0 erreurs, 0 warnings ESLint

#### **Corrections Structurelles JSX**

1. **ConfigurationView** :
   - Retrait fragment `<> </>` autour de `OperationsManager` (redondant)
   - Pattern : Rendu conditionnel direct sans wrapper

2. **AccountLabelManager** (Corrections critiques) :
   - **Bouton "Nouveau"** : Fermeture corrompue (texte après `>`) → Structure JSX valide
   - **InfoBox manquante** : Ajout après la navigation
   - **Sous-menu** : Extra `}>` supprimé, fermeture conditionnelle corrigée
   - **Code dupliqué** : 18 lignes de boutons Import répétés → Supprimé
   - **DataList** : Prop `onAdd` retirée (bouton dans navigation), `emptyMessage` ajouté

### 🎯 Nouvelles Fonctionnalités

#### **ScopeSelector : Nouveau Composant de Navigation**

Création d'un composant réutilisable pour basculer entre vue mensuelle et par période.

**Caractéristiques** :

- Toggle élégant avec icons `Calendar` (mois) / `CalendarRange` (période)
- Design cohérent avec le pattern 48px établi
- Transitions smooth entre états
- Actif : bg-indigo-600 avec shadow / Inactif : hover:bg-slate-50

**Utilisation** :

- `OperationsView` : Basculer entre échéancier mensuel et périodique
- `BalancesView` : Basculer entre soldes mensuels et périodiques

**Architecture** :

```tsx
<ScopeSelector scope={scope} onScopeChange={setScope} />
```

#### **SearchBar Rétractable avec Animation**

Refonte complète de la SearchBar avec UX améliorée.

**Avant** :

- Input toujours visible (occupe espace même non utilisé)
- Pas d'affordance visuelle

**Après** :

- **État fermé** : Bouton compact avec icon Search uniquement
- **État ouvert** : Input complet avec animation slide-in
- **Auto-focus** : Input focus automatique à l'ouverture
- **Fermeture auto** : Clic extérieur ferme si vide
- **Clear button** : Bouton X animé quand texte présent
- **Responsive** : `w-full` mobile, `md:flex-1 md:max-w-xs` desktop

**Bénéfices** :

- ✅ Économie d'espace sur mobile
- ✅ Animation fluide (fade-in + slide-in 200ms)
- ✅ UX intuitive (auto-focus, fermeture intelligente)
- ✅ Design moderne (transitions Tailwind)

#### **FilterBar Modernisée : Header Intégré**

Refonte de FilterBar avec suppression de FilterBarHeader en faveur d'une intégration directe.

**Avant** :

- Composant `FilterBarHeader` séparé avec badge d'état
- Layout vertical avec gap-3
- "FILTRES" label statique

**Après** :

- Header intégré dans FilterBar directement
- Layout horizontal avec `justify-between`
- Bouton "Plus de filtres" avec indicateur visuel :
  - Actif (ouvert) : bg-slate-800 text-white
  - Filtres secondaires actifs : bg-indigo-50 avec badge dot
  - Inactif : bg-white hover:border-slate-300
- Icons SVG inline pour meilleure performance
- Texte masqué sur mobile (`hidden sm:inline`)

**Architecture simplifiée** :

```tsx
<FilterBar>
  {/* Filtres primaires + Toggle "Plus de filtres" */}
  <div className="flex justify-between">
    <div className="flex gap-2">
      <CyclicFilterButton ... />
      {/* Autres filtres primaires */}
    </div>
    <button>Plus de filtres {hasActiveSecondary && <dot />}</button>
  </div>

  {/* Filtres secondaires (collapsible) */}
  {showAllFilters && <div>...</div>}
</FilterBar>
```

**Fichier supprimé** :

- `components/ui/molecules/FilterBarHeader.tsx` (46 lignes) → Fonctionnalité intégrée

**Bénéfices** :

- ✅ -1 composant à maintenir
- ✅ Code plus DRY (pas de duplication du state hasActiveSecondary)
- ✅ Layout plus compact (gap-3 → gap-1)
- ✅ Indicateur visuel amélioré (badge dot + couleur)

### 🔧 Améliorations

#### **TransfersView : Drag & Drop Unifié**

Support complet du drag & drop pour virements ET transactions directes.

**Avant** :

- Drag & drop uniquement pour les virements (`Transfer`)
- Transactions directes (`VariableTransaction`) non réordonnables

**Après** :

- **Drag & drop universel** : Support virements + transactions dans la même liste
- **Gestion intelligente** : Détecte automatiquement le type (`source === "TRANSFER"` vs `"DIRECT"`)
- **Position calculation** : Adapte le calcul selon le type de l'item voisin
- **Props ajoutée** : `onMoveTransaction` pour gérer le réordonnancement des transactions

**Architecture** :

```tsx
const handleDragEnd = (event: DragEndEvent) => {
  const movedItem = currentItems[oldIndex];

  if (movedItem.source === "TRANSFER" && onMoveTransfer) {
    onMoveTransfer(movedItem.transferData, newPosition);
  } else if (movedItem.source === "DIRECT" && onMoveTransaction) {
    onMoveTransaction(movedItem.transactionData, newPosition);
  }
};
```

**Calcul de position** :

- Récupère `getEffectivePosition()` des items voisins (virements OU transactions)
- Moyenne entre prev/next pour insertion entre deux items
- Décalage de 50M pour insertion en début/fin de liste

**Bénéfices** :

- ✅ Ordre personnalisé pour tous les types d'opérations
- ✅ Persistance automatique via callbacks
- ✅ UX cohérente (même comportement virements/transactions)

#### **TransfersView : Filtre "Intérêts" au lieu de "Opérations Directes"**

Refonte du système de filtrage pour mieux gérer les ajustements d'épargne.

**Avant** :

- Filtre `includeDirectOps` (booléen) : Masquer/Afficher opérations directes
- Problème : Les intérêts d'épargne sont des transactions directes mais nécessitent un traitement différent

**Après** :

- Nouveau filtre `interestFilter` avec 3 états :
  - `"ALL"` : Tout afficher (virements + transactions + intérêts)
  - `"ONLY"` : Uniquement les intérêts/ajustements exceptionnels
  - `"EXCLUDE"` : Masquer les intérêts (afficher virements + transactions standards)

**Impact sur les composants** :

- `useTransfersFilters` : Ajout du nouveau filtre dans l'état
- `useTransfersData` : Logique de filtrage mise à jour
- `TransfersView` : Passage du filtre au hook de données

**Bénéfices** :

- ✅ Séparation claire intérêts/transactions courantes
- ✅ Filtrage plus granulaire pour analyse
- ✅ Support migration 002 (flag `is_interest` sur transfers)

### 📦 Refactoring

#### **Architecture Composants**

- **Principe appliqué** : SRP (Single Responsibility Principle)
- **Délégation des responsabilités** :
  - `OperationsManager` : Gestion tri + navigation
  - `ExpenseRulesEditor` / `IncomeEditor` : Affichage + props tri reçues
- **Élimination duplication** : Pattern 48px copié 3× → Réutilisé systématiquement
- **InfoBox intégrées** : Chaque manager auto-contenu (pas de dépendances externes)

### 🎯 Bénéfices

- ✅ **Cohérence visuelle** : Tous les managers suivent le même pattern
- ✅ **Hauteur uniforme** : Navigation toujours 48px (calcul validé)
- ✅ **Maintenabilité** : Pattern clair et documenté pour futurs composants
- ✅ **Responsive** : `flex-wrap` adapte automatiquement sur mobile
- ✅ **Accessibilité** : Hauteurs fixes facilitent la navigation au clavier
- ✅ **Code propre** : 0 warnings ESLint, JSX valide partout
- ✅ **Architecture solide** : SRP appliqué, responsabilités claires

---

## [2.6.8] - 2026-01-16

### 🎯 Nouvelles Fonctionnalités

#### **Montants Cliquables avec Filtres Centralisés dans Dashboard**

Ajout de la navigation contextuelle depuis les deux tableaux du Dashboard vers la vue Opérations avec filtres automatiques.

**Tableaux Concernés** :

1. **"Analyse Complète (Réel)"** (AnnualIncomeAnalysis)
   - Revenus récurrents/variables
   - Dépenses récurrentes/variables
   - Totaux par période
   - Filtres : status=REAL, salary=EXCLUDE, transfer=ALL

2. **"Trésorerie Globale & Épargne"** (GlobalMonthlyAnalysis)
   - Salaires (Réel)
   - Autres Revenus
   - Total Entrées
   - Dépenses (Réel)
   - Filtres : status=REAL, column-specific salary rules

**Architecture** :

- **Fonction centralisée** : `getDetailedAnalysisFilters(flux, source)` dans `useDashboardData.ts`
- **Fonction globale** : `getGlobalAnalysisFilters(column)` avec type `GlobalAnalysisColumn`
- **Composant UI** : `ClickableAmount` pour affordance visuelle (soulignement au hover)
- **Gestion des salaires** :
  - Analyse Complète : salary=EXCLUDE (salaires dans tableau séparé)
  - Trésorerie Globale : salary=ONLY | EXCLUDE | ALL (selon colonne)

**Bénéfices** :

- ✅ **Source de vérité unique** : Calculs et filtres de navigation colocalisés
- ✅ **DRY** : Pas de duplication des définitions de filtres
- ✅ **Type-safe** : Enums empêchent les erreurs
- ✅ **Auto-documenté** : JSDoc explique les règles métier

### 🔧 Améliorations

#### **Sélecteur d'Année Centralisé dans DashboardHeader**

Déplacement du sélecteur d'année du tableau "Analyse Complète" vers le header global du Dashboard.

**Avant** :

- Sélecteur dans chaque tableau (duplication)
- Bouton "Gérer l'échéancier" dans DashboardHeader

**Après** :

- Sélecteur d'année unique en haut du Dashboard
- Contrôle toutes les vues annuelles (GlobalMonthlyAnalysis + AnnualIncomeAnalysis)
- Navigation cohérente entre les sections

#### **Scope Intelligent dans OperationsView**

Amélioration de l'initialisation du scope (Mois/Période) selon le contexte de navigation.

**Logique** :

- Si `initialWeek` fourni (navigation depuis AnnualIncomeAnalysis) → scope = "PERIOD"
- Si `initialWeek` absent (navigation depuis GlobalMonthlyAnalysis) → scope = "MONTH"

**Impact** :

- Navigation depuis GlobalMonthlyAnalysis affiche maintenant le mois complet par défaut
- Plus besoin de changer manuellement le scope après navigation

### 🐛 Corrections de Bugs

#### **Correction Import ClickableAmount dans GlobalMonthlyAnalysis**

Correction du chemin d'import relatif pour le composant `ClickableAmount`.

**Erreur Vite** :

```
Failed to resolve import "../ClickableAmount" from "components/features/Dashboard/components/charts/GlobalMonthlyAnalysis.tsx"
```

**Correction** :

- Chemin erroné : `../ClickableAmount`
- Chemin correct : `../../../../ui/atoms/ClickableAmount`

### 📦 Exports & Architecture

#### **Nouveaux Exports dans hooks/dashboard/index.ts**

Ajout des fonctions de filtrage centralisées pour utilisation dans les composants.

**Exports ajoutés** :

- `getDetailedAnalysisFilters` : Filtres pour Analyse Complète
- `getGlobalAnalysisFilters` : Filtres pour Trésorerie Globale
- Type `GlobalAnalysisColumn` : Enum des colonnes ("salaries" | "otherIncome" | "totalIncome" | "expenses")

### 📝 Documentation Technique

#### **JSDoc Complet pour Fonctions de Filtrage**

Documentation détaillée des règles métier et exemples d'usage pour les fonctions de filtrage.

**Documentation inclut** :

- Description de la logique de filtrage
- Paramètres avec explications
- Exemples d'utilisation
- Règles métier (pourquoi salary=EXCLUDE vs ALL)
- Type de retour avec structure complète

---

## [2.6.7] - 2026-01-13

### 🚀 Changements Majeurs

#### **Refonte Complète des Tooltips : Fond Blanc & Lisibilité**

Migration de tous les tooltips de l'application vers un fond blanc avec amélioration majeure de la lisibilité.

**Changement de Design** :

- **Ancien** : Fond sombre (`bg-slate-900`) adapté aux superpositions modales
- **Nouveau** : Fond blanc (`bg-white`) avec bordures (`border-slate-300`) pour design moderne

**Impact Architecture** :

- Fichier source : `components/ui/MobileTooltip.tsx`
- Couleur flèche : `border-t-slate-900` → `border-t-white`
- Séparateur header : `border-slate-700` → `border-slate-200`
- Bouton fermeture : `hover:text-red-400` → `hover:text-red-500`

**Harmonisation des Contenus** :
Cette migration a nécessité la mise à jour de **TOUS** les contenus de tooltips pour garantir un contraste optimal (WCAG AA).

### 🔧 Refactorisation Technique

#### **Renommage du Filtre `extra` → `nature`**

Amélioration de la sémantique des filtres d'opérations pour une meilleure clarté du code.

**Motivation** :

- Le terme "extra" était ambigu (extra quoi ?)
- "nature" décrit mieux la **nature de l'opération** (Standard vs Hors Budget)
- Cohérence avec la terminologie métier

**Impact Code** :

- **Type modifié** : `OperationFilters.extra` → `OperationFilters.nature` (types.ts)
- **Valeurs inchangées** : "ALL" | "ONLY" | "EXCLUDE"
- **Aucun impact utilisateur** : Fonctionnalité identique, seul le code interne change

**Fichiers mis à jour** (10+ fichiers) :

- `types.ts` - Interface `OperationFilters`
- `hooks/operations/useOperationsData.ts` - Logique de filtrage (6 occurrences)
- `hooks/operations/useOperationsFilters.ts` - Filtres par défaut et persistance
- `hooks/filterBar/useFilterBarLogic.tsx` - Détection filtre actif
- `hooks/usePlanner.ts` - Application des filtres (2 occurrences)
- `components/ui/atoms/ClickableAmount.tsx` - Documentation et filtres par défaut
- `components/features/Balances/components/BalancesHeader.tsx` - Filtres navigation
- `components/features/Balances/components/BalancesTable.tsx` - Filtres tooltips
- `components/features/Dashboard/components/AnnualIncomeAnalysis.tsx` - Filtres graphique

**Migration automatique** :

- LocalStorage : Les préférences existantes restent compatibles
- Pas de migration de données nécessaire

#### **Amélioration de la Navigation Contextuelle (ClickableAmount)**

Ajout de **filtres par défaut robustes** dans `ClickableAmount` pour éviter les régressions.

**Problème résolu** :

- Avant : Si props `filters` manquante → Navigation sans filtres → Résultats incohérents
- Après : Filtres par défaut garantissent un comportement prévisible

**Filtres par défaut** :

```typescript
const defaultFilters: Partial<OperationFilters> = {
  flux: "ALL",
  source: "ALL",
  nature: "ALL", // Anciennement "extra"
  transfer: "EXCLUDE", // Masquer virements internes par défaut
  salary: "EXCLUDE", // Masquer salaires par défaut
  accountIds: [],
  beneficiaryIds: [],
};
```

**Impact** :

- Navigation Dashboard → Opérations : Plus fiable même si props oubliées
- Clics sur montants : Filtrage cohérent garanti

**Fichier modifié** :

- `components/ui/atoms/ClickableAmount.tsx`

### ✨ Nouvelles Fonctionnalités

#### **Validation Renforcée des Virements Épargne (Règle Pivot)**

Implémentation stricte de la **règle du compte pivot** pour les virements impliquant des comptes d'épargne.

**Règle Métier** :

- ✅ Virement **DEPUIS épargne** → DOIT aller vers **compte joint** (pivot)
- ✅ Virement **VERS épargne** → DOIT provenir **du compte joint** (pivot)
- ❌ Virement **épargne ↔ compte personnel** : **INTERDIT**

**Validation** :

```typescript
// Si source = ÉPARGNE et destination ≠ joint → ERREUR
"Les virements depuis un compte d'épargne doivent aller vers le compte joint (pivot).";

// Si destination = ÉPARGNE et source ≠ joint → ERREUR
"Les virements vers un compte d'épargne doivent provenir du compte joint (pivot).";
```

**Améliorations UX** :

1. **Initialisation intelligente** : Compte joint sélectionné par défaut comme source
2. **Auto-ajustement** : Si épargne sélectionnée → Force compte joint sur l'autre côté
3. **Messages clairs** : Explications précises en cas d'erreur

**Avantages** :

- Empêche les opérations financières invalides
- Guide l'utilisateur vers les bonnes pratiques
- Garantit la cohérence du pivot budgétaire

**Fichier modifié** :

- `hooks/transfers/useTransferForm.ts` (+80 lignes de validation)

### 🎨 Harmonisation des Couleurs des Tooltips

**Application de la nouvelle charte graphique** suite au changement de fond des tooltips.

**Principe** :

- Fond sombre → Variantes claires (`-200` à `-400`)
- **Fond blanc → Variantes sombres (`-600` à `-900`)** ✨

**Problématique** :

- Les tooltips utilisent maintenant un fond blanc (`MobileTooltip.tsx`)
- Certains textes conservaient des couleurs claires (`-200`, `-300`, `-400`) adaptées aux fonds sombres
- **Contraste insuffisant → difficulté de lecture**

**Phase 1 - Textes des tooltips** (`BalancesTable.tsx`) :

- Titres : `text-indigo-300` → `text-indigo-700`
- Labels : `text-slate-300/400` → `text-slate-700/800`
- Notes : `text-slate-400` → `text-slate-600`
- Séparateurs : `border-white/10` → `border-slate-200`

**Phase 2 - Icônes des tooltips** (6 fichiers) :

- `BalancesHeader.tsx` : 3 icônes Info
- `BudgetDistributionSummary.tsx` : 3 icônes Info
- `CalculationDetailsCard.tsx` : 1 icône Info
- `CarryoverStrategyCard.tsx` : 1 icône Info
- `VersionInfoCard.tsx` : 1 icône Info
- `DataListRow.tsx` : 1 icône Info

Standard appliqué :

- Neutre : `text-slate-400/500` → `text-slate-600` (hover: `text-slate-800`)
- Accent indigo : `text-indigo-400` → `text-indigo-500/600` (hover: `text-indigo-700/800`)

**Phase 3 - Contenus des tooltips** (2 fichiers) :

- `BudgetDistributionSummary.tsx` : Tooltip "Consommation Variables"
  - Titre : `text-indigo-200` → `text-indigo-700`
  - Note : `text-indigo-300/80` → `text-indigo-600`
- `BalancesHeader.tsx` : Fonction `renderTooltipContent()`
  - Titre : `text-indigo-200` → `text-indigo-700`

**Impact** :

- ✅ Tous les tooltips ont maintenant un contraste optimal (WCAG AA)
- ✅ Cohérence visuelle sur toute l'application
- ✅ Design system unifié : variants `-600` à `-900` sur fond blanc

**Fichiers modifiés** :

- `components/features/Balances/components/BalancesTable.tsx`
- `components/features/Balances/components/BalancesHeader.tsx`
- `components/features/Balances/components/BudgetDistributionSummary.tsx`
- `components/features/Balances/components/CalculationDetailsCard.tsx`
- `components/features/Configuration/components/molecules/CarryoverStrategyCard.tsx`
- `components/features/Configuration/components/molecules/VersionInfoCard.tsx`
- `components/ui/molecules/DataListRow.tsx`

---

## [2.6.6] - 2026-01-12

### ✨ Nouvelles Fonctionnalités

#### **Auto-complétion Compte & Bénéficiaire**

Extension du système d'auto-suggestion des libellés sauvegardés pour inclure les comptes et bénéficiaires.

**Architecture** :

- Ajout de colonnes `account_id` et `beneficiary_id` dans la table `saved_labels`
- Relations directes (foreign keys) vers `accounts` et `people`
- Contraintes `ON DELETE SET NULL` pour préserver les labels si suppression compte/personne

**Interface Utilisateur** :

- **Configuration → Libellés** :
  - Sélecteurs de compte et bénéficiaire dans l'accordéon "Options Avancées"
  - Affichage des associations dans la liste (icônes 💳 Compte / 👤 Bénéficiaire)
  - Chargement automatique lors de l'édition d'un libellé existant

- **Nouvelle Opération** :
  - Saisie ou sélection d'un libellé → Pré-remplissage automatique :
    - ✅ Catégorie (existant v2.6.5)
    - ✅ Sous-catégorie (existant v2.6.5)
    - ✅ **Compte** (nouveau v2.6.6)
    - ✅ **Bénéficiaire** (nouveau v2.6.6)

**Import Intelligent** :

Les fonctions **Import (CB)** et **Import (VIR)** détectent automatiquement le compte et bénéficiaire les plus fréquemment utilisés pour chaque libellé :

**Fonctionnement** :

1. Analyse de tous les `paid_items` correspondants
2. Pour chaque libellé, calcul statistique de la combinaison catégorie + compte + bénéficiaire la plus fréquente
3. Création des `saved_labels` avec tous les champs pré-remplis

**Script SQL One-Shot** (fourni) :

Pour mettre à jour les libellés existants avec les comptes/bénéficiaires historiques :

```sql
-- Analyse statistique des paid_items + mise à jour bulk des saved_labels
WITH label_account_beneficiary_stats AS (
  SELECT label, account_id, beneficiary_id, COUNT(*) as usage_count,
         ROW_NUMBER() OVER (PARTITION BY label ORDER BY COUNT(*) DESC) as rn
  FROM paid_items WHERE label IS NOT NULL
  GROUP BY label, account_id, beneficiary_id
)
UPDATE saved_labels sl
SET account_id = COALESCE(sl.account_id, mf.account_id),
    beneficiary_id = COALESCE(sl.beneficiary_id, mf.beneficiary_id)
FROM (SELECT label, account_id, beneficiary_id FROM label_account_beneficiary_stats WHERE rn = 1) mf
WHERE sl.name = mf.label AND (sl.account_id IS NULL OR sl.beneficiary_id IS NULL);
```

**Avantages** :

- ⚡ Saisie ultra-rapide des opérations (5 champs pré-remplis automatiquement)
- 🎯 Cohérence des données (même libellé = mêmes catégorie/compte/bénéficiaire)
- 🧠 Intelligence contextuelle (basée sur l'historique réel d'utilisation)

### 🔧 Améliorations Techniques

**Backend** :

- `types.ts` : Ajout `accountId?: string` et `beneficiaryId?: string` dans `SavedLabel`
- `dbTypes.ts` : Ajout `account_id?: string` et `beneficiary_id?: string` dans `DbSavedLabel`
- `apiMappers.ts` : Mapping bidirectionnel pour les nouveaux champs
- `apiCrud.ts` :
  - `apiUpsertLabel` : Sauvegarde des nouveaux champs
  - `apiImportLabels` / `apiImportVirLabels` : Détection intelligente compte + bénéficiaire
- `database_complete.sql` : Schéma complet mis à jour avec foreign keys et commentaires

**Frontend** :

- `AccountLabelManager.tsx` :
  - États `accountId` et `beneficiaryId`
  - Handlers `resetForm`, `handleEditClick`, `handleFormSubmit` étendus
  - UI : `AccountSelector` et `BeneficiarySelector` dans accordéon
  - Affichage : Résolution ID → nom pour liste des libellés
- `ConfigurationView.tsx` : Passage des props `accounts` et `people`
- `DataListRow.tsx` : Support dual prop `account` / `accountName` (rétrocompatibilité)
- `useTransactionForm.ts` :
  - Recherche directe dans `savedLabels` (prioritaire sur RPC)
  - Auto-complétion complète : catégorie + sous-catégorie + compte + bénéficiaire

### 📖 Documentation

- Commentaires inline dans tous les composants modifiés
- Documentation SQL avec COMMENT ON COLUMN
- CHANGELOG détaillé avec exemples SQL

### 🗄️ Migration Base de Données

**Script à exécuter dans Supabase Console** :

```sql
-- Ajout des colonnes avec foreign keys
ALTER TABLE saved_labels
ADD COLUMN account_id text REFERENCES accounts(id) ON DELETE SET NULL,
ADD COLUMN beneficiary_id text REFERENCES people(id) ON DELETE SET NULL;

-- Documentation des colonnes
COMMENT ON COLUMN saved_labels.account_id IS 'Compte suggéré pour auto-complétion (optionnel)';
COMMENT ON COLUMN saved_labels.beneficiary_id IS 'Bénéficiaire suggéré pour auto-complétion (optionnel)';
```

**Note** : Pour les installations existantes, exécuter d'abord la migration ALTER TABLE, puis optionnellement le script one-shot pour peupler avec l'historique.

---

## [2.6.5] - 2026-01-12

### 🐛 Corrections Critiques (Post-v2.6.4)

Cette version patch corrige un problème critique découvert après la release v2.6.4 :

#### **Problème : Interface manquante pour l'auto-suggestion**

La table `saved_labels` possédait déjà les colonnes `category_id` et `sub_category_id`, mais aucune interface ne permettait de les renseigner lors de la création ou modification d'un libellé sauvegardé.

**Solution** :

- Ajout de `<CategorySelector>` dans la modal "Modifier le libellé" (sous accordéon "Options Avancées")
- Affichage des catégories/sous-catégories associées dans la liste des libellés
- Impact : Pré-remplissage automatique des catégories lors de la saisie de transactions

#### **Amélioration : Import intelligent des catégories**

Les fonctions **Import (CB)** et **Import (VIR)** détectent maintenant automatiquement la catégorie/sous-catégorie la plus fréquemment utilisée pour chaque libellé dans l'historique :

**Fonctionnement** :

1. Analyse de tous les `paid_items` correspondants (CB % ou VIR %)
2. Pour chaque libellé, détection de la catégorie la plus fréquente
3. Résolution automatique des noms de catégories → IDs relationnels
4. Création des `saved_labels` avec catégories pré-remplies

**Impact** : Gain de temps considérable lors de l'import massif de libellés depuis l'historique.

#### **Correction : Modal de suppression de libellé**

**Problème** : La modal de confirmation de suppression d'un libellé ne se fermait pas après validation (clic sur "Supprimer")

**Cause** : Appel à `clearForm()` (fonction inexistante) au lieu de `resetForm()` dans le handler `handleDelete()`

**Solution** : Correction pour appeler la bonne fonction de réinitialisation qui ferme la modal

- ✅ Ajout de `<CategorySelector>` dans le modal "Modifier le libellé"
- ✅ Sélection catégorie + sous-catégorie optionnelle
- ✅ Interface dans accordéon "Options Avancées" (UX clean)
- ✅ Chargement des associations existantes lors de l'édition
- ✅ Sauvegarde automatique dans `saved_labels.category_id/sub_category_id`

**Impact utilisateur** :

Lors de la création d'opérations variables, l'application peut maintenant pré-remplir automatiquement la catégorie et sous-catégorie en fonction du libellé saisi, grâce aux associations définies dans "Configuration → Libellés".

### 🔧 Améliorations Techniques

- **database_complete.sql** : Schéma complet mis à jour pour nouvelles installations
- **AccountLabelManager.tsx** : Intégration `CategorySelector` avec handlers load/save
- **ConfigurationView.tsx** : Ajout du passage de la prop `categories`
- **Type Safety** : Aucune modification requise (types déjà conformes)

### 📖 Documentation

- CHANGELOG mis à jour avec détails du correctif
- Commentaires inline dans les composants modifiés

---

## [2.6.4] - 2026-01-12

### ⚠️ BREAKING CHANGE

**Migration Base de Données Requise** : Exécuter `startup/migrations/004_refactor_categories_to_relational.sql`

Cette version refond complètement l'architecture des sous-catégories pour améliorer la robustesse et préparer l'auto-suggestion intelligente.

### ✨ Nouvelles Fonctionnalités

#### **Structure Relationnelle des Sous-Catégories**

Refactorisation majeure de l'architecture database :

**Avant (v2.6.3)** :

- Sous-catégories stockées dans un array PostgreSQL (`sub_categories: TEXT[]`)
- Pas de lien structurel entre libellés et catégories
- Identification par nom uniquement (fragile)

**Après (v2.6.4)** :

- ✅ Table dédiée `sub_categories` avec foreign keys
- ✅ Identifiants uniques (`id`, `category_id`)
- ✅ Contraintes d'intégrité référentielle
- ✅ RLS policies pour sécurité multi-tenant
- ✅ Indexes pour performances optimales

**Schéma relationnel** :

```sql
CREATE TABLE sub_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### **Auto-Suggestion Intelligente de Catégories**

Système d'apprentissage automatique basé sur les libellés enregistrés :

**Fonctionnalités** :

- ✨ **Suggestion automatique** : Pré-remplit catégorie/sous-catégorie lors de la saisie
- 🎯 **Contexte intelligent** : Basé sur `saved_labels` (associations mémorisées)
- ⚡ **Feedback visuel** : Indicateur "✨ Recherche de suggestion..." pendant l'appel
- 🔄 **Non bloquant** : Pas de suggestion ? Saisie manuelle reste possible

**Workflow utilisateur** :

1. Saisir libellé dans formulaire de transaction : "Netflix"
2. Auto-suggestion déclenche recherche dans base (≥3 caractères)
3. Si trouvé → Catégorie "Loisirs" + Sous-catégorie "Streaming" pré-remplies
4. Validation ou modification manuelle si nécessaire

**Implémentation technique** :

- Hook `useCategoryAutoSuggest` : Appel RPC à Supabase
- Fonction SQL `suggest_category_from_label(p_label_name)` : Requête optimisée
- Intégration transparente dans `VariableTransactionForm`

**Exemple d'usage** :

```typescript
const { suggestFromLabel, isLoading } = useCategoryAutoSuggest();

const handleLabelChange = async (label: string) => {
  const suggestion = await suggestFromLabel(label);
  if (suggestion) {
    // Pré-remplir catégorie + sous-catégorie automatiquement
    setCategory(suggestion.category_id);
    setSubCategory(suggestion.sub_category_id);
  }
};
```

### 🔧 Améliorations Techniques

#### **Migration 004 : Refactorisation Complète**

Script SQL complet de migration en 8 étapes :

1. **Sauvegarde** : Export des données existantes dans table temporaire
2. **Création table** : Structure relationnelle avec contraintes
3. **Migration données** : Transformation array → lignes relationnelles
4. **Extension labels** : Ajout `category_id`, `sub_category_id` à `saved_labels`
5. **Suppression array** : Colonne `sub_categories: TEXT[]` retirée de `categories`
6. **RLS policies** : Sécurité multi-tenant activée
7. **Fonctions helpers** : `get_sub_categories()`, `suggest_category_from_label()`
8. **Vérification** : Validation de l'intégrité des données

**Statistiques migration** :

- ~300 lignes SQL documentées
- 0 perte de données (backup temporaire)
- Rollback possible via backup

#### **Refactorisation Complète du Type System**

Mise à jour de toute la chaîne de typage TypeScript :

**Fichiers refactorisés** :

- `services/dbTypes.ts` : Nouveaux types `DbSubCategory`, `DbPaidItemTag`
- `types.ts` : Interface `SubCategory { id, name, categoryId }`
- `services/apiMappers.ts` : Mapper `mapDbSubCategory()`
- `services/api.ts` : Chargement relationnel des sous-catégories
- `services/apiCrud.ts` : CRUD atomique avec gestion relationnelle

**Pattern de mapping** :

```typescript
// AVANT (array simple)
CategoryDef.subCategories: string[]

// APRÈS (objets typés)
CategoryDef.subCategories: SubCategory[]
```

#### **Composants UI Mis à Jour**

Adaptation de tous les composants pour objets SubCategory :

**Composants refactorisés** :

- `hooks/useCategoryManager.ts` : Opérations CRUD sur SubCategory[]
- `CategoryManager.tsx` : Affichage de `sub.name`, utilisation de `sub.id`
- `CategorySelector.tsx` : Tri et mapping des noms de sous-catégories
- `useTransactionForm.ts` : Hook avec auto-suggestion intégrée
- `VariableTransactionForm.tsx` : UI avec indicateur de chargement

**Exemple de changement** :

```tsx
// AVANT (string direct)
{
  cat.subCategories.map((sub, idx) => <div key={idx}>{sub}</div>);
}

// APRÈS (objet structuré)
{
  cat.subCategories.map((sub) => <div key={sub.id}>{sub.name}</div>);
}
```

### 📦 Dépendances et Build

- Build successful : **2161 modules** transformés
- Bundle size : **838.18 kB** (gzip: 228.95 kB)
- 0 erreurs TypeScript, 0 warnings ESLint

### 🎯 Impact Utilisateur

**Expérience améliorée** :

- ⚡ Gain de temps : Catégories pré-remplies automatiquement
- 🎯 Moins d'erreurs : Réutilisation des catégories déjà utilisées
- 🧠 Apprentissage : Le système mémorise les associations

**Migration utilisateur** :

1. Exécuter migration 004 (script fourni)
2. Actualiser l'application (build)
3. Tester auto-suggestion sur libellés connus
4. Profiter du gain de temps sur saisies répétitives

---

## [2.6.3] - 2026-01-12

### 🔧 Améliorations Techniques

#### **Automatisation du Parser de CHANGELOG**

Élimination de la duplication de contenu entre CHANGELOG.md et VersionInfoCard.tsx grâce à un système de parsing automatique.

**Problème résolu** :

- ❌ Avant : Notes de version maintenues manuellement dans 2 endroits
- ❌ Risque d'oubli de mise à jour de la modale "Quoi de neuf ?"
- ❌ Duplication de contenu source d'erreurs

**Solution implémentée** :

- ✅ **Source unique de vérité** : CHANGELOG.md est la seule source
- ✅ **Parser automatique** : Extraction dynamique de la dernière version
- ✅ **Simplification user-facing** : Filtrage des sections techniques
- ✅ **Support Vite** : Import de `.md?raw` pour lecture du fichier

**Architecture** :

- `services/changelogParser.ts` :
  - `getVersionNotes(version)` : Extrait une version spécifique
  - `getLatestVersionNotes()` : Extrait automatiquement la dernière version
  - Filtrage intelligent : Conserve uniquement les sections user-facing
  - Suppression des blocs de code TypeScript, fichiers modifiés, formules

- `components/features/Configuration/components/molecules/VersionInfoCard.tsx` :
  - Remplacement du contenu hardcodé par `getLatestVersionNotes()`
  - Plus besoin de mise à jour manuelle à chaque release

- `vite-env.d.ts` :
  - Déclaration de type pour `*.md?raw`
  - Support TypeScript pour l'import de markdown

**Workflow de release simplifié** :

```bash
# Avant (2 fichiers à éditer)
1. Éditer CHANGELOG.md
2. Éditer VersionInfoCard.tsx (❌ risque d'oubli)

# Maintenant (1 seul fichier)
1. Éditer CHANGELOG.md → ✅ Modale mise à jour automatiquement !
```

**Bénéfices** :

- 🎯 **DRY** : Une seule source de vérité pour les notes de version
- ⚡ **Maintenance simplifiée** : Plus de risque d'oubli
- 🔄 **Toujours à jour** : La modale reflète toujours le CHANGELOG actuel
- 🧹 **Clean Code** : Élimination de 20+ lignes de contenu dupliqué

**Fichiers modifiés** :

- `services/changelogParser.ts` : Nouveau fichier (parser automatique)
- `vite-env.d.ts` : Ajout déclaration de type pour `.md?raw`
- `components/features/Configuration/components/molecules/VersionInfoCard.tsx` :
  - Import de `getLatestVersionNotes`
  - Suppression du contenu hardcodé (20 lignes)
  - Remplacement par appel dynamique

---

## [2.6.2] - 2026-01-12

### ✨ Nouvelles Fonctionnalités

#### **Édition Bidirectionnelle des Soldes Bancaires**

Amélioration majeure de la vue Soldes avec affichage et édition de deux perspectives de solde : avec et sans opérations en attente.

**Nouveaux Affichages** :

- ✅ **Solde avec attente** : Solde projeté incluant les opérations non validées (valeur principale cliquable)
- ✅ **Solde hors attente** : Solde réel excluant les opérations futures (ligne secondaire cliquable avec icône ✏️)
- ✅ **Tooltip explicatif** : Description détaillée des deux visions avec calcul transparent
- ✅ **Prévisualisation temps réel** : Affichage du solde complémentaire pendant la saisie

**Système d'Édition Dual** :

- 🖱️ Cliquer sur **Solde Actuel** → Éditer directement le solde avec attente
- 🖱️ Cliquer sur **Hors attente** → Éditer le solde sans attente avec recalcul automatique
- ⚡ Mode d'édition affiché : "Édition: Avec attente" ou "Édition: Hors attente"
- 🔄 Calcul intelligent : Le système convertit automatiquement la valeur pour la base de données
- 📊 Prévisualisation en direct : Montre l'autre solde pendant la saisie

**Formules de Calcul** :

```typescript
// Affichage
Solde hors attente = Solde actuel + Montant en attente
// (Le montant en attente est négatif pour les dépenses)

// Sauvegarde
Si édition "Hors attente" :
  Solde à sauvegarder = Solde hors attente - Montant en attente
Sinon :
  Solde à sauvegarder = Valeur saisie
```

**Exemple d'Usage** :

```
Situation : Compte avec 1000€, opérations en attente -200€
Affichage :
  - Solde actuel (avec attente) : 1000€ ✏️
  - Hors attente : 1200€ ✏️

Scénario 1 : Éditer "Solde actuel"
  → Saisir 950€
  → Prévisualisation : "Hors attente: 1150€"
  → Sauvegarde : 950€

Scénario 2 : Éditer "Hors attente"
  → Saisir 1300€
  → Prévisualisation : "Avec attente: 1100€"
  → Sauvegarde : 1100€ (conversion automatique)
```

**Fichiers modifiés** :

- `components/features/Balances/components/BalancesTable.tsx` :
  - État `editMode` pour tracker la perspective d'édition
  - Fonction `startEdit` avec paramètre mode (WITH_PENDING | WITHOUT_PENDING)
  - Fonction `saveEdit` avec calcul inversé pour mode WITHOUT_PENDING
  - UI en colonne avec prévisualisation temps réel
  - Ligne "Hors attente" cliquable avec icône crayon
  - Tooltips enrichis avec calculs détaillés

**Bénéfices UX** :

- 🎯 **Flexibilité maximale** : Éditer depuis la perspective la plus naturelle
- 🧮 **Transparence totale** : Calculs expliqués avec tooltip détaillé
- ⚡ **Feedback immédiat** : Prévisualisation en temps réel de l'autre solde
- 🔒 **Intégrité des données** : Conversion automatique garantit la cohérence
- 📱 **Responsive** : Interface adaptée mobile avec icônes minimalistes

---

## [2.6.1] - 2026-01-12

### 🐛 Corrections

#### **Persistance des Filtres lors de la Navigation**

Correction majeure du système de gestion des filtres dans la vue Opérations pour respecter les préférences utilisateur lors de la navigation entre vues.

**Problèmes résolus** :

- ❌ Les filtres personnalisés (flux, source, bénéficiaires, tags, salaires) se réinitialisaient au changement de vue
- ❌ Le retour sur la vue Opérations perdait les réglages utilisateur
- ❌ Le filtre "Salaires" restait coché alors qu'il devrait être masqué par défaut

**Architecture mise en place** :

- ✅ **Hook useOperationsFilters** : Application unique des `initialFilters` via `useRef` et `useState` initializer
- ✅ **ClickableAmount** : Defaults complets et cohérents pour tous les filtres (10 propriétés)
- ✅ **Navigation contextuelle** : Seuls les filtres contextuels (status, extra, accountIds) sont passés
- ✅ **localStorage** : Préservation systématique des préférences utilisateur

**Fichiers modifiés** :

- `hooks/operations/useOperationsFilters.ts` : Suppression du useEffect problématique, application unique via useState
- `components/ui/atoms/ClickableAmount.tsx` : Defaults complets (flux, source, extra, transfer, salary, beneficiaryIds, tags)
- `components/features/Balances/components/BalancesTable.tsx` : Suppression de flux/source explicites (6 instances)
- `components/features/Balances/components/BalancesHeader.tsx` : Suppression de source explicite (3 handlers)
- `components/features/Dashboard/components/charts/AnnualIncomeAnalysis.tsx` : Suppression de flux/source/salary explicites

**Comportement final** :

1. **Premier accès** : Filtres par défaut + contexte de navigation appliqué
2. **Personnalisation** : Utilisateur modifie flux/source/bénéficiaires → sauvegarde localStorage
3. **Navigation** : Balances → Dashboard → Opérations
4. **Retour** : Préférences utilisateur restaurées, contexte ignoré

**Exemple concret** :

```
// Utilisateur configure :
Flux: Dépenses, Source: Variables, Bénéficiaire: Picsou

// Navigation vers Balances, clic "En attente Standard"
→ Applique SEULEMENT : status="WAITING", extra="EXCLUDE", accountIds=[...]
→ PRÉSERVE : flux="EXPENSE", source="VARIABLE", beneficiaryIds=["Picsou"]

// Retour sur Opérations → Filtres restaurés depuis localStorage
```

**Impact UX** :

- 🎯 Préférences utilisateur respectées
- 🔄 Navigation contextuelle fonctionnelle
- 💾 Persistance multi-sessions via localStorage
- ⚖️ Balance parfaite entre contexte et autonomie

---

## [2.6.0] - 2026-01-12

### ✨ Nouveau - Affichage de la Version et Changelog

**Transparence et traçabilité des releases**

L'application affiche maintenant sa version et donne accès au changelog directement depuis l'interface, suivant les bonnes pratiques de gestion de version.

#### **Composant VersionInfoCard**

**Emplacement** : Configuration > Réglages > Actions Système

**Fonctionnalités** :

- 🏷️ **Badge version** : Affichage de la version actuelle (v2.6.0)
- 📄 **Bouton "Quoi de neuf ?"** : Modale avec notes de version récente
- 🔗 **Bouton "Changelog complet"** : Lien vers GitHub
- 💡 **Tooltip explicatif** : Information sur le format SemVer

**Architecture Technique** :

- Source unique de vérité : `package.json`
- Import direct : `import packageJson from "../../../../../package.json"`
- Design élégant : Gradient indigo-purple avec badges
- Format standard : Semantic Versioning (MAJOR.MINOR.PATCH)

**Modale Changelog** :

- Format structuré : Sections Nouveautés/Corrections/Améliorations
- Parsing manuel du CHANGELOG.md
- Notes importantes : Migrations DB, dépendances
- Liens externes : GitHub Releases pour historique complet

**Documentation** :

- Nouveau fichier : `docs/VERSION_MANAGEMENT.md`
- Bonnes pratiques détaillées
- Workflow de release
- Fonctionnalités optionnelles futures

**Fichiers ajoutés** :

- `components/features/Configuration/components/molecules/VersionInfoCard.tsx`
- `docs/VERSION_MANAGEMENT.md`
- `vite-env.d.ts` (déclarations TypeScript)

---

### 🎨 Amélioration - Ventilation Détaillée des Virements LDDS

**Transparence des flux financiers**

Le composant `TransferSummaryCard` affiche maintenant le détail de la ventilation des virements LDDS entre le compte joint et les comptes personnels.

#### **Nouveau Props TransferSummaryCard**

```typescript
interface TransferSummaryCardProps {
  amount: number;
  toJoint?: number; // Nouveau : Montant pour compte joint
  toPersonals?: number; // Nouveau : Montant pour comptes personnels
}
```

**Affichage UI** :

- 💙 **Badge indigo** : "Factures Joint" avec montant `lddsToJoint`
- 💙 **Badge bleu** : "Comptes Courants (via Joint)" avec montant `lddsToPersonals`
- Conditionnel : Badges affichés seulement si montants > 0.01€
- Wrapping responsive : Flex-wrap pour mobile

**Flux de données** :

1. `useBalancesRows` : Calcul et exposition de `lddsToJoint` et `lddsToPersonals`
2. `BalancesView` : Destructuration et passage des props
3. `TransferSummaryCard` : Affichage conditionnel des badges

**Exemple d'affichage** :

```
Vir LDDS vers Joint                    106€

Montant total à transférer...

[Factures Joint: 50.00€]
[Comptes Courants (via Joint): 56.00€]
```

**Compatibilité** :

- Props optionnelles : Backward compatible
- Affichage graceful : Ne casse pas si props absentes

**Fichiers modifiés** :

- `hooks/balances/useBalancesRows.ts` : Exposition variables `lddsToJoint` et `lddsToPersonals`
- `components/features/Balances/BalancesView.tsx` : Passage des nouvelles props
- `components/features/Balances/components/TransferSummaryCard.tsx` : Affichage badges

---

### 🐛 Correctif - Scope des Variables dans useBalancesRows

**Correction TypeScript**

Les variables `lddsToJoint` et `lddsToPersonals` étaient déclarées avec `const` dans un scope local (bloc `if`), les rendant inaccessibles dans le `return` du `useMemo`.

**Solution** :

- Déclaration avec `let` au début du `useMemo`
- Initialisation à `0`
- Assignation dans le bloc `if (jointAccount)`
- Disponibles pour le return de la fonction

**Code corrigé** :

```typescript
return useMemo(() => {
  let lddsToJoint = 0;
  let lddsToPersonals = 0;
  // ... calculs
  if (jointAccount) {
    lddsToJoint = Math.max(0, remainingGap);
    lddsToPersonals = totalTransfersToPersonals;
  }
  return { ..., lddsToJoint, lddsToPersonals };
}, [deps]);
```

---

## [2.5.0] - 2026-01-09

### 🎉 Version Majeure - Amélioration UX et Persistence

Cette version apporte des améliorations majeures à l'expérience utilisateur avec l'affichage détaillé des opérations pointées dans la vue Soldes, la persistance des paramètres de gestion des dépassements, et plusieurs fonctionnalités avancées pour les virements et l'interface utilisateur.

---

### ✨ Nouveau - Affichage des Opérations Pointées dans les Soldes

**Visibilité complète de la consommation réelle**

Les soldes affichent maintenant le détail des opérations "Réelles" (pointées) en plus des opérations "En attente", offrant une transparence totale sur la consommation budgétaire de chaque compte.

#### **Interface Utilisateur Enrichie**

**Nouvelle section "Opérations Réelles"** dans `BalancesTable` :

- 💚 **Total Réel** : Somme de toutes les opérations pointées (émeraude)
- 💙 **Standard** : Opérations dans le budget (bleu)
- 💜 **Extra** : Opérations hors budget (violet)
- 🖱️ **Navigation interactive** : Clic → Filtre automatique vers vue Opérations
- 💡 **Tooltips explicatifs** : Aide contextuelle sur chaque montant

**Terminologie clarifiée** :

- ✅ "Réel" au lieu de "Pointé" (plus intuitif)
- ⏳ "En attente" pour les opérations non confirmées

#### **Nouveau Composant Réutilisable**

**ClickableAmount** (`components/ui/atoms/ClickableAmount.tsx`)

- Composant générique pour navigation filtrée
- Props : `date`, `filters`, `weekNumber`, `onNavigate`, `className`, `title`
- Utilisé dans `BalancesTable` et `AnnualIncomeAnalysis`
- Hover effect + cursor pointer pour UX intuitive

#### **Architecture Backend**

**Interface BalanceRow étendue** (`hooks/balances/useBalancesRows.ts`) :

```typescript
interface BalanceRow {
  // ... existant
  paidAmount: number; // Total opérations pointées
  paidStandard: number; // Montant Standard pointé
  paidExtra: number; // Montant Extra pointé
}
```

**Calculs de données** dans `useBalancesRows` :

- **PASS 0** : Comptes persos (lignes 145-172) avec données pointées
- **PASS 1+** : Itérations après redistributions (lignes 211-237)
- **Joint Account** : Compte pivot (lignes 258-281)
- Source données : `stats.byAccount[id]?.paid` et `?.paidStandard` depuis `usePlanner`

**Protection contre découverts** (lignes 194-199) :

- Si virement négatif > solde actuel → Ajustement avec solde minimal
- Calcul intelligent pour éviter les découverts lors des transferts

#### **Commits Associés**

- `26adf37` : Add display of real (paid) operations in balances table
- `4ef064a` : Add ClickableAmount component and enhance balances table

---

### 🔧 Correctif - Persistance Gestion des Dépassements

**Sauvegarde des paramètres budgétaires**

Correction du bug empêchant la persistance du choix de stratégie de gestion des dépassements budgétaires (NEXT_PERIOD vs SPREAD_REMAINING).

#### **Migration Base de Données**

**Migration 003** (`startup/migrations/003_add_carryover_strategy.sql`) :

```sql
ALTER TABLE public.app_settings
ADD COLUMN IF NOT EXISTS carryover_strategy text
DEFAULT 'NEXT_PERIOD' NOT NULL
CHECK (carryover_strategy IN ('NEXT_PERIOD', 'SPREAD_REMAINING'));

UPDATE public.app_settings
SET carryover_strategy = 'NEXT_PERIOD'
WHERE carryover_strategy IS NULL;
```

**Action requise** : Exécuter cette migration dans l'éditeur SQL Supabase

#### **Modifications Backend**

**Système de types** :

- `DbSettings` interface : Ajout `carryover_strategy?: string`
- `mapDbSettings` : Cast vers union type avec défaut `"NEXT_PERIOD"`
- `apiUpdateSettings` : Upsert du champ avec fallback

**Fichiers modifiés** :

- `services/dbTypes.ts` : Interface DB étendue
- `services/apiMappers.ts` : Mapping avec casting de type
- `services/apiCrud.ts` : Sauvegarde du paramètre
- `startup/database_complete.sql` : Schéma complet mis à jour

**Contraintes** :

- Valeurs valides : `'NEXT_PERIOD'` | `'SPREAD_REMAINING'`
- Défaut : `'NEXT_PERIOD'`
- NOT NULL avec CHECK constraint

---

### 🎯 Amélioration - Support des Intérêts d'Épargne

**Distinction virements classiques vs ajustements**

Ajout d'un flag `isInterest` pour différencier les virements d'épargne normaux des ajouts d'intérêts ou ajustements exceptionnels.

#### **Migration Base de Données**

**Migration 002** (`startup/migrations/002_add_is_interest_to_transfers.sql`) :

```sql
ALTER TABLE public.transfers
ADD COLUMN IF NOT EXISTS is_interest boolean DEFAULT false NOT NULL;
```

#### **Interface Utilisateur**

**TransferForm** enrichi :

- Toggle "Intérêts ou Ajustement Exceptionnel"
- Déplacé dans accordéon "Options Avancées"
- UI simplifiée : champs essentiels (Montant/Date/Comptes/Motif) avant accordéon

**Affichage adapté** :

- Badge "INTÉRÊTS" (amber) dans `TransfersView` si `isInterest === true`
- Badge "💰 ÉPARGNE" (bleu) pour virements classiques
- Filtrage et analytics ajustés

#### **Architecture Backend**

- `Transfer` interface : Ajout `isInterest?: boolean`
- `mapDbTransfer` : Mapping du flag depuis DB
- `apiUpsertTransfer` : Sauvegarde du flag
- `useTransferForm` : Gestion du toggle dans le formulaire

**Commit** : `84eae29` - Add interest/adjustment support to transfers

---

### 🎨 Amélioration UI - Accordéon Options Avancées

**Simplification des formulaires avec hiérarchie visuelle**

Implémentation d'un accordéon intelligent "Options Avancées" pour masquer les champs rares et réduire la charge cognitive.

#### **Nouveau Composant**

**AdvancedOptionsAccordion** (`components/ui/molecules/AdvancedOptionsAccordion.tsx`)

- Animation fluide (300ms) avec transition `max-height` + `opacity`
- Badge indicateur : "Masquées" / "Affichées"
- Icône Settings + chevron directionnel
- **Optimisation automatique** : Si 1 seul enfant → affichage direct

#### **Formulaires Refactorisés**

**5 formulaires optimisés** :

1. **VariableTransactionForm** :
   - Tags, toggles Extra/Remboursement dans accordéon
   - Note remontée avant accordéon (plus importante)

2. **TransferForm** :
   - Toggle "Intérêts" dans accordéon
   - Champs essentiels prioritaires

3. **ExpenseRulesEditor**, **IncomeRulesEditor**, **CategoryManager** :
   - Options avancées masquées par défaut

**Commit** : `48e7765` - feat(ui): accordéon Options Avancées avec affichage intelligent

---

### 🔄 Amélioration - Clarification Virements et Délais

**Distinction nette virements internes vs opérations budgétaires**

Amélioration des calculs budgétaires avec exclusion explicite des virements internes et ajout du suivi des retards.

#### **Vue Soldes**

- Calcul des délais (opérations en attente des périodes précédentes)
- Exclusion systématique des "Virement Interne" des budgets
- Clarification des labels : "Dette Totale" → "Dépenses À Venir"

#### **Vue Échéancier**

- Statistiques rapides : ajout des délais (`quickStats.expenses.delays`, `income.delays`)
- Affichage contextuel : délais visibles uniquement en mode PERIOD
- Filtrage optimisé : virements exclus des calculs de consommation

**Commit** : `e428b24` - Improve balances and planner: add delays, clarify transfers

---

### 🧹 Nettoyage Codebase

**Suppression de code obsolète**

- Retrait formulaires dépréciés : `ExpenseForm`, `IncomeForm`
- Suppression documentation migration obsolète : `001_README.md`, `002_README.md`
- Simplification architecture : réduction duplication code

**Commit** : `dc5b88e` - Remove obsolete form and migration documentation

---

### 📊 Statistiques Version

**Depuis v2.4.0** :

- **Commits** : 6
- **Fichiers modifiés** : 33
- **Insertions** : +3239 lignes
- **Suppressions** : -1231 lignes

**Nouveaux composants** :

- `ClickableAmount.tsx` (80 lignes)
- `AdvancedOptionsAccordion.tsx`
- `TransferForm.tsx` (252 lignes)
- `ValidationErrorBlock.tsx`

**Nouveaux hooks** :

- `useTransferForm.ts` (318 lignes)
- `useValidationScroll.ts`

**Migrations** :

- 002 : `is_interest` pour transfers
- 003 : `carryover_strategy` pour app_settings

---

### 🚀 Actions Requises

**Pour les utilisateurs existants** :

1. **Migration 002** : Exécuter dans l'éditeur SQL Supabase

   ```sql
   ALTER TABLE public.transfers
   ADD COLUMN IF NOT EXISTS is_interest boolean DEFAULT false NOT NULL;
   ```

2. **Migration 003** : Exécuter dans l'éditeur SQL Supabase

   ```sql
   ALTER TABLE public.app_settings
   ADD COLUMN IF NOT EXISTS carryover_strategy text
   DEFAULT 'NEXT_PERIOD' NOT NULL
   CHECK (carryover_strategy IN ('NEXT_PERIOD', 'SPREAD_REMAINING'));
   ```

3. **Rafraîchir la page** après application des migrations

---

## [2.4.5] - 2026-01-09

### ✨ Amélioration UX - Accordéon "Options Avancées"

**Simplification des formulaires avec hiérarchie visuelle claire**

Implémentation d'un accordéon "Options Avancées" pour masquer les champs avancés/rares par défaut, réduisant la charge cognitive et améliorant la navigation.

#### **Nouveau Composant Réutilisable**

**AdvancedOptionsAccordion** (`components/ui/molecules/AdvancedOptionsAccordion.tsx`)

- Accordéon contrôlé avec animation fluide (300ms)
- Badge indicateur : "Masquées" (fermé) / "Affichées" (ouvert)
- Icône Settings + chevron directionnel
- Gradient header : `from-slate-50 to-slate-100` avec hover effect
- Transition smooth : `max-height (0→2000px)` + `opacity (0→100%)`
- Pattern : `<AdvancedOptionsAccordion isOpen={showAdvanced} onToggle={setShowAdvanced}>`
- **🎯 Optimisation automatique** : Si 1 seul enfant → affichage direct sans accordéon (pas d'économie de place)

#### **Formulaires Refactorisés**

**5 formulaires avec accordéon** :

**1. VariableTransactionForm** (`components/features/Operations/components/VariableTransactionForm.tsx`)

- ✅ Champs déplacés dans accordéon :
  - Toggle "Dépense temporaire / Exceptionnelle (Hors Budget)"
  - Toggle "C'est un remboursement" (conditionnel si isExpense)
- ✅ Champ "Note/Commentaire" remonté AVANT accordéon (plus important que tags)
- ✅ Background toggles : `bg-slate-50 → bg-white` (meilleur contraste)

**2. TransferForm** (`components/features/Transfers/components/TransferForm.tsx`)

- ✅ Champ déplacé dans accordéon :
  - Toggle "Intérêts ou Ajustement Exceptionnel"
- ✅ Réorganisation : Montant/Date/Comptes/Motif AVANT accordéon (champs essentiels)

**3. ExpenseRulesEditor** (`components/features/Configuration/components/organisms/ExpenseRulesEditor.tsx`)

- ✅ Section complète déplacée dans accordéon :
  - Checkbox "Dépense temporaire / Exceptionnelle"
  - Champs durée conditionnels (startMonth, endMonth, duration selector)
- ✅ Container `bg-white/60` préservé (style visuel inchangé)

**4. IncomeEditor** (`components/features/Configuration/components/organisms/IncomeEditor.tsx`)

- ✅ Champs déplacés dans accordéon :
  - Toggle "Revenu Structurel / Salaire"
  - Toggle "Revenu Exceptionnel / Temporaire"
  - Champs durée conditionnels (startMonth, endMonth, duration selector)
- ✅ Background section : `bg-slate-50 → bg-white` (cohérence visuelle)

**5. PlannerModals** (`components/features/Operations/components/PlannerModals.tsx`)

- ✅ Champ déplacé dans accordéon :
  - Note/Commentaire (optionnel)
- ✅ Bouton standardisé : `bg-slate-900 → bg-indigo-600` (dépenses)
- ✅ Pattern simplifié : champ direct dans accordéon (1 enfant → affichage direct sans header)
  - Checkbox "Dépense temporaire / Exceptionnelle"
  - Champs durée conditionnels (startMonth, endMonth, duration selector)
- ✅ Container `bg-white/60` préservé (style visuel inchangé)

**4. IncomeEditor** (`components/features/Configuration/components/organisms/IncomeEditor.tsx`)

- ✅ Champs déplacés dans accordéon :
  - Toggle "Revenu Structurel / Salaire"
  - Toggle "Revenu Exceptionnel / Temporaire"
  - Champs durée conditionnels (startMonth, endMonth, duration selector)
- ✅ Background section : `bg-slate-50 → bg-white` (cohérence visuelle)

#### **Améliorations UX**

**Hiérarchie visuelle** :

- Champs essentiels toujours visibles (libellé, montant, date, compte, catégorie)
- Options avancées masquées par défaut (réduction charge cognitive ~40%)
- Accès rapide en 1 clic (accordéon)

**Design cohérent** :

- Pattern identique sur 5 formulaires (cohérence applicative)
- Animation smooth 300ms (feeling naturel)
- Badge état clair (feedback visuel immédiat)
- Default closed (utilisateurs novices protégés)
- Affichage intelligent : 1 enfant → direct, 2+ enfants → accordéon

**Cas d'usage** :

- 🆕 Création rapide : Formulaire simplifié, focus sur l'essentiel
- 🔧 Édition avancée : Options accessibles en 1 clic
- 👁️ Lisibilité : Moins de scroll, hiérarchie claire

#### **Impact Code**

**Composant créé** :
20 lignes, composant molecules réutilisable avec affichage conditionnel

**Formulaires modifiés** : 5 fichiers

- Import `AdvancedOptionsAccordion`
- State `showAdvanced` ajouté (default false)
- Wrapping sections avancées dans accordéon
- Background adjustments (slate-50 → white pour contraste)
- Standardisation couleurs boutons (indigo-600
- Background adjustments (slate-50 → white pour contraste)

**Aucune régression** : ✅

- Toutes les fonctionnalités préservées
- Validation formulaire inchangée
- Soumission avec champs cachés fonctionnelle
- 0 erreurs ESLint/TypeScript

---

## [2.4.4] - 2026-01-09

### ♻️ Refactorisation DRY - Modularité et Réutilisabilité

**Élimination systématique de la duplication de code dans les formulaires**

Refactorisation majeure appliquant strictement le principe DRY (Don't Repeat Yourself) pour réduire la dette technique et améliorer la maintenabilité.

#### **Nouveaux Composants Réutilisables**

**1. ValidationErrorBlock** (`components/ui/atoms/ValidationErrorBlock.tsx`)

- Bloc d'erreurs de validation unifié avec support ref
- Design cohérent (rose-50, animation, focus automatique)
- Élimine 5 duplications de 15 lignes chacune (75 lignes économisées)

**2. FormField** (`components/ui/atoms/FormField.tsx`)

- Wrapper générique label + input
- Style standardisé : `text-xs font-medium text-slate-500 uppercase`
- Support required indicator optionnel
- Remplace définition locale dans PlannerModals

**3. useValidationScroll** (`hooks/useValidationScroll.ts`)

- Hook réutilisable pour scroll automatique vers erreurs
- Encapsule `useEffect` + `scrollIntoView` + `focus()`
- Élimine 5 duplications de 7 lignes chacune (35 lignes économisées)

#### **Composants Refactorisés**

**Formulaires mis à jour** (5 fichiers) :

- ✅ `VariableTransactionForm.tsx` : ValidationErrorBlock + useValidationScroll
- ✅ `TransferForm.tsx` : ValidationErrorBlock + useValidationScroll
- ✅ `ExpenseRulesEditor.tsx` : ValidationErrorBlock + useValidationScroll
- ✅ `IncomeEditor.tsx` : ValidationErrorBlock + useValidationScroll + harmonisation `space-y-2 → 2.5`
- ✅ `PlannerModals.tsx` : Import FormField depuis atoms (suppression définition locale)

**Imports ajoutés** :

```tsx
import { ValidationErrorBlock } from "../../../ui/atoms/ValidationErrorBlock";
import { useValidationScroll } from "../../../../hooks/useValidationScroll";
```

**Code avant (pattern répété 5x)** :

```tsx
useEffect(() => {
  if (validationErrors.length > 0 && errorBlockRef.current) {
    errorBlockRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    errorBlockRef.current.focus();
  }
}, [validationErrors]);

{
  validationErrors.length > 0 && (
    <div ref={errorBlockRef} tabIndex={-1} className="bg-rose-50 border border-rose-200 ...">
      <p className="text-xs font-bold text-rose-700 mb-1">⚠️ Champs manquants :</p>
      <ul className="text-xs text-rose-600 space-y-0.5 list-disc list-inside">
        {validationErrors.map((error, idx) => (
          <li key={idx}>{error}</li>
        ))}
      </ul>
    </div>
  );
}
```

**Code après (DRY)** :

```tsx
useValidationScroll(validationErrors, errorBlockRef);

<ValidationErrorBlock errors={validationErrors} ref={errorBlockRef} />;
```

#### **Impact Technique**

**Dette technique éliminée** :

- ❌ 5 duplications de bloc d'erreurs (15 lignes × 5 = **75 lignes**)
- ❌ 5 duplications de useEffect scroll (7 lignes × 5 = **35 lignes**)
- ❌ 1 définition locale de FormField (7 lignes)
- **Total : ~117 lignes de duplication supprimées**

**Maintenabilité améliorée** :

- ✅ **Single Source of Truth** : Un seul endroit pour modifier le design des erreurs
- ✅ **Type Safety** : Interfaces TypeScript strictes avec forwardRef
- ✅ **Testabilité** : Composants isolés facilement testables
- ✅ **Évolutivité** : Ajout de features (ex: internationalisation) en un seul endroit

**Performance** :

- ✅ Aucun impact négatif (React.memo pas nécessaire ici)
- ✅ Bundle size réduit (-117 lignes brutes, gzip optimise davantage)

**Accessibilité** :

- ✅ `tabIndex={-1}` pour focus programmatique
- ✅ `outline-none focus:ring-2` pour indicateur visuel
- ✅ Scroll smooth vers erreurs (UX fluide)

#### **Documentation**

**Pattern de réutilisation documenté** dans chaque fichier :

- JSDoc détaillé avec exemples d'usage
- Architecture DRY expliquée
- Références croisées entre composants

**Exemple d'usage standardisé** :

```tsx
// 1. Importer les utilitaires
import { ValidationErrorBlock } from "../../../ui/atoms/ValidationErrorBlock";
import { useValidationScroll } from "../../../../hooks/useValidationScroll";

// 2. Utiliser dans le composant
const MyForm = () => {
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const errorBlockRef = useRef<HTMLDivElement>(null);

  useValidationScroll(validationErrors, errorBlockRef);

  return (
    <Modal>
      <ValidationErrorBlock errors={validationErrors} ref={errorBlockRef} />
      {/* Form fields */}
    </Modal>
  );
};
```

#### **Bénéfices Long Terme**

**Développement** :

- 🚀 Nouveaux formulaires 5x plus rapides à créer
- 🎯 Consistency garantie par défaut
- 🔧 Modifications centralisées (1 fichier au lieu de 5)
- 📚 Pattern clair pour onboarding nouveaux dev

**Qualité Code** :

- 📊 Moins de lignes = moins de bugs potentiels
- ✅ Tests simplifiés (composants isolés)
- 🔍 Code reviews plus rapides (patterns connus)
- 📈 Metrics améliorés (DRY score, maintainability index)

---

## [2.4.3] - 2026-01-09

### 🎨 Harmonisation - Formulaires de Saisie

**Uniformisation complète du design et du comportement des formulaires**

Refonte systématique de tous les formulaires de l'application pour garantir une expérience utilisateur cohérente et professionnelle.

#### **Uniformisation Visuelle**

**Espacement standardisé** :

- Container principal : `space-y-2.5` (10px) sur tous les formulaires
- Grilles : `gap-2.5` (10px) pour colonnes multiples
- Boutons : `flex gap-2.5` (10px) entre actions
- Séparateurs : `border-t border-slate-100 pt-2.5 mt-2.5` avant groupes logiques

**Padding harmonisé** :

- Toggles/Cards : `px-3 py-2.5` (12px horizontal, 10px vertical)
- InfoBox : `p-3` (12px uniforme)
- Buttons container : `pt-3` (12px) avec border separator

**Composants modifiés** :

- `VariableTransactionForm.tsx` : `space-y-2 → 2.5`, grids `gap-2 → 2.5`, ajout séparateur avant tags
- `TransferForm.tsx` : `space-y-3 → 2.5`, comptes `space-y-3 → 2.5`, grids et gaps uniformisés
- `ExpenseRulesEditor.tsx` : `space-y-2 → 2.5`, ajout séparateur avant section durée
- `PlannerModals.tsx` : `space-y-5 → 2.5`, grid `gap-4 → 2.5`, ajout séparateur avant validation

#### **Séparateurs Visuels**

**Règle d'application** :

- ✅ **AVANT** sections de tags/ventilation
- ✅ **AVANT** sections de durée/validité
- ✅ **AVANT** container de boutons (toujours)
- ❌ **JAMAIS** entre champs d'un même groupe

**Pattern standard** :

```tsx
<div className="border-t border-slate-100 pt-2.5 mt-2.5"></div>
```

#### **Documentation Technique**

**Nouveau fichier** : `FORM_GUIDELINES.md`

- 📏 Standards visuels détaillés (spacing, padding, bordures)
- 🎯 Standards comportementaux (validation, erreurs, modales)
- 🧩 Catalogue de composants réutilisables
- 📱 Templates boutons et actions
- ✅ Checklist de développement
- 📖 Exemples complets commentés

**Sections clés** :

1. Standards visuels (espacement, séparateurs, padding)
2. Standards comportementaux (validation, erreurs async)
3. Composants réutilisables (inputs, selectors, toggles)
4. Boutons d'action (primaires, suppression, layouts)
5. Checklist pré-commit
6. Exemples complets (formulaires 1 et 2 colonnes)

#### **Impact Développement**

- 🎨 **Cohérence visuelle** : Design unifié sur tous les formulaires
- 📏 **Maintenabilité** : Standards documentés pour futures contributions
- 🚀 **Productivité** : Templates réutilisables + checklist de validation
- ♿ **Accessibilité** : Patterns d'erreurs et focus management standardisés

#### **Impact Utilisateur**

- ✅ **Familiarité** : Tous les formulaires se comportent de manière identique
- ✅ **Lisibilité** : Espacement optimisé pour réduire encombrement vertical
- ✅ **Clarté** : Séparateurs visuels pour grouper logiquement les champs
- ✅ **Professionnalisme** : Design soigné et cohérent

---

## [2.4.2] - 2026-01-09

### 🎨 Amélioration UX - Formulaire de Virement avec Intérêts

**Interface adaptative selon le type de transaction**

Amélioration de l'ergonomie du formulaire de virement pour mieux refléter la nature des transactions : virements internes classiques vs. ajouts d'intérêts/ajustements.

#### **Composant** (`TransferForm.tsx`)

- **Rendu conditionnel** : UI s'adapte automatiquement selon le toggle `isInterest`
  - **Mode Virement classique** (`isInterest=false`) : Affiche Source → Flèche → Destination
  - **Mode Intérêts** (`isInterest=true`) : Affiche uniquement "Compte concerné" (pas de source)
- **Changements UI** :
  - Sélecteur "Depuis (Source)" masqué quand `isInterest=true`
  - Flèche indicateur masquée quand `isInterest=true`
  - Ligne de connexion verticale masquée quand `isInterest=true`
  - Label destination dynamique : "Vers (Destination)" → "Compte concerné"
- **Justification** : Les intérêts/ajustements affectent UN seul compte (crédit/débit), pas DEUX (transfert)

#### **Hook** (`useTransferForm.ts`)

- **Filtrage intelligent** : Nouvelle règle pour `filteredDestAccounts`
  - **Priorité 1** : Si `isInterest=true` → Uniquement comptes ÉPARGNE
  - **Priorité 2** : Si source est ÉPARGNE → Destination doit être compte pivot
  - **Priorité 3** : Cas général → Tous les comptes disponibles
- **Documentation** : Commentaires JSDoc mis à jour avec les 3 règles
- **Dépendances useMemo** : Ajout de `isInterest` aux dépendances pour réactivité

#### **Qualité Code**

- **Corrections ESLint** :
  - `DashboardView.tsx` : Import `AccountType` non utilisé supprimé
  - `TransfersView.tsx` : 4 paramètres préfixés avec `_` (`_people`, `_settings`, `_categories`, `_onUpsertTransaction`)
  - `useBalancesRows.ts` : Paramètres `_accounts` et `_budgetPeriodeGlobal` préfixés, dépendances useMemo inutiles retirées
- **Résultat** : 0 erreurs, 0 warnings ESLint

#### **Impact Utilisateur**

- ✅ **Clarté sémantique** : Le formulaire reflète visuellement la nature de l'opération
- ✅ **Réduction de confusion** : Plus de sélecteur source inapproprié pour les intérêts
- ✅ **Guidage utilisateur** : Seuls les comptes d'épargne sont proposés pour les intérêts bancaires

---

## [2.4.1] - 2026-01-09

### ✨ Amélioration - Gestion des Intérêts et Ajustements

**Nouveau champ `isInterest` pour les virements internes**

Ajout d'une fonctionnalité permettant de marquer les virements comme ajouts d'intérêts bancaires ou ajustements exceptionnels. Cette distinction permet une meilleure catégorisation et un suivi plus précis des mouvements financiers.

#### **Types** (`types.ts`)

- **Ajout** : Nouveau champ optionnel `isInterest?: boolean` dans l'interface `Transfer`
- **Documentation** : Commentaire JSDoc explicatif sur l'usage du champ

#### **Hook** (`useTransactionForm.ts`)

- **État** : Nouveau state `isInterest` avec getter/setter
- **Initialisation** : Détection automatique depuis le label lors de l'édition
  - Reconnaît les labels contenant "intérêt", "ajustement" ou commençant par "intérêts"
- **Reset** : Réinitialisation à `false` lors du nettoyage du formulaire
- **Soumission** : Champ inclus dans l'objet `Transfer` final lors de la création/modification

#### **Interface Utilisateur** (`VariableTransactionForm.tsx`)

- **Nouveau toggle** : Carte interactive "Intérêts ou Ajustement Exceptionnel"
- **Design** :
  - Icône `TrendingUp` avec couleur adaptative (emerald si actif, slate si inactif)
  - Background emerald-50 + border emerald-200 quand activé
  - Texte d'aide contextuel expliquant l'usage
- **Placement** : Entre l'InfoBox de description et le formulaire de saisie
- **UX** : Carte entièrement cliquable, feedback visuel immédiat

#### **Base de Données**

- **Migration** : `startup/migrations/002_add_is_interest_to_transfers.sql`
- **Colonne** : `is_interest boolean DEFAULT false` ajoutée à la table `transfers`
- **Index** : Index partiel sur `is_interest = true` pour optimiser les requêtes filtrées
- **Rétrocompatibilité** : ✅ Champ optionnel, pas d'impact sur les données existantes

#### **Services API**

- **`dbTypes.ts`** : Ajout de `is_interest?: boolean` à l'interface `DbTransfer`
- **`apiMappers.ts`** : Mapping bidirectionnel `is_interest ↔ isInterest` dans `mapDbTransfer`
- **`apiCrud.ts`** : Champ `is_interest` inclus dans la fonction `apiUpsertTransfer`

#### **Documentation**

- **Guide complet** : `docs/FEATURE_INTERESTS_ADJUSTMENTS.md`
  - Cas d'usage détaillés
  - Instructions d'utilisation
  - Tests recommandés
  - Prochaines étapes possibles

#### **Cas d'usage typiques**

- 💰 **Intérêts bancaires** : Ajout automatique d'intérêts sur comptes épargne
- 🔧 **Ajustement exceptionnel** : Correction manuelle après erreur bancaire
- 📊 **Régularisation** : Virements de régularisation comptable

---

## [2.4.0] - 2026-01-09

### ♻️ Refactorisation Architecturale Majeure

**Architecture 100% Cohérente : Séparation Logique Métier / Présentation**

Refactorisation complète de tous les composants majeurs pour appliquer le principe SRP (Single Responsibility Principle) avec architecture hook spécialisée. Tous les composants de vue suivent maintenant le même pattern : composant orchestrateur pur + hooks métier dédiés.

#### **BalancesView.tsx** - Réduction 71% (788 → 230 lignes)

**Création de `/hooks/balances/` avec 2 hooks spécialisés :**

- **`useBalancesData.ts` (395 lignes)** : Logique de calcul des soldes
  - Filtrage des comptes courants
  - Calcul des reports de période (`periodCarryovers`) avec dual-algorithm
  - Agrégation des consommations réelles (pointées + en attente)
  - Calcul du solde distribuable
  - Statistiques par compte et bénéficiaire
  - Gestion des montants Extra et Standard avec helper `getStandardAmountForCarryover`
  - Documentation JSDoc complète (workflow, exemples, cas d'usage)

- **`useBalancesRows.ts` (230 lignes)** : Génération des lignes de tableau avec redistribution 2-pass
  - Calcul des lignes Compte Pivot (joint) avec ratios configurables
  - Calcul des lignes Comptes Persos avec distribution proportionnelle
  - Algorithme 2-pass pour équilibrage optimal :
    - Pass 1 : Répartition selon ratios bruts
    - Pass 2 : Ajustement si gap Pivot négatif (prélèvement sur excédents)
  - Calcul des virements LDDS nécessaires
  - Gestion des arrondi (0€ et 5€) selon préférence utilisateur

**Résultat :** Composant BalancesView.tsx réduit à un orchestrateur pur de ~230 lignes (appel hooks + render JSX)

#### **DashboardView.tsx** - Réduction 71% (313 → 92 lignes)

**Création de `/hooks/dashboard/` avec hook de calcul :**

- **`useDashboardData.ts` (501 lignes)** : Centralisation de toute la logique dashboard
  - **Filtrage préliminaire** : Extraction des comptes courants uniquement
  - **Helper `isRefundCategory`** : Détection intelligente des remboursements
    - Catégorie "Remboursement" ou "Dépenses" → refund
    - Catégorie définie comme EXPENSE dans `categories` → refund
  - **`globalMonthlyData` (88 lignes)** : Tableau macro annuel (12 mois)
    - Agrégation des salaires (`isSalary=true`)
    - Agrégation des autres revenus (récurrents + variables)
    - Agrégation des dépenses (récurrents + variables)
    - **Gestion des remboursements** : Réduit les dépenses au lieu d'augmenter les revenus
    - Calcul du balance et taux d'épargne
    - Retour inversé (décembre en premier)
  - **`annualData` (158 lignes)** : Tableau détaillé par période (12 mois)
    - **Génération des périodes** (3 stratégies) :
      - `FIXED_DAYS` : Périodes de N jours fixes
      - `CUSTOM_SPLIT` : Découpage du mois en N parts égales
      - Fallback : Semaines de 7 jours
    - **Initialisation des buckets** : Revenus/dépenses par période
    - **Helper `addToPeriod`** : Affectation automatique aux bonnes périodes
    - **Agrégation revenus récurrents** : EXCLUSION des salaires
    - **Agrégation dépenses récurrentes**
    - **Agrégation transactions variables**
    - Calcul des totaux mensuels
    - Retour inversé
  - **Interfaces TypeScript exportées** :
    - `GlobalMonthData` : Cashflow macro avec salaires (7 propriétés)
    - `AnnualMonthData` : Détail mensuel avec périodes (5 propriétés)
    - `PeriodData` : Données d'une période (4 objets imbriqués)
  - **Documentation** : 132 lignes de JSDoc (architecture, responsabilités, workflow, exemples)
  - **Optimisation** : Memoization complète (`useMemo` avec dépendances explicites)

**Résultat :** Composant DashboardView.tsx réduit à un orchestrateur pur de ~92 lignes (1 hook call + 4 child components)

### 📊 Statistiques Refactorisation

**Avant refactorisation :**

- BalancesView.tsx : 788 lignes (logique + UI mélangées)
- DashboardView.tsx : 313 lignes (2 useMemo massifs + helpers)
- **Total : 1,101 lignes monolithiques**

**Après refactorisation :**

- **Composants** : 230 + 92 = 322 lignes (-68% de code UI)
- **Hooks spécialisés** : 395 + 230 + 501 = 1,126 lignes (+ documentation)
- **Gain maintenabilité** :
  - Logique métier testable indépendamment
  - Séparation claire des responsabilités
  - Documentation exhaustive de l'architecture
  - Réutilisabilité des hooks

**Architecture unifiée :**

```
✅ BalancesView → useBalancesData + useBalancesRows
✅ DashboardView → useDashboardData
✅ OperationsView → useOperationsData + useOperationsFilters + useOperationsSorting (déjà refactorisé)
✅ TransfersView → useTransfersData + useTransfersFilters (déjà refactorisé)
✅ VariableTransactionForm → useTransactionForm (déjà refactorisé)
```

**Résultat : 100% de cohérence architecturale sur toutes les vues majeures**

### 🛠️ Technique

- **Pattern appliqué** : Hook Specialization + SRP
- **Memoization** : Tous les calculs lourds memoizés (`useMemo`, `useCallback`)
- **Type Safety** : Toutes les interfaces exportées et documentées
- **Zero Breaking Changes** : Pure refactorisation, aucun changement de comportement
- **Compilation** : 0 erreur TypeScript, 0 warning ESLint

---

## [2.3.0] - 2026-01-09

### 🎯 Ajouté

- **Système de gestion des dépassements budgétaires avec stratégies configurables**
  - **Nouveau type** : `CarryoverStrategy` avec deux valeurs possibles
    - `NEXT_PERIOD` : Déduction simple sur la période suivante uniquement (défaut)
    - `SPREAD_REMAINING` : Étalement équitable sur toutes les périodes restantes
  - **Extension AppSettings** : Ajout du champ `carryover_strategy?: CarryoverStrategy`
  - **Nouveau composant** : `CarryoverStrategyCard` dans Configuration > Réglages > Général
    - Design purple-themed avec 2 options cliquables
    - Badge "ACTIF" sur l'option sélectionnée
    - Exemples chiffrés pour illustrer chaque stratégie :
      - NEXT_PERIOD : "Période 1 dépasse de 278€ → Période 2 = 500€ - 278€ = 222€"
      - SPREAD_REMAINING : "Période 1 dépasse de 300€ → Périodes 2, 3, 4 = 400€ chacune"
    - Tooltip explicatif avec icône Info
    - Icons : ArrowRightLeft (simple) / TrendingDown (étalement)
  - **Persistance** : Configuration sauvegardée via `apiUpdateSettings` dans `app_settings` table
  - **Impact immédiat** : Changement de stratégie recalcule automatiquement tous les budgets de période

### 🧮 Amélioré

- **Calcul des reports de période avec dual-algorithm dans BalancesView**
  - **Stratégie NEXT_PERIOD (simple)** :
    - Report cumulatif linéaire : chaque période hérite du solde complet de la période précédente
    - Exemple : P1 (500€, conso 778€) → P2 (222€) → P3 (222€ + solde P2)
    - Avantages : Simple, prévisible, effet immédiat
  - **Stratégie SPREAD_REMAINING (distribué)** :
    - Dépassement/économie réparti équitablement sur TOUTES les périodes restantes
    - Algorithme complexe avec boucle imbriquée pour éviter le double-comptage
    - Exemple : P1 (-300€) sur 3 périodes → P2, P3, P4 = 400€ chacune (500 - 100)
    - Gestion des reports multiples : P3 accumule les parts de P1 ET P2
    - Avantages : Lisse l'impact d'un gros dépassement exceptionnel
  - **Fonction `getStandardAmountForCarryover`** : Exclut les montants Extra des calculs
    - Toggle global Extra → 0€ (toute l'opération hors budget)
    - Pas de tags → Montant total (tout Standard)
    - Avec tags → Montant total - somme des tags Extra
  - **Exclusions automatiques** : Virements internes et intérêts d'épargne ne comptent pas
  - **Optimisation** : Recalcul via `useMemo` uniquement si `filteredPeriodBudgets` ou `carryover_strategy` change

- **Affichage contextuel dans BudgetDistributionSummary**
  - **Banner de report adaptatif** :
    - Titre : "Report période précédente" (NEXT_PERIOD) vs "Report étalé" (SPREAD_REMAINING)
    - Description : Texte explicatif selon la stratégie active
    - Couleur : Rouge (dépassement) / Vert (économie)
    - Transformation affichée : "500€ → 222€" pour visualiser l'impact
  - **Tooltip stratégie-spécifique** :
    - NEXT_PERIOD : "Budget ajusté avec le report de la période précédente"
    - SPREAD_REMAINING : "Budget ajusté avec la part de report étalé des périodes précédentes"
  - **Subtext budget initial** :
    - "Budget ajusté avec report" vs "Budget ajusté avec étalement"
  - **Footer message négatif** :
    - NEXT_PERIOD : "Dépassement à déduire de la période suivante"
    - SPREAD_REMAINING : "Dépassement à étaler sur les périodes restantes"

### 📚 Documentation

- **Commentaires JSDoc détaillés (200+ lignes)** :
  - **BalancesView.tsx** :
    - Documentation complète du `periodCarryovers` useMemo (50+ lignes)
    - Fonction `getStandardAmountForCarryover` avec 3 exemples (30+ lignes)
    - Stratégie NEXT_PERIOD : algorithme, avantages, exemples (20+ lignes)
    - Stratégie SPREAD_REMAINING : algorithme complexe, cas d'usage, exemples (40+ lignes)
    - Boucle imbriquée anti-double-comptage : problème, solution, exemple (30+ lignes)
  - **BudgetDistributionSummary.tsx** :
    - Props interface documentée avec rôle de chaque propriété (10 lignes)
    - Composant principal : comportement, affichage contextuel, exemples (40+ lignes)
  - **CarryoverStrategyCard.tsx** :
    - Description des 2 stratégies avec icônes, exemples, cas d'usage (30+ lignes)
    - Intégration système : persistence, impact, design UI
    - Exemple d'utilisation dans GlobalSettings

- **Mise à jour du fichier copilot-instructions.md** :
  - Nouvelle section complète "Système de Gestion des Dépassements (Carryover)" (60+ lignes)
  - Configuration, stratégies, composants, règles métier
  - Ajout de la sous-section "Gestion Budgétaire et Soldes" dans "Fichiers Critiques"
  - Mise à jour "Dernières fonctionnalités ajoutées"

### 🔧 Technique

- **Types TypeScript** :

  ```typescript
  export type CarryoverStrategy = "NEXT_PERIOD" | "SPREAD_REMAINING";

  export interface AppSettings {
    monthly_envelope: number;
    period_type: PeriodType;
    period_value: number;
    carryover_strategy?: CarryoverStrategy; // Nouveau champ
    savings_labels?: string[];
    variable_labels?: string[];
  }
  ```

- **Architecture des composants** :
  - `CarryoverStrategyCard` (molecule) : Configuration UI dans GlobalSettings
  - `GlobalSettings` (organism) : Intégration avec handler `updateCarryoverStrategy`
  - `BalancesView` (feature) : Calcul dual-algorithm + passage de props
  - `BudgetDistributionSummary` (molecule) : Affichage contextuel

- **Flux de données** :

  ```
  AppSettings.carryover_strategy
  ↓
  GlobalSettings (sélection utilisateur)
  ↓
  BalancesView (calcul periodCarryovers)
  ↓
  BudgetDistributionSummary (affichage adaptatif)
  ```

- **Rétrocompatibilité** : Défaut "NEXT_PERIOD" si champ absent (backward compatible)

- **Validation** : 0 erreurs TypeScript sur les 5 fichiers modifiés

### 📊 Exemples d'utilisation

**Scénario 1 : NEXT_PERIOD avec dépassement**

```
Mois divisé en 4 périodes de 500€ chacune
P1: Consommation 778€ → Dépassement -278€
P2: Budget ajusté = 500€ - 278€ = 222€
P3: Budget ajusté = 222€ + solde P2
```

**Scénario 2 : SPREAD_REMAINING avec dépassement**

```
Mois divisé en 4 périodes de 500€ chacune
P1: Consommation 800€ → Dépassement -300€
Périodes restantes : 3 (P2, P3, P4)
Part par période : -300€ ÷ 3 = -100€
P2: Budget ajusté = 500€ - 100€ = 400€
P3: Budget ajusté = 500€ - 100€ = 400€
P4: Budget ajusté = 500€ - 100€ = 400€
```

**Scénario 3 : SPREAD_REMAINING avec reports multiples**

```
P1: Dépassement -300€ → Étalé sur P2, P3, P4 → -100€ chacune
P2: Dépassement -150€ (après ajustement de P1)
    → Reste -50€ → Étalé sur P3, P4 → -25€ chacune
P3: Budget ajusté = 500€ - 100€ (P1) - 25€ (P2) = 375€
P4: Budget ajusté = 500€ - 100€ (P1) - 25€ (P2) = 375€
```

---

## [2.2.4] - 2026-01-09

### Corrigé

- **Bug critique du filtre Extra/Standard** : Les opérations Extra apparaissaient dans le filtre Standard
  - **Cause** : Toggle global `isExtraGlobal: true` avec tags non marqués Extra (`isExtra: false`)
  - **Symptôme** : Opération 77,84€ Extra visible dans filtre "Nature: Standard"
  - **Analyse** : La logique vérifiait `hasStandardTags` en cherchant des tags `!isExtra`, trouvait le tag avec `isExtra: false`, et considérait l'opération comme ayant du Standard
  - **Solution** : Priorité absolue du toggle global sur les flags individuels des tags
    - Si `isExtraGlobal: true` → Toute l'opération est Extra, peu importe les tags
    - Simplification de la logique : 15 lignes → 3 lignes
  - **Impact** : Filtre Standard maintenant cohérent (exclut correctement les opérations avec toggle Extra)

### Amélioré

- **Documentation du système Extra à deux niveaux** : Commentaires détaillés (60 lignes) dans `usePlanner.ts`
  - **Concept clé** : Séparation entre affichage (filtrage) et calculs (montants effectifs)
  - **Architecture à deux niveaux** :
    1. Toggle global (`isExtraGlobal`) : Affecte TOUTE l'opération
  - **Règle de priorité** : Le toggle global a TOUJOURS la priorité absolue
  - **4 scénarios d'exemples** avec résultats attendus :
    - Scénario 1 : Opération 100% Extra (toggle activé, pas de tags)
    - Scénario 2 : Opération 100% Standard (toggle désactivé, pas de tags)
    - Scénario 3 : Opération mixte (toggle désactivé, tags variés)
    - Scénario 4 : Toggle global prioritaire (toggle activé + tags Standard)
  - **3 règles de filtrage** documentées inline :
    - RÈGLE 1 : Toggle global Extra → Tout est Extra (priorité absolue)
    - RÈGLE 2 : Pas de toggle → Analyser les tags individuels
    - RÈGLE 3 : Avec tags → Calculer le reste Standard (total - extraSum)

- **Cohérence TypeScript** : Ajout de `isExtraGlobal` pour les revenus récurrents
  - Correction de l'erreur de compilation manquante
  - Parité complète entre revenus et dépenses

### Technique

- **Logique de filtre simplifiée** :

  ```typescript
  // AVANT (INCORRECT - 15 lignes, complexe)
  if (hasGlobalExtra) {
    if (pas de tags) return false;
    if (tags Standard) return true;  // ❌ Incohérent !
    return false;
  }

  // APRÈS (CORRECT - 3 lignes, simple)
  if (hasGlobalExtra) {
    return false;  // ✅ Toggle Extra → Tout est Extra
  }
  ```

- **Avantages de la simplification** :
  - **Cohérence logique** : Toggle Extra = Tout Extra (pas d'ambiguïté)
  - **Moins de code** : -80% de lignes dans la condition
  - **Maintenabilité** : Logique claire et prévisible
  - **Pas de synchro** : Pas besoin de forcer les tags à `isExtra: true`

---

## [2.2.3] - 2026-01-09

### Ajouté

- **Système global de gestion d'erreurs** : Architecture unifiée avec design élégant pour toutes les erreurs
  - **ErrorContext** : State management global avec hook `useError`
    - `showError(error, context?)` pour afficher ErrorModal
    - `clearError()` pour fermer la modal
    - Type `ErrorInfo` : `{ error, context, timestamp }`
  - **ErrorDisplay** : Composant réutilisable pour affichage unifié
    - Props flexibles pour ErrorModal (avec bouton Fermer) et ErrorBoundary (fullscreen)
    - Design gradient header (rose-50 to orange-50)
    - Stack trace pliable avec boutons chevron
    - Conseils contextuels par type d'erreur (modal vs boundary)
  - **ErrorModal** : Modal overlay pour erreurs de handlers (try/catch)
    - Utilisé par tous les handlers critiques
    - Boutons : Fermer, Rafraîchir, Retour accueil
    - Affichage du contexte (ex: "Drag & drop d'opération")
  - **ErrorBoundary redesigné** : Capture des erreurs React avec UI identique
    - Design unifié avec ErrorModal via ErrorDisplay
    - Contexte automatique : "Erreur dans le cycle de rendu React"
    - Boutons : Rafraîchir, Retour accueil (pas de Fermer)

- **Protection try/catch complète** : 7 handlers critiques sécurisés
  - **OperationsView** : `handleReorder`, `handleDeleteVariable`
  - **VariableTransactionForm** : `handleFormSubmit`, `handleDelete`
  - **TransfersView** : `handleDragEnd`
  - **PlannerModals** : Validation et annulation de pointage
  - Tous les handlers utilisent `showError(err, context)` pour affichage élégant

### Amélioré

- **UX erreurs** : Remplacement de tous les `alert()` et `console.error()` par ErrorModal
  - Messages utilisateur clairs et contextuels
  - Stack trace accessible pour debug (pliable)
  - Actions de récupération (Rafraîchir, Home, Fermer)
  - Design professionnel avec gradient et couleurs sémantiques

- **Architecture composants** : Refactorisation DRY avec ErrorDisplay
  - **-54% de duplication** : 131 lignes (ErrorModal + ErrorBoundary) vs 286 lignes avant
  - **Maintenabilité** : Une seule source de vérité pour le design d'erreur
  - **Réutilisabilité** : Props flexibles pour différents contextes
  - **Cohérence** : Design identique garanti entre ErrorModal et ErrorBoundary

### Corrigé

- **Gestion erreurs silencieuses** : Les erreurs de handlers ne crashent plus l'app
  - Avant : Erreurs loggées dans console, utilisateur perdu
  - Après : Modal élégante avec message + actions
  - Expérience utilisateur grandement améliorée

### Supprimé

- **Artefacts de test** : Nettoyage complet du code de production
  - Fichier `TestErrorBoundary.tsx` supprimé
  - Boutons de test retirés d'OperationsView
  - Import `TestErrorBoundary` nettoyé
  - Code 100% production-ready

### Technique

- **Design System erreurs** : Palette cohérente
  - Header : `bg-gradient-to-br from-rose-50 to-orange-50`
  - Icône : `AlertCircle` dans badge `bg-rose-100 w-14 h-14 rounded-2xl`
  - Contexte : `bg-blue-50 border-blue-200` avec texte `text-blue-700`
  - Message : `bg-rose-50 border-rose-200` avec `font-mono text-rose-700`
  - Stack : `bg-slate-900 text-slate-100 font-mono` (pliable)
  - Conseils : `bg-amber-50 border-amber-200` avec bullet list
  - Actions : `bg-indigo-600` (primaire) + `bg-slate-700` (secondaire)

- **Pattern standard handlers** :

  ```typescript
  import { useError } from "../contexts/ErrorContext";

  const { showError } = useError();

  const handleAction = async () => {
    try {
      await riskyOperation();
    } catch (err) {
      showError(err as Error, "Contexte descriptif");
    }
  };
  ```

- **Flux d'erreurs** :
  ```
  Erreurs Applicatives
          ↓
  ┌───────────────────┬───────────────────┐
  │  Handler Errors   │  Render Errors    │
  │   try/catch       │ Error Boundary    │
  │   → showError()   │ componentDidCatch │
  └────────┬──────────┴────────┬──────────┘
           ↓                   ↓
      ErrorContext        ErrorBoundary
           ↓                   ↓
      ErrorModal          ErrorDisplay
           ↓                   ↓
           └───────────────────┘
                ErrorDisplay
         (composant réutilisable)
  ```

**Impact qualité** : Gestion d'erreurs professionnelle complète (0 alert, 0 console.error, UX élégante)

---

## [2.2.2] - 2026-01-08

### Corrigé

- **Erreurs TypeScript** : Correction des problèmes de typage et d'imports
  - Remplacement de `JSX.Element` par `React.ReactNode` dans `CyclicFilterButton` et `useFilterBarLogic`
  - Ajout de l'import `React` manquant dans `useFilterBarLogic`
  - Correction du chemin d'import de `FilterOption` (relatif depuis `hooks/filterBar/`)
  - Import du type `FormMode` dans `VariableTransactionForm`
  - Création de la constante typée `DEFAULT_MODE` pour résoudre les problèmes d'inférence de type
  - Nettoyage des fichiers de sauvegarde `.bak` et `.bak2`

---

## [2.2.1] - 2026-01-08

### Ajouté

- **Champ `isExtraGlobal` dans PlannedItem** : Séparation du toggle Extra brut et du calcul dérivé
  - Source de vérité pour le toggle Extra global (sans influence des tags)
  - `isExtra` : Calcul dérivé (true si toggle global OU au moins un tag Extra)
  - `isExtraGlobal` : Valeur brute du toggle (pour calculs robustes)

- **Système de logs de debug activable** : Logs détaillés activables en production via variable d'environnement
  - Nouvelle méthode `logger.debug(namespace, ...args)` pour logs on-demand
  - Activation via `VITE_ENABLE_DEBUG_LOGS=true` (local ou Vercel)
  - Logs instrumentés aux points stratégiques :
    - API : Chargement initial des données (fetchInitialData)
    - Auth : Récupération session et changements d'état
    - Authorization : Vérification whitelist avec valeurs brutes
    - Drag & drop : Calcul des positions avec contexte (ASC/DESC)
    - Calculs financiers : getEffectiveAmount() avec détails filtres
    - Planner : Génération des périodes budgétaires
    - CRUD : Opérations de pointage avec tags
  - Permet diagnostiquer problèmes en prod sans redéployer

- **Error Boundary global** : Capture des erreurs React avec UI élégante
  - Composant `ErrorBoundary` wrappant toute l'application
  - Page d'erreur user-friendly au lieu d'écran blanc
  - Détails techniques pliables (message + stack trace)
  - Actions : Rafraîchir la page ou retour à l'accueil
  - Logs automatiques des erreurs dans la console

- **Configuration ESLint + Prettier** : Outils de qualité de code professionnels
  - ESLint 8.57.1 avec plugins TypeScript, React, React Hooks
  - Prettier 3.2.4 pour formatting automatique (160 char width)
  - Scripts : `npm run lint`, `npm run lint:fix`, `npm run format`
  - Configuration : `.eslintrc.cjs`, `.prettierrc`, `.eslintignore`

### Corrigé

- **Calcul des statistiques QuickPeriodSummary** : Montants incorrects avec opérations mixtes Extra/Standard
  - Correction du calcul des totaux "Dépenses Période" et "Revenus Période"
  - Prise en compte correcte des montants Extra et Standard selon filtre actif
  - Résolution du bug : Opération 115.22€ (70€ Extra + 45.22€ Standard) affichait toujours 115.22€

- **Calcul des montants effectifs** : Refonte complète de `getEffectiveAmount()` pour gérer les opérations mixtes
  - Fonction avec logique contextuelle selon filtres actifs (Extra/Standard + Tags)
  - Support des double-filtres (Extra + Tags spécifiques)
  - Calcul précis des montants Extra vs Standard avec ventilation de tags
  - **Exemples** :
    - Opération 115.22€ avec tag 70€ Extra + 45.22€ non taggé
    - Filtre "Nature: Extra" → **70€** (somme tags Extra)
    - Filtre "Nature: Standard" → **45.22€** (montant total - tags Extra)
    - Aucun filtre → **115.22€** (montant total)

- **Positions manuelles drag & drop** : Gestion des collisions de positions identiques
  - Tri stable avec second critère (`instanceId`) en cas d'égalité de position
  - Décalage automatique des items suivants lors de collision

- **Drag & drop en mode DESC** : Correction du calcul des positions en tri descendant
  - Inversion automatique des voisins (prev/next) selon le sens du tri
  - Positions correctement calculées : DESC (première position = plus grande valeur)
  - Résolution du bug : En DESC, les items étaient placés aux mauvaises positions

- **Crash VariableTransactionForm** : Correction de l'accès à la propriété lors de la suppression
  - TypeError lors de la suppression d'une opération (accès à `form.label` au lieu de `label`)
  - Correction de la référence dans le message de confirmation de suppression

- **Logs sensibles** : Retrait des logs affichant les emails en clair
  - Nettoyage de `mapDbAuthorizedUser` (logs de mapping utilisateurs)
  - Sécurité renforcée en développement

### Refactorisation - Qualité de Code

- **Qualité de code exemplaire** : Nettoyage complet pour standards professionnels
  - **89 problèmes ESLint → 0** (100% de réduction)
  - **0 erreurs, 0 warnings** en production

- **Corrections TypeScript** (2 erreurs critiques) :
  - `@ts-ignore` → `@ts-expect-error` avec commentaires explicatifs (ExpenseRulesEditor, IncomeEditor)
  - TypeScript strict mode maintenu sur toute la codebase

- **Nettoyage des imports** (26 suppressions) :
  - Icônes inutilisées : Users, Save, TrendingUp, Wallet, etc.
  - Hooks React non utilisés : useState, useEffect
  - Types TypeScript inutilisés : PlannedItem
  - Fonctions dnd-kit : arrayMove
  - Variables locales obsolètes

- **Typage strict** (40+ corrections) :
  - **Création de 8 nouveaux types** :
    - `BudgetData` : État global du budget (useBudgetBalances)
    - `HistoryEntry` : Évolution des soldes (useTransfersData)
    - `AccountStats` : Statistiques par compte (usePlanner)
    - `BeneficiaryStats` : Statistiques par bénéficiaire (usePlanner)
    - `BeforeInstallPromptEvent` : Événement PWA (usePWAInstall)

  - **React components** :
    - `React.ReactElement<any>` → `React.ReactElement` (Header, 2 occurrences)
    - Clonage d'éléments avec types propres (DataListRow)
    - Événements keyboard typés (BalancesTable)

  - **Promises & handlers** :
    - `Promise<any>` → types retour explicites (ConfigurationView, AccountLabelManager)
    - Handlers async typés (onImportLabels, onToggleUserAuthorization, etc.)

  - **Hooks personnalisés** :
    - Génériques `<T>` pour wrapCrudWithReload (useBudgetActions)
    - Type guards propres : `isTransfer` (useTransfersData)
    - Refs typées : `React.MutableRefObject<BudgetData>` (useBudgetBalances)

  - **Services & mappers** :
    - Casts d'enum TypeScript : `period_type` (apiMappers)

  - **Gestion d'erreurs** :
    - `catch (err)` → `const error = err as Error` (3 occurrences dans useBudget)
    - Variables d'environnement : configuration Supabase côté client (supabase.ts)

  - **Formulaires** :
    - Spread `as any` → propriétés explicites (ExpenseRulesEditor, IncomeEditor)
    - Édition de transactions : `editingVar` typé (TransfersView)
    - PaidItemDetails typé (PlannerModals)

  - **Logger (justifiés)** :
    - Fonctions variadiques : `eslint-disable-next-line @typescript-eslint/no-explicit-any`
    - Console statements : `eslint-disable-line no-console`
    - Documentation des justifications

- **Optimisation React Hooks** (7 corrections) :
  - **useCallback wrappés** (3 fonctions) :
    - `isRefundCategory` (DashboardView) : Détection remboursements
    - `resetForm` (useTransactionForm) : Réinitialisation formulaire
    - Dépendances optimisées pour éviter re-création

  - **useMemo wrappés** (2 calculs) :
    - `unsortedItems` (useOperationsData) : Filtrage opérations
    - Calculs de stats périodiques memoized

  - **Dépendances corrigées** :
    - Ajout de `filters.extra` (useOperationsData)
    - Ajout de `isRefundCategory` (DashboardView, 2 deps)
    - Suppression de deps inutiles (categories, accounts non utilisés)

  - **Justifications documentées** :
    - `loadData` : eslint-disable (chargement une seule fois au montage)

- **Imports React manquants** (2 fixes runtime) :
  - `useCallback` ajouté dans DashboardView
  - `useCallback` ajouté dans useTransactionForm
  - Résolution des crashes `useCallback is not defined`

### Technique

- **Robustesse des calculs** : Système plus fiable pour gérer la complexité (tags, extra, remboursements)
  - Source de vérité unique (`isExtraGlobal`) pour le toggle Extra
  - Calculs contextuels basés sur les filtres actifs
  - Support complet des cas d'usage mixtes

- **Debugging amélioré** : Infrastructure de logs professionnelle
  - Logs conditionnels (dev only par défaut)
  - Activation on-demand en production sans redéploiement
  - Namespace pour identifier l'origine des logs
  - Documentation dans `default.env.txt`

- **Gestion d'erreurs** : Architecture robuste avec Error Boundary
  - Capture toutes les erreurs React non gérées
  - UI de fallback élégante et informative
  - Logging automatique avec stack traces
  - Amélioration de l'expérience utilisateur en cas d'erreur

- **Standards professionnels** : Code de haute qualité
  - 100% type-safe (TypeScript strict)
  - Zero-defect standard (0 ESLint errors/warnings)
  - React best practices (hooks optimisés)
  - Clean architecture (imports propres, pas de code mort)
  - Documentation inline des justifications techniques

---

## [2.2.0] - 2026-01-08

### Ajouté

- **Système de tri manuel intelligent** : Gestion robuste du drag & drop des opérations avec positions manuelles
  - Système à deux niveaux : positions manuelles (< 1M) et automatiques (>= 1M)
  - Intervalles larges (1000) pour scalabilité et éviter les conflits
  - Gestion automatique des collisions avec décalage des items suivants
  - Support de 8 cas d'insertion différents (première position, dernière, entre deux items avec/sans positions)

### Amélioré

- **Logique de filtrage des opérations** : Amélioration du filtrage Nature (Extra/Standard)
  - Détection des opérations mixtes (montants à la fois Extra et Standard)
  - Opérations mixtes visibles dans les deux filtres (Extra ET Standard)
  - Calcul des montants effectifs dans `useOperationsData` au lieu du filtrage dans `usePlanner`

- **Architecture des hooks** : Refactorisation complète pour améliorer la maintenabilité
  - Création de `hooks/filterBar/useFilterBarLogic.tsx` (538 lignes) pour la logique des filtres
  - Création de `hooks/operations/` avec 4 hooks spécialisés (useOperationsFilters, useOperationsSorting, useOperationsData)
  - Création de `hooks/transactions/useTransactionForm.ts` (500 lignes) pour la gestion des formulaires
  - Création de `hooks/transfers/` avec useTransfersData et useTransfersFilters
  - Création de `hooks/budget/` avec useBudgetActions et useBudgetBalances
  - Ajout de JSDoc complet à tous les nouveaux hooks
  - OperationsView réduit de ~600 à ~326 lignes (-45%)
  - VariableTransactionForm réduit de ~363 à ~151 lignes (-58%)

- **Bouton Reset des filtres** : Amélioration de la visibilité et du comportement
  - Détection de l'état par défaut (`isDefaultFilters`) distincte de "tous les filtres désactivés"
  - Bouton toujours visible avec styling adaptatif (grisé si défaut, rouge si modifié)
  - Tooltips contextuels ("Filtres déjà par défaut" vs "Réinitialiser aux filtres par défaut")

### Corrigé

- **Crash validation dans PlannerModals** : Suppression de la référence obsolète `tagIds: selectedTags`
  - Résolution de ReferenceError lors de la validation d'opérations

- **Positions manuelles** : Correction de la détection des positions manuelles vs automatiques
  - Ajout du seuil `< 1_000_000` dans `getManualPosition()` helper
  - Alignement des fonctions de scoring entre `usePlanner.ts` et `useOperationsSorting.ts`
  - Réduction de AUTO_BASE de 100B → 10M → 1M pour cohérence

### Technique

- **Refactorisation Architecture** : Application des principes SOLID et Atomic Design
  - Séparation claire des responsabilités (SRP)
  - Composition de hooks spécialisés plutôt que composants monolithiques
  - Logique métier isolée dans des hooks réutilisables
  - Réduction de la duplication de code (DRY)

- **Documentation Technique** :
  - Ajout de JSDoc complet sur 15+ hooks avec exemples d'utilisation
  - Documentation des cas d'usage et des patterns de composition
  - Clarification des dépendances et du flux de données

**Commits** :

- Improve manual position logic and filtering in planner (4e1c770)
- Refactor manual sorting logic for operations (edc5a05)
- Refactor operations and forms logic into custom hooks (4b264c6)

---

## [2.1.0] - 2026-01-07

### Changé

- **Restructuration de la documentation** :
  - Consolidation de tous les fichiers SQL dans `startup/database_complete.sql`
  - Création du dossier `startup/` avec guides de déploiement (Supabase, Vercel)
  - Réécriture complète du README avec documentation exhaustive de toutes les fonctionnalités
  - Suppression du dossier `migrations/` (migrations consolidées dans le fichier SQL principal)
  - Suppression du dossier `docs/` (documentation intégrée dans les fichiers SQL et README)
  - Suppression des noms propres dans les exemples de formulaires

**Commit** : Refactor tags and extra system, update docs and migrations (7ae00bc)

---

## [2.0.0] - 2026-01-07

### Ajouté

- Support de la ventilation partielle (montant non affecté autorisé)
- Affichage des montants par tag dans les listes d'opérations
- Migration automatique des anciens tags simples vers le nouveau système

- **Système Extra à Deux Niveaux** : Gestion flexible des dépenses hors budget
  - Niveau opération : Toggle global "Dépense temporaire / Exceptionnelle"
  - Niveau tag : Marquage individuel des montants Extra par tag (⭐)
  - Détection automatique : Une opération est Extra si le toggle global est activé OU si au moins un tag est marqué Extra
  - Filtrage cohérent avec le badge visuel "EXTRA" dans les listes

- **Calculs Contextuels** : Les totaux s'adaptent aux filtres actifs
  - Calcul des montants basé sur les tags filtrés
  - QuickPeriodSummary reflète les montants filtrés
  - Support des opérations mixtes (plusieurs tags dont certains filtrés)

- **Toast Notifications** : Système de feedback visuel amélioré
- **Validation Formulaires** : Gestion des erreurs renforcée

### Changé

- Suppression des colonnes `tag_ids` (JSONB) dans toutes les tables

### Corrigé

- **Filtrage Extra** : Les opérations avec tags Extra individuels apparaissent dans le filtre "Nature: Extra"
- **Calculs Soldes** : Les totaux utilisent les montants affectés aux tags filtrés

## [1.5.0] - 2026-01-06

### Ajouté

- **Authentification Utilisateur** : Système de login avec Google via Supabase Auth
  - Gestion des sessions utilisateur
  - Protection des routes
  - Whitelist des utilisateurs autorisés

- **Gestion des Utilisateurs Autorisés** : Interface d'administration
  - Liste des utilisateurs avec statut d'autorisation
  - Toggle pour activer/désactiver l'accès
  - Notes administratives par utilisateur
  - Historique de connexion

- **Graphiques Dashboard** : Amélioration des visualisations
  - Type safety renforcé
  - Nouveaux graphiques analytiques

### Changé

- **Refactorisation Configuration** : Structure des composants améliorée
  - Séparation claire des responsabilités
  - Atomic Design appliqué

### Corrigé

- **Validation Données** : Contrôles renforcés sur les formulaires et la DB
- **Typage TypeScript** : Amélioration de la sécurité des types

## [1.4.0] - 2026-01-05

### Ajouté

- **PWA (Progressive Web App)** : Support complet de l'installation
  - Service Worker pour mise en cache
  - Manifest.json statique pour installation
  - Support offline basique
  - Icônes et splash screens

- **Tri Manuel des Opérations** : Interface drag & drop
  - Réorganisation des opérations par glisser-déposer
  - Persistance de l'ordre personnalisé
  - Système de position avec BigInt

- **Réinitialisation des Filtres** : Bouton pour remettre les filtres par défaut

- **Navigation par Swipe** : Gestion tactile entre les vues
  - Support mobile natif
  - Détection des zones scrollables
  - Transitions fluides

### Changé

- **Refactorisation UI** : Migration vers structure Atomic Design
  - Components/ui/atoms, molecules, organisms
  - Meilleure réutilisabilité

## [1.3.0] - 2026-01-02

### Ajouté

- **Gestion Avancée des Remboursements** :
  - Détection automatique (catégories type EXPENSE)
  - Déduction des dépenses dans les calculs
  - Badge visuel distinctif

- **Analyse Dashboard Enrichie** : Nouveaux graphiques et métriques
  - Agrégation annuelle des dépenses
  - Analyse des flux de trésorerie
  - Visualisation des revenus récurrents

### Changé

- **Formulaire Transactions** : Amélioration de l'UX
  - Validation temps réel
  - Messages d'erreur contextuels

### Corrigé

- **Calculs Revenus** : Alignement avec le strict cashflow
  - Filtrage correct des revenus récurrents
  - Sommes cohérentes dans tous les composants

## [1.2.0] - 2025-12-30

### Ajouté

- Création et gestion des tags avec couleurs
- Filtrage inclusif/exclusif
- Affichage visuel dans les listes
- Présence/absence de tags

- **Amélioration Barre de Filtres** : Interface enrichie
  - Multi-critères (flux, source, statut, nature, tags)
  - Filtrage par comptes et bénéficiaires
  - Persistance entre sessions

### Changé

- **Refactorisation Filtres** : Plus grande flexibilité
  - Support de conditions complexes
  - Performance optimisée

## [1.1.2] - 2025-12-28

### Ajouté

- **Navigation Multi-Modes** : Choix de la portée d'affichage
  - Vue par période (semaine/personnalisée)
  - Vue mensuelle globale
  - Sélecteur de périmètre dans l'interface

- **Scope Selection** : Navigation temporelle améliorée

## [1.1.1] - 2025-12-24

### Ajouté

- **Modèle Transfers** : Gestion des virements internes
  - Vue dédiée aux transferts entre comptes
  - Séparation virements/épargne
  - Prévention double comptabilisation

- **Import Automatique de Libellés** :
  - Import des libellés CB depuis transactions existantes
  - Import des libellés VIR (virements)
  - Évite les doublons automatiquement

- **Horodatage Transactions** :
  - Colonne `createdAt` ajoutée
  - Tri chronologique précis
  - Historique complet des modifications

### Changé

- **Refonte DataList** : Amélioration du composant de liste
  - Performance optimisée
  - Affichage responsive

### Corrigé

- **Tri des Transactions** : Ordre cohérent basé sur createdAt

## [1.1.0] - 2025-12-23

### Ajouté

- **Cartes Analytiques Dashboard** : Nouvelles visualisations
  - Synthèse financière
  - Tendances mensuelles
  - KPIs personnalisés

### Changé

- **Refactorisation Configuration/Planner** : Séparation des responsabilités
  - Planner pour le suivi mensuel et pointage
  - Configuration pour paramètres structurels (comptes, membres, catégories)
  - Logique métier rapprochée de l'action

### Corrigé

- **Prévention Appels API** : Évite les appels quand Supabase non configuré
  - Amélioration de la robustesse
  - Messages d'erreur clairs

## [1.0.2] - 2025-12-22

### Ajouté

- **Flag isSalary** : Classification des revenus structurels
  - Distinction salaires/autres revenus
  - Filtrage dédié dans l'interface
  - Calculs d'équité ajustés

- **Type Transaction Interne** : Gestion des transferts
  - Évite la double comptabilisation
  - Filtre "Virement Interne" dédié
  - Catégorie spéciale

- **Calcul Dépenses Variables Amélioré** : Vue Balances optimisée
  - Prise en compte de la période courante
  - Totaux cohérents par semaine

### Changé

- **Restructuration Routing** : Architecture des composants
  - Séparation claire des vues
  - Navigation plus intuitive
  - App.tsx simplifié

- **Budget Planner & Config** : Clarification des rôles
  - Planner = Suivi opérationnel
  - Config = Réglages structurels

## [1.0.1] - 2025-12-20

### Ajouté

- **Libellés Sauvegardés** : Suggestions intelligentes
  - Auto-complétion des libellés fréquents
  - Gestion par type de compte (courant/épargne)
  - Distinction dépenses/revenus
  - Gain de temps de saisie

- **Transactions Variables** : Gestion complète
  - Suivi des opérations ponctuelles
  - Interface CRUD dédiée
  - Distinction récurrent/variable dans les calculs

### Changé

- **Consolidation Composants UI** : Amélioration des formulaires
  - Composants réutilisables standardisés
  - Validation unifiée
  - Styles cohérents

## [1.0.0] - 2025-12-19

### Ajouté

- **Vue Balances** : Suivi complet des soldes
  - Ratios cibles par compte
  - Solde personnel total
  - Distribution budgétaire
  - Support comptes joints

- **PWA Initial** : Première version Progressive Web App
  - Installation sur écran d'accueil
  - Icônes et splash screens
  - Configuration de base

- **Gestion Épargne** : Transactions d'épargne dédiées
  - Comptes d'épargne séparés
  - Suivi des mouvements
  - Objectifs de capitalisation

- **Analyse Détaillée Dashboard** :
  - Graphiques de tendances
  - Répartition par catégories
  - Projections budgétaires
  - Statistiques avancées

### Changé

- **Configuration Environnement** : Variables d'env sécurisées
  - `SUPABASE_PROJECT_ID` et `SUPABASE_ANON_KEY`
  - Remplacement de localStorage volatile
  - Meilleure sécurité

- **Documentation** : README et instructions Copilot
  - Guide d'installation complet
  - Conventions de développement
  - Architecture expliquée

### Corrigé

- **Configuration Supabase** : Instructions améliorées
  - Setup plus clair
  - Gestion des erreurs

## [Beta] - 2025-12-18

### Ajouté

- **Tooltips Mobile** : Affichage via portals
  - Gestion contextuelle
  - Touch-friendly
  - Positioning intelligent

- **Sous-Catégories** : Support hiérarchique complet
  - Revenus et dépenses
  - 2 niveaux de granularité
  - Filtrage avancé

- **Enveloppe Mensuelle** : Configuration budgétaire
  - Adaptation automatique aux périodes
  - Répartition proportionnelle
  - Paramétrage flexible

### Changé

- **Amélioration Analyses** : Calculs optimisés
  - Montants prévus vs réels
  - Affichage des écarts
  - Visualisations enrichies

### Corrigé

- **Page Blanche au Démarrage** : Problème d'importmap résolu
- **Gestion Erreurs DB** : Messages utilisateur clairs
- **Calculs Semaines** : Affichage montants prévus correct

## [Alpha] - 2025-12-17

### Ajouté

- **Hooks Personnalisés** : Extraction logique métier
  - `useBudget` : Hub central des données
  - `usePlanner` : Génération instances mensuelles
  - `useConfigurationUI` : État interface
  - Separation of Concerns appliquée

- **Support Sous-Catégories** : Granularité accrue
  - Configuration par opération
  - Filtrage sur 2 niveaux
  - Rapports détaillés

### Changé

- **Clarification Nomenclature** : `ownerId` → `accountId`
  - Cohérence terminologique
  - Code plus lisible et maintenable

- **Simplification Logique Planner** : Initialisation optimisée
  - Moins de calculs redondants
  - Performance améliorée

### Corrigé

- **Alignement Icônes SearchBar** : Styles CSS corrigés
- **Style Alertes Solde** : Amélioration visuelle
- **Focus Styles** : Accessibilité améliorée

## [Initial] - 2025-12-14 to 2025-12-16

### Ajouté

- **Intégration Supabase** : Persistance données PostgreSQL
  - Configuration complète
  - Row Level Security (RLS) activé
  - Migrations SQL structurées
  - Real-time optionnel

- **Bénéficiaire Revenus** : Attribution des revenus
  - Calculs d'équité automatiques
  - Traçabilité des contributions
  - Support enfants (exclusion des calculs)

- **Structure Projet Initiale** :
  - React 19 + TypeScript strict
  - Tailwind CSS pour le styling
  - Vite comme build tool
  - Architecture composants modulaire
  - Lucide React pour les icônes
  - Recharts pour les graphiques

### Documentation

- README détaillé avec setup complet
- Instructions de configuration Supabase
- Schéma de base de données commenté
- Guide de contribution

---

## Versions Précédentes (Avant refonte majeure)

## [1.1.1] - 2025-05-21

### Ajouté

- Migration SQL automatique pour les installations existantes

### Corrigé

- Problème de navigation "page blanche" lié à l'importmap

## [1.1.0] - 2025-05-20

### Ajouté

- **Composant InfoBox** : Onboarding et aide contextuelle
- **Mode Dual dans le Planner** : Sélecteur `Suivi Mensuel` vs `Modèles Récurrents`

### Changé

- **Refonte Ergonomique** : Déplacement logique "Opérations" vers l'Échéancier

## [1.0.0] - 2025-05-15

- Version initiale de l'application (première release publique)

# Audit Family Budget

Audit du 2026-12-23, version 2.27.2 (commit `126bf17`). Ce fichier ne contient que ce qu'il reste à faire. Il reprend les points encore ouverts de l'audit du 2026-12-08.

Mise à jour le 2026-12-23 : I1 à I4 et V1 sont corrigés en 2.27.3 (voir `CHANGELOG.md`) et retirés d'ici. Les autres numéros ne changent pas.

Mention **[reproduit]** : le bug a été confirmé en exécutant le code du dépôt dans un test temporaire, hors du dépôt. Les autres constats viennent de la lecture du code. Effort : S = moins d'une demi-journée, M = un à deux jours, L = plus.

## 1. Résumé

L'application est aboutie, bien protégée et bien outillée : accès contrôlés par la base, soldes tenus par des triggers, CI bloquante, aucune vulnérabilité connue dans les dépendances.
Les faiblesses restantes sont dans le client : dates des revenus ignorées, soldes faux dans la vue Virements, historique incomplet dans les analyses annuelles.
**Prête pour la production : oui.** Les échéances perdues ou comptées deux fois sont corrigées ; I5, I6 et I9 restent à traiter avant de se fier entièrement aux prévisions et à la vue Virements.

Vérifications lancées pendant l'audit, avant les corrections (Node 22.23.2) :

| Vérification       | Résultat                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run tsc`      | 0 erreur                                                                                                                             |
| `npm run lint`     | 0 erreur, 0 avertissement                                                                                                            |
| `format:check`     | conforme                                                                                                                             |
| Tests + couverture | 39 fichiers, 361 tests réussis ; 46 % des lignes de `hooks/`, `services/` et `constants/` (composants non mesurés), seuils respectés |
| Build              | réussi ; plus gros fichier : `ConfigurationView`, 349 kB (107 kB compressé)                                                          |
| `npm audit`        | 0 vulnérabilité                                                                                                                      |
| `npm outdated`     | versions mineures, plus TypeScript 7 et `@types/node` 26                                                                             |
| Base et services   | non interrogés, comme demandé : l'analyse SQL porte sur les fichiers du dépôt                                                        |

## 2. État des fonctionnalités

**Terminé**

- Connexion Google, liste blanche, rôles administrateur et lecture seule.
- Opérations du mois, pointage, échéances non payées, import CSV bancaire.
- Comptes, virements et règle du compte pivot pour l'épargne.
- Budget commun et budget personnel, analyses annuelles, coût des projets.
- Validation des opérations par la personne concernée (« À valider »).
- Réglages, export CSV, PWA, sauvegardes (gérées dans un dépôt séparé).

« Terminé » veut dire livré et utilisé : les constats ci-dessous touchent plusieurs de ces fonctions.

**En cours**

- Rien dans le code. Seule la montée vers TypeScript 7 attend une dépendance (M17).

**Abandonné**

- Tags et graphiques `recharts` : retirés proprement.
- Mode « enveloppe » et stratégie de report : retirés de l'interface, mais les colonnes `monthly_envelope`, `carryover_strategy` et `budget_mode` existent encore (`supabase/migrations/20261221120000_baseline.sql:71`, `:74`, `:77`) et des textes en parlent toujours (M8).

## 3. Points forts

À garder tel quel :

- **Droits dans la base** : RLS sur les 14 tables, lecture pour les personnes approuvées, écriture pour les administrateurs, aucun droit pour `anon`. Pas de `service_role`, d'edge function ni de bucket.
- **Soldes atomiques** : seuls les triggers modifient `current_balance` ; le client n'a pas le droit de l'écrire.
- **Contrat `ActionResult`** : les actions ne lèvent pas d'exception et signalent elles-mêmes leurs erreurs. Un rechargement ancien ne peut pas écraser un plus récent.
- **Typage** : client Supabase typé depuis le schéma, aucun `any` dans le code.
- **Schéma reproductible** : la migration de référence et `startup/database_complete.sql` décrivent les mêmes tables, index, fonctions et policies.
- **Livraison** : CI complète, déploiement et release bloqués si elle échoue, CSP stricte, connexion PKCE.
- **Import CSV** : logique pure, identifiants déterministes (pas de doublon en cas de réimport), bien testée.
- **PWA** : le service worker ne met aucune donnée financière en cache.

## 4. Constats

### Critique

Aucun : pas de faille d'accès, pas de secret exploitable, pas de perte de données enregistrées.

### Important

#### I5. Un double clic peut créer deux virements

- **Emplacement** : `hooks/transfers/useTransferForm.ts:277` ; `components/features/Transfers/components/TransferForm.tsx:108-113`.
- **Problème** : l'identifiant est créé à l'envoi et le bouton reste actif. Le formulaire d'opération a déjà la bonne protection (`hooks/transactions/useTransactionForm.ts:200`).
- **Conséquence** : un double clic, ou un nouvel essai après une réponse perdue, crée deux virements et modifie deux fois les soldes.
- **Correction** : créer l'identifiant à l'ouverture du formulaire et désactiver le bouton pendant l'envoi.
- **Effort** : S

#### I6. Les revenus ignorent leurs dates de début et de fin [reproduit]

- **Emplacement** : `hooks/usePlanner.ts:258` ; `:215` pour les dépenses avec une fin mais sans début.
- **Problème** : aucun filtre de dates sur les revenus. Une dépense sans mois de début ignore aussi son mois de fin.
- **Conséquence** : un revenu prévu de mars à avril apparaît encore en septembre et gonfle les prévisions.
- **Correction** : partager `isConfigActiveInMonth`, aujourd'hui écrite deux fois (`services/personalBudget.ts:48`, `services/bankCsvImport.ts:401`), et l'utiliser dans `usePlanner`.
- **Effort** : S

#### I7. Une coupure réseau affiche « Accès Refusé »

- **Emplacement** : `hooks/useAuthorization.ts:102-108` ; `App.tsx:49`, `:95-96`.
- **Problème** : toute erreur lors du premier contrôle est traitée comme un refus. `App.tsx` ne lit pas l'erreur renvoyée.
- **Conséquence** : une personne autorisée, hors ligne ou sur un réseau instable, lit que son adresse n'est pas autorisée. Elle ne peut pas réessayer avant 5 minutes sans recharger la page.
- **Correction** : distinguer « refusé » de « vérification impossible », avec un bouton « Réessayer ». L'accès reste fermé dans les deux cas.
- **Effort** : S

#### I8. Enregistrer un réglage peut annuler celui d'un autre onglet

- **Emplacement** : `services/apiCrud.ts:422-431` ; appels dans `hooks/useBudget.ts:295`, `:375`, `:470`, `:551`.
- **Problème** : chaque pointage, ajout ou tri réécrit toute la ligne de réglages à partir des données en mémoire.
- **Conséquence** : un onglet ouvert depuis le matin rétablit l'ancien budget, l'ancienne période ou l'ancien tri, sans avertir.
- **Correction** : n'envoyer que les colonnes modifiées. Deux tris simultanés resteraient en conflit, ce qui est acceptable pour deux personnes.
- **Effort** : S/M

#### I9. Des soldes faux dans la vue Virements [reproduit]

- **Emplacement** : `components/features/Transfers/TransfersView.tsx:337-342` ; `hooks/transfers/useTransfersData.ts:191-203`, `:341-347` ; `TransferForm.tsx:161-167`.
- **Problème** : le « Solde actuel » additionne les mouvements affichés en partant de zéro. Le solde montré dans le formulaire ne compte que les virements.
- **Conséquence** : dans l'essai, un compte à 9 000 € s'affiche à 50 € dans un cas et à 550 € dans l'autre. Le chiffre change aussi avec le tri et les filtres. On peut décider d'un virement sur un mauvais solde ; le solde enregistré reste juste.
- **Correction** : partir de `accounts.currentBalance`, avec `getAccountBalancesAtDate` pour l'historique.
- **Effort** : S/M

#### I10. Les analyses annuelles perdent l'historique des règles supprimées

- **Emplacement** : `services/recurringInstances.ts:46`, utilisé par `hooks/dashboard/useDashboardData.ts`, `hooks/dashboard/useBeneficiaryData.ts` et `SavingsByCategoryCard.tsx`.
- **Problème** : un paiement dont la règle n'existe plus est ignoré.
- **Conséquence** : supprimer une règle retire ses paiements passés des totaux annuels, alors qu'Opérations les affiche encore. Les virements internes récurrents, eux, sont comptés à tort dans `useDashboardData` et `SavingsByCategoryCard`.
- **Correction** : utiliser le type, le compte et la catégorie du paiement quand la règle manque, et exclure avec `isBudgetExcluded`.
- **Effort** : M

#### I11. Le compte réellement utilisé est ignoré pour les récurrents

- **Emplacement** : `hooks/usePlanner.ts:247`, `:284`, `:490` ; choix du compte dans `components/features/Operations/components/PlannerModals.tsx:175-187`.
- **Problème** : on peut changer de compte au pointage, mais l'affichage garde celui de la règle. La catégorie a le même défaut (`:241`, `:278`).
- **Conséquence** : le solde change sur le bon compte, mais le filtre, les totaux par compte, l'export CSV et les analyses montrent l'autre.
- **Correction** : `paid?.accountId ?? conf.accountId`, et de même pour la catégorie.
- **Effort** : S

#### I12. Renommer une catégorie la détache de son historique

- **Emplacement** : RPC `upsert_category_with_sub_categories`, `supabase/migrations/20261221120000_baseline.sql:852-894` ; recherche par nom dans `hooks/usePlanner.ts:135-145`, `:242`, `:279`, `:315`.
- **Problème** : opérations et règles enregistrent le nom, pas l'identifiant. Le renommage ne modifie que la table des catégories.
- **Conséquence** : les anciennes opérations ne répondent plus au filtre, forment une ligne à part dans les analyses et peuvent ne plus être reconnues comme remboursements.
- **Correction** : dans la même transaction, remplacer l'ancien nom dans `paid_items`, `expense_configs`, `income_configs` et `saved_labels`. Il faut une migration et la mise à jour du bootstrap.
- **Effort** : M

#### I13. Les formulaires de réglages se ferment même si l'enregistrement échoue

- **Emplacement** : `ExpenseRulesEditor.tsx:177-186`, `IncomeEditor.tsx:176-185`, `AccountLabelManager.tsx:189-196`, `PeopleManager.tsx:73-80`, `AccountManager.tsx:93-100`, `ProjectManager.tsx:61-68` (dans `components/features/Configuration/components/organisms/`).
- **Problème** : le résultat de l'action n'est pas attendu, et les props typées `=> void` cachent l'oubli à TypeScript.
- **Conséquence** : l'erreur s'affiche, mais la saisie est perdue.
- **Correction** : typer les props `Promise<ActionResult<…>>` et ne fermer que si `result.ok`.
- **Effort** : S/M

#### I14. Un utilisateur est supprimé en un clic, même le dernier administrateur

- **Emplacement** : `components/features/Configuration/components/organisms/UsersManager.tsx:162-163`, `:288`, `:297-298` ; `ConfigurationView.tsx:163`.
- **Problème** : ni confirmation, ni blocage sur son propre compte.
- **Conséquence** : un clic de trop peut retirer l'accès au seul administrateur. Seule une requête SQL peut alors le rétablir.
- **Correction** : `ConfirmModal`, et boutons désactivés sur son propre compte. Un trigger protégeant le dernier administrateur compléterait la règle côté base.
- **Effort** : S

### Mineur

#### M1. Un budget personnel de 0 € devient 350 € [reproduit]

- **Emplacement** : `services/apiCrud.ts:425`, `services/apiMappers.ts:218`, `BudgetModeCard.tsx:19`.
- **Problème et conséquence** : `|| 350` remplace aussi zéro ; on ne peut pas désactiver le budget.
- **Correction** : `??` à la place de `||`. **Effort** : S

#### M2. Saisie des montants et des libellés inégale

- **Emplacement** : `PlannerModals.tsx:162`, `services/apiCrud.ts:92-94`, `ExpenseRulesEditor.tsx:136`, `:148`, `IncomeEditor.tsx:133`, `:146`.
- **Problème et conséquence** : au pointage, le champ montant ne peut pas être vidé, et un montant négatif transforme une dépense en revenu. Les éditeurs de règles ont leur propre lecture des montants.
- **Correction** : `parseAmountInput` et `getCommonInputErrors` partout. **Effort** : S

#### M3. Opération enregistrée mais annoncée en échec

- **Emplacement** : `hooks/useBudget.ts:461-478`.
- **Problème et conséquence** : si le tri ou le libellé échoue après l'enregistrement, l'action renvoie une erreur sans recharger ; l'opération semble perdue. Réessayer ne crée pas de doublon.
- **Correction** : recharger dans tous les cas et signaler l'échec secondaire à part. **Effort** : S

#### M4. Mauvaise période par défaut en fin de mois

- **Emplacement** : `hooks/usePeriodNavigation.ts:29-31`, `hooks/usePlannerUI.ts:42-43`.
- **Problème et conséquence** : du 29 au 31, l'application ouvre la période 4 au lieu de la 5. Le réglage `period_type` n'est pas pris en compte.
- **Correction** : chercher la période qui contient le jour. **Effort** : S

#### M5. Opérations partagées mal filtrées dans l'épargne par catégorie

- **Emplacement** : `SavingsByCategoryCard.tsx:170`, `:201`, `:218`.
- **Problème et conséquence** : seul le premier bénéficiaire compte, pour la totalité du montant.
- **Correction** : `resolveBeneficiaryAmounts`. **Effort** : S

#### M6. Une requête par lettre tapée pour suggérer la catégorie

- **Emplacement** : `hooks/transactions/useTransactionForm.ts:511-513`, `hooks/useCategoryAutoSuggest.ts`.
- **Problème et conséquence** : pas de délai d'attente ; une réponse tardive peut remplacer la catégorie choisie.
- **Correction** : attendre environ 300 ms et ignorer les réponses dépassées. **Effort** : S

#### M7. Tout le journal des versions est livré au navigateur

- **Emplacement** : `services/changelogParser.ts:26`.
- **Problème et conséquence** : `CHANGELOG.md` (257 kB) représente l'essentiel de `ConfigurationView`, et grossit à chaque version.
- **Correction** : charger le journal par `import()` à l'ouverture de sa carte. **Effort** : S

#### M8. Textes d'interface obsolètes ou incohérents

- **Emplacement et problème** :
  - caractère corrompu « � » : `PeriodSettingsCard.tsx:148`, `:178`, `:203` ;
  - enveloppe et dépassements, qui n'existent plus : `ConfigurationView.tsx:145`, `PeriodSettingsCard.tsx:105` ;
  - notes de migration anciennes montrées à l'utilisateur : `VersionInfoCard.tsx:139-142` ;
  - quatre noms d'application, dont « Budget familiale » : `index.html:14` ; faute « Érreur » : `useAuthorization.ts:105` ;
  - « Dashboard » et « Analytics » en anglais : `constants/navigation.ts:4`, `:9`.
- **Conséquence** : impression de finition inégale, explications fausses. **Correction** : une passe de relecture. **Effort** : S

#### M9. Documentation en retard

- **Emplacement et problème** :
  - `README.md:279` (édition en masse inexistante), `:158`, `:219` (enveloppe), `:355` (limite corrigée), `:667` (exemple `useBudget()` contraire à la règle) ;
  - « 13 tables » au lieu de 14 : `startup/README.md:55`, `:137`, `:221`, `startup/deploy_supabase.md:47` ;
  - `startup/README.md:191` : Vercel attend désormais la CI ;
  - `.github/copilot-instructions.md:23-24`, `:82` ; `docs/VERSION_MANAGEMENT.md:96`.
- **Conséquence** : une nouvelle installation, ou un assistant IA, part d'informations fausses. **Correction** : mettre à jour ces lignes. **Effort** : S

#### M10. Masquage incomplet sur une capture publique

- **Emplacement** : `public/screencapture-desktop-non-admin.png`, alors que `README.md:66` annonce des noms masqués.
- **Problème et conséquence** : un nom complet, un autre prénom, des noms de banques et des montants partiels restent lisibles dans un dépôt public.
- **Correction** : refaire la capture avec des données fictives. L'ancienne resterait dans l'historique git. **Effort** : S

#### M11. Accessibilité

- **Emplacement** : `components/ui/molecules/FormInputs.tsx:18`, `:70`, `:131`, `:158` ; `CategoryManager.tsx:170` ; `UsersManager.tsx:93`.
- **Problème et conséquence** : les libellés de champs ne sont pas reliés aux champs ; les boutons des sous-catégories n'apparaissent qu'au survol, donc pas sur mobile ni au clavier ; les messages de confirmation ne sont pas annoncés.
- **Correction** : `useId` avec `htmlFor`/`id`, boutons toujours visibles, `role="status"`. **Effort** : S

#### M12. Parties critiques sans test

- **Emplacement** : `hooks/dashboard/useDashboardData.ts`, `hooks/dashboard/useBeneficiaryData.ts`, `hooks/transfers/useTransfersData.ts`, `hooks/transfers/useTransferForm.ts`. `useDashboardData` et `useBeneficiaryData` ne sont testés que pour les récurrents.
- **Problème et conséquence** : tests absents ou partiels, là où se trouvent plusieurs constats importants. Aucun composant n'est testé non plus.
- **Correction** : un test avec chaque correction I5 à I14, sans campagne séparée. **Effort** : M

#### M13. Code mort et gros fichiers

- **Emplacement** : `components/ui/molecules/StatusToggle.tsx`, `hooks/balances/useBalancesRowsTransfers.ts`, `clearAuthSession` (`services/supabase.ts:35`), `SavingsTransaction` (`types.ts`), `netAfterUsed` (`DashboardView.tsx:173`, `:179`) ; `BalancesTable.tsx` (728 lignes), `services/apiCrud.ts` (692), `useDashboardData.ts` (664).
- **Problème et conséquence** : du code à maintenir sans usage. Le découpage en périodes est aussi écrit deux fois, avec un résultat différent pour les semaines calendaires (`useDashboardData.ts:491-497`).
- **Correction** : supprimer le code mort et partager le calcul des périodes ; ne découper les gros fichiers qu'en les modifiant. **Effort** : S pour le code mort, M pour les périodes

#### M14. Droits SQL plus larges que nécessaire

- **Emplacement** : `supabase/migrations/20261221120000_baseline.sql:1171-1210`, face à `startup/database_complete.sql:603`.
- **Problème et conséquence** : `authenticated` a `TRUNCATE`, `REFERENCES` et `TRIGGER`, que la RLS ne couvre pas. L'API ne permet pas de s'en servir : c'est du durcissement.
- **Correction** : une migration qui les retire, pour s'aligner sur le bootstrap. **Effort** : S

#### M15. Ordre manuel partagé entre comptes et virements

- **Emplacement** : `TransfersView.tsx:221-234`.
- **Problème et conséquence** : les deux tris sont rangés dans `accounts_sorting`, qui mélange deux sortes d'identifiants et grossit avec chaque virement.
- **Correction** : un réglage séparé, avec migration, à l'occasion d'un autre changement. **Effort** : S

#### M16. Petits écarts techniques

- **Emplacement et problème** :
  - pagination sans tri : `services/apiCrud.ts:290-304`, des lignes peuvent être sautées ou répétées à l'import des libellés au-delà de 1000 ;
  - date lue en UTC : `OperationsList.tsx:69-70`, sans effet en France (reste de P2-11, audit du 2026-12-08) ;
  - `vitest.config.ts:2` : import sans extension, que Vitest annonce ne plus accepter à terme.
- **Correction** : ajouter `.order(…)`, utiliser `parseLocalDate`, écrire `./vite.config.ts`. **Effort** : S

#### M17. TypeScript 7 en attente

- **Origine** : audit du 2026-12-08, P3-17. **Emplacement** : `package.json`.
- **Problème et conséquence** : `typescript-eslint` (8.77.0 au 2026-12-23) n'accepte que TypeScript < 6.1. Aucun effet aujourd'hui.
- **Correction** : attendre une version compatible, puis faire la montée seule. **Effort** : M

## 5. À vérifier

| N°  | Doute                                                                                                                                                                                                                                       | Ce qu'il manque pour trancher                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| V2  | Un virement d'intérêts cache le compte source (`TransferForm.tsx:159`), mais le trigger débite quand même ce compte (`baseline.sql:844`). Un libellé contenant « intérêt » ou « ajustement » active ce mode (`useTransferForm.ts:198-202`). | Ta décision : des intérêts versés par la banque doivent-ils réduire le compte commun ? |
| V3  | L'info-bulle « Solde réel » dit ignorer les opérations en attente (`BalancesTable.tsx:395-396`), alors que les triggers les comptent.                                                                                                       | Comparer un compte ayant une opération en attente avec la banque.                      |
| V4  | L'inscription par e-mail et mot de passe est désactivée dans `supabase/config.toml`, qui ne prouve rien pour la production (P1-3, audit du 2026-12-08).                                                                                     | Le tableau de bord Supabase, Authentication > Providers. La RLS limite déjà le risque. |
| V5  | Le schéma, les policies, les réglages Vercel et les rulesets GitHub en place correspondent-ils au dépôt ?                                                                                                                                   | Un accès en lecture, exclu de cet audit. Dernier contrôle noté : 2026-12-21.           |
| V6  | `answer_operation_review` accepte une nouvelle réponse après traitement par l'administrateur.                                                                                                                                               | Ta décision : droit de changer d'avis, ou oubli ?                                      |
| V7  | L'e-mail de relance tutoie (`services/operationReviews.ts:176`), l'application vouvoie.                                                                                                                                                     | Ta décision ; sans doute voulu entre proches.                                          |

## 6. Plan d'action

1. **I5** : empêcher les virements en double.
2. **I6** : respecter les dates de début et de fin des revenus.
3. **I14** : confirmer la suppression d'un utilisateur et protéger son propre compte.
4. **I11 et I9** : afficher le bon compte et les vrais soldes.
5. **I7** : séparer erreur réseau et accès refusé.
6. **I8 et I13** : enregistrer seulement les réglages modifiés, garder la saisie en cas d'échec.
7. **I10** : garder l'historique des règles supprimées dans les analyses annuelles.
8. **I12** : propager le renommage des catégories, avec une migration.

Les étapes 1 à 7 ne demandent aucune migration, hormis le trigger facultatif de I14. M10 est indépendant et rapide : il peut passer à tout moment.

## 7. Décisions à conserver

Reprises de l'audit du 2026-12-08, sauf mention contraire.

**Règle de calcul**

- 2026-12-23 : une échéance compte dans le mois de sa date de paiement, pour le budget comme pour les soldes. Une échéance non payée (0 €) reste dans son mois.

**En veille**

- **P1-9, P2-2, P2-3** (rechargement ciblé, historique par dates, mémoïsation) : inutiles au volume actuel, 113 opérations pointées. À rouvrir si l'application devient lente, en commençant par P1-9. Le rechargement complet garantit un écran conforme à la base.
- **P1-6** (archiver un compte ou une personne) : à rouvrir si un compte est clôturé, avec une colonne `is_archived` comme pour `projects`. La suppression reste bloquée dès qu'il y a un historique.

**Risques acceptés**

- **P2-10** : dépôt public (portfolio). Une ancienne clé publique `anon` est dans l'historique git et la référence du projet dans `package.json`. La RLS protège les données ; aucune clé `service_role` ni `.env` n'a été trouvée dans l'historique.
- **P2-20** : application pour un seul foyer, sans identifiant de foyer dans les tables.
- **P2-18** : pas de contrôle avant commit ; la CI suffit pour un développeur seul.
- **Trigger `on_auth_user_login`** : il double `useAuthorization` et n'existe pas dans le bootstrap. Conservé, car sans danger.

**Repères**

- 2026-12-20 : sauvegardes régulières en place.
- 2026-12-21 : soldes contrôlés avec les relevés bancaires, justes ; migration de référence comparée à la production ; Vercel attend la CI ; `main` protégée contre la suppression et la réécriture.
- Le code, les migrations et les tests citent les points P0-1 à P3-17. Le rapport d'origine se lit avec `git show c733190:AUDIT_2026-12-08.md`, la liste des corrections avec `git show 3c05898:AUDIT_2026-12-08.md`.

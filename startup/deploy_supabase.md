# Déploiement Supabase

Guide complet pour configurer et déployer la base de données PostgreSQL avec Supabase.

## Prérequis

- Un compte Supabase (gratuit) : [supabase.com](https://supabase.com)
- Un compte Google Cloud pour l'authentification : [console.cloud.google.com](https://console.cloud.google.com)
- 15 minutes de configuration

## Étape 1 : Créer un nouveau projet

1. **Connexion**
   - Rendez-vous sur [supabase.com/dashboard](https://supabase.com/dashboard)
   - Connectez-vous avec GitHub ou Email

2. **Nouveau projet**
   - Cliquez sur "New Project"
   - Remplissez les informations :
     ```
     Name: family-budget
     Database Password: [générez un mot de passe fort]
     Region: [choisissez le plus proche de vous]
     ```
   - Cliquez sur "Create new project"
   - ⏳ Attendre 2-3 minutes (initialisation de la base)

## Étape 2 : Exécuter le script SQL

1. **Ouvrir SQL Editor**
   - Dans le menu latéral, cliquez sur "SQL Editor"
   - Cliquez sur "New query"

2. **Copier le schéma complet**
   - Ouvrez le fichier `startup/database_complete.sql`
   - Copiez **TOUT** le contenu (Ctrl+A, Ctrl+C)

3. **Exécuter**
   - Collez le contenu dans l'éditeur SQL
   - Cliquez sur "Run" (ou Ctrl+Enter)
   - ✅ Vérifiez qu'aucune erreur n'apparaît

   > ℹ️ Depuis la version 2.18.0, le script reproduit le schéma de production (types, colonnes, contraintes, fonctions). Il est rejouable : le réexécuter sur une base existante ne supprime aucune donnée.

4. **Vérification**
   - Allez dans "Table Editor"
   - Vous devriez voir 14 tables :
     - `accounts`
     - `app_settings`
     - `authorized_users`
     - `categories`
     - `expense_configs`
     - `income_configs`
     - `operation_reviews`
     - `paid_items`
     - `paid_item_beneficiaries`
     - `people`
     - `projects`
     - `saved_labels`
     - `sub_categories`
     - `transfers`

Le script est rejouable : le réexécuter recrée les fonctions et les politiques sans erreur.

## Étape 3 : Configurer l'authentification Google

1. **Créer l'identifiant OAuth Google**
   - Sur [Google Cloud Console](https://console.cloud.google.com), créez (ou choisissez) un projet
   - "APIs & Services" > "OAuth consent screen" : configurez l'écran de consentement
   - "APIs & Services" > "Credentials" > "Create credentials" > "OAuth client ID" > type "Web application"
   - Dans "Authorized redirect URIs", ajoutez l'URL de callback **Supabase** :
     ```
     https://<project-id>.supabase.co/auth/v1/callback
     ```
   - Notez le Client ID et le Client Secret

2. **Activer Google dans Supabase**
   - Allez dans "Authentication" > "Providers" > "Google"
   - Activez le toggle, collez le Client ID et le Client Secret, enregistrez

3. **Désactiver le provider Email**
   - Toujours dans "Authentication" > "Providers", désactivez **Email**
   - L'application ne propose que Google. Laisser l'inscription par email ouverte permettrait de créer un compte avec l'adresse d'un utilisateur autorisé.
   - Une fois tous les membres connectés au moins une fois, vous pouvez aussi désactiver "Allow new users to sign up". Les comptes existants continuent de se connecter, mais aucun nouveau compte Google ne peut entrer : réactivez l'option le temps d'ajouter quelqu'un.

4. **Configurer les URLs de l'application**
   - Allez dans "Authentication" > "URL Configuration"
   - **Site URL** : l'URL de production, par exemple `https://votre-app.vercel.app`
   - **Redirect URLs** : ajoutez l'URL de production et l'URL locale
     ```
     https://votre-app.vercel.app
     http://localhost:3000
     ```
   - L'application redirige vers sa propre origine après connexion (`window.location.origin`). Il n'y a **pas** de route `/auth/callback`.

## Étape 4 : Récupérer les identifiants du projet

1. **Project ID**
   - Allez dans "Settings" > "General"
   - Notez le "Reference ID" (ex: `abcdefghijklmnop`)

2. **Anon Key**
   - Allez dans "Settings" > "API"
   - Copiez la clé "anon" / "public"
   - Cette clé est publique par nature : elle est incluse dans le code JavaScript livré au navigateur. La protection des données repose sur les politiques RLS (Étape 7).
   - ⚠️ Ne copiez **jamais** la clé `service_role` dans l'application ni dans Vercel.

## Étape 5 : Créer le premier administrateur (obligatoire)

Les politiques RLS réservent la lecture aux utilisateurs approuvés et l'écriture aux administrateurs. L'interface ne permet pas de nommer un administrateur : le premier doit être créé en SQL, avec l'adresse Gmail utilisée pour se connecter.

```sql
INSERT INTO authorized_users (email, is_allowed, is_admin)
VALUES ('votre.email@gmail.com', true, true)
ON CONFLICT (email) DO UPDATE SET is_allowed = true, is_admin = true;
```

Pour nommer un autre administrateur plus tard :

```sql
UPDATE authorized_users SET is_admin = true WHERE email = 'autre.email@gmail.com';
```

## Étape 6 : Insérer les données initiales

1. **Créer l'enregistrement de paramètres**

   ```sql
   INSERT INTO app_settings (id, personal_budget_amount, period_type, period_value)
   VALUES ('global', 350, 'FIXED_DAYS', 7)
   ON CONFLICT (id) DO NOTHING;
   ```

2. **Créer des catégories par défaut** (optionnel)

   Les sous-catégories sont stockées dans la table `sub_categories`, liée à `categories`.

   ```sql
   INSERT INTO categories (id, name, type) VALUES
     ('cat_habitation', 'Habitation', 'EXPENSE'),
     ('cat_transport', 'Transport', 'EXPENSE'),
     ('cat_alimentation', 'Alimentation', 'EXPENSE'),
     ('cat_loisirs', 'Loisirs', 'EXPENSE'),
     ('cat_salaire', 'Salaire', 'INCOME'),
     ('cat_aides', 'Aides', 'INCOME')
   ON CONFLICT (id) DO NOTHING;

   INSERT INTO sub_categories (category_id, name) VALUES
     ('cat_habitation', 'Loyer'), ('cat_habitation', 'Électricité'), ('cat_habitation', 'Eau'), ('cat_habitation', 'Internet'),
     ('cat_transport', 'Essence'), ('cat_transport', 'Assurance'), ('cat_transport', 'Entretien'),
     ('cat_alimentation', 'Courses'), ('cat_alimentation', 'Restaurant'),
     ('cat_loisirs', 'Sport'), ('cat_loisirs', 'Cinéma'), ('cat_loisirs', 'Vacances'),
     ('cat_salaire', 'Salaire net'), ('cat_salaire', 'Prime'), ('cat_salaire', 'Bonus'),
     ('cat_aides', 'CAF'), ('cat_aides', 'Allocations')
   ON CONFLICT (category_id, name) DO NOTHING;
   ```

Vous pouvez aussi créer membres, comptes et catégories depuis l'application une fois connecté en administrateur.

## Étape 7 : Row Level Security (RLS)

Les politiques RLS sont créées par le script SQL. Elles s'appuient sur la table `authorized_users` :

| Table                                                               | Lecture                                                    | Écriture                                                                                     |
| ------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 12 tables métier (`people`, `accounts`, `paid_items`, `transfers`…) | Utilisateurs approuvés (`is_allowed`)                      | Administrateurs approuvés (`is_allowed` + `is_admin`)                                        |
| `authorized_users`                                                  | Sa propre ligne ; toutes les lignes pour un administrateur | Création de sa propre demande d'accès (non approuvée) ; le reste réservé aux administrateurs |

- Les fonctions `is_allowed_user()` et `is_admin_user()` comparent l'email du jeton de connexion à `authorized_users`.
- La dernière connexion est enregistrée par la fonction `touch_authorized_user_login()`, qui ne peut modifier que la ligne de l'utilisateur connecté.
- Le rôle `anon` (visiteur non connecté) n'a aucun droit.

**Vérification** :

- Allez dans "Table Editor", sélectionnez une table, puis ouvrez l'onglet des politiques (icône bouclier 🛡️)
- Vous devriez voir les politiques "Lecture utilisateurs autorises", "Ajout admins", "Modification admins" et "Suppression admins"
- Requête de contrôle dans le SQL Editor :
  ```sql
  SELECT tablename, policyname, cmd FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, cmd;
  ```

**Toute nouvelle table** doit activer RLS et recevoir les mêmes politiques (lecture `is_allowed_user()`, écriture `is_admin_user()`).

## Étape 8 : Gestion des utilisateurs

1. **Demandes d'accès**
   - À la première connexion Google, l'utilisateur est ajouté à `authorized_users` avec `is_allowed = false` et voit l'écran "Accès refusé"
   - Il ne peut lire aucune donnée tant qu'il n'est pas approuvé

2. **Approbation via l'interface**
   - Un administrateur va dans "Réglages" > "Utilisateurs"
   - Il peut autoriser, révoquer, annoter ou supprimer les utilisateurs
   - Un utilisateur approuvé non administrateur consulte les données sans pouvoir les modifier

## Dépannage

### ❌ Erreur "type public.transaction_type does not exist"

**Cause** : Script `database_complete.sql` antérieur à la version 2.18.0  
**Solution** : Réexécutez la version actuelle du script (elle crée les types manquants)

### ❌ Erreur "relation does not exist"

**Cause** : Le script SQL n'a pas été exécuté complètement  
**Solution** : Réexécutez le script `database_complete.sql`

### ❌ "Accès refusé" après connexion

**Cause** : La ligne `authorized_users` de l'utilisateur a `is_allowed = false`  
**Solution** : Un administrateur l'approuve dans "Réglages" > "Utilisateurs", ou en SQL (Étape 5)

### ❌ Données vides ou erreur "new row violates row-level security policy"

**Cause** : L'utilisateur connecté n'est pas approuvé (lecture) ou pas administrateur (écriture)  
**Solution** : Vérifiez sa ligne :

```sql
SELECT email, is_allowed, is_admin FROM authorized_users WHERE email = 'votre.email@gmail.com';
```

### ❌ Tables vides après déploiement

**Cause** : Données initiales non insérées  
**Solution** : Exécutez les INSERT de l'Étape 6

### 🔍 Logs et monitoring

- Allez dans "Logs" > "API" pour les requêtes refusées
- "Advisors" > "Security Advisor" signale les tables sans RLS et les fonctions mal configurées

## Maintenance

### Backup automatique

- Les sauvegardes et leur durée de rétention dépendent de votre plan Supabase
- Allez dans "Database" > "Backups" pour les consulter et restaurer
- Sauvegarde manuelle avec la CLI Supabase : `supabase db dump -f backup.sql`

### Mises à jour du schéma

- Créez une migration horodatée dans `supabase/migrations/` (par exemple avec `supabase migration new nom_de_la_migration`)
- Reportez le changement dans `startup/database_complete.sql` pour les nouvelles installations
- Testez sur un projet de développement avant la production
- Utilisez `IF NOT EXISTS` / `DROP POLICY IF EXISTS` pour rendre les scripts rejouables
- Avec la CLI : `npm run supabase:check` vérifie le projet lié, `npm run supabase:migrations` liste les migrations distantes, `npm run supabase:push:dry` affiche celles qui seraient appliquées et `npm run supabase:push` les applique à la production (`supabase db push --remote` ; sans `--remote`, la CLI 3.x cible la base locale)

## Ressources

- [Documentation Supabase](https://supabase.com/docs)
- [Row Level Security Guide](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [PostgreSQL Best Practices](https://wiki.postgresql.org/wiki/Don%27t_Do_This)

---

**Prochaine étape** : [Déploiement Vercel →](./deploy_vercel.md)

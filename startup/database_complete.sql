-- =====================================================
-- SCHÉMA COMPLET - FAMILY BUDGET
-- Base de données PostgreSQL pour Supabase
-- Version: 2.0.0
-- Date: 2026-01-07
-- =====================================================

-- =====================================
-- 0. EXTENSIONS
-- =====================================

CREATE EXTENSION IF NOT EXISTS pg_trgm; -- Recherche full-text

-- =====================================
-- 1. TABLES PRINCIPALES
-- =====================================

-- Table: people
-- Membres du foyer
CREATE TABLE IF NOT EXISTS people (
  id text PRIMARY KEY,
  name text NOT NULL,
  is_child boolean DEFAULT false NOT NULL
);

-- Table: accounts
-- Comptes bancaires (courants, épargne)
CREATE TABLE IF NOT EXISTS accounts (
  id text PRIMARY KEY,
  name text NOT NULL,
  owner_id text NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  current_balance numeric DEFAULT 0 NOT NULL,
  bank_name text,
  is_joint boolean DEFAULT false NOT NULL,
  type text NOT NULL CHECK (type IN ('COURANT', 'EPARGNE', 'VIREMENT'))
);

-- Table: categories
-- Catégories de dépenses/revenus (structure relationnelle via sub_categories)
CREATE TABLE IF NOT EXISTS categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('EXPENSE', 'INCOME'))
);

-- Table: sub_categories
-- Sous-catégories liées aux catégories principales
CREATE TABLE IF NOT EXISTS sub_categories (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  category_id text NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  
  CONSTRAINT unique_sub_category UNIQUE(category_id, name)
);

-- Table: authorized_users
-- Whitelist des utilisateurs autorisés
CREATE TABLE IF NOT EXISTS authorized_users (
  email text PRIMARY KEY,
  name text,
  added_at timestamptz DEFAULT now(),
  added_by text,
  notes text,
  avatar_url text,
  last_login_at timestamptz,
  is_allowed boolean DEFAULT false NOT NULL,
  is_admin boolean DEFAULT false NOT NULL
);

-- Table: app_settings
-- Paramètres globaux de l'application
CREATE TABLE IF NOT EXISTS app_settings (
  id text PRIMARY KEY,
  personal_budget_amount numeric DEFAULT 350 NOT NULL CHECK (personal_budget_amount >= 0),
  family_variable_budget numeric DEFAULT 0 NOT NULL CHECK (family_variable_budget >= 0),
  period_value integer DEFAULT 4 NOT NULL CHECK (period_value > 0),
  period_type text DEFAULT 'FIXED_DAYS' NOT NULL CHECK (period_type IN ('FIXED_DAYS', 'CALENDAR_WEEKS', 'CUSTOM_SPLIT')),
  operations_sorting text[] NOT NULL DEFAULT '{}',
  accounts_sorting text[] NOT NULL DEFAULT '{}'
);

-- Table: saved_labels
-- Libellés suggérés pour la saisie rapide avec association catégorie
CREATE TABLE IF NOT EXISTS saved_labels (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL UNIQUE,
  type text NOT NULL,
  is_expense boolean DEFAULT true NOT NULL,
  category_id text REFERENCES categories(id) ON DELETE SET NULL,
  sub_category_id text REFERENCES sub_categories(id) ON DELETE SET NULL,
  account_id text REFERENCES accounts(id) ON DELETE SET NULL,
  beneficiary_id text REFERENCES people(id) ON DELETE SET NULL
);

-- Table: expense_configs
-- Modèles de dépenses récurrentes
CREATE TABLE IF NOT EXISTS expense_configs (
  id text PRIMARY KEY,
  label text NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  category text NOT NULL,
  sub_category text,
  beneficiary_id text NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  day_of_month integer NOT NULL CHECK (day_of_month >= 1 AND day_of_month <= 31),
  start_month text, -- Format: YYYY-MM
  end_month text,   -- Format: YYYY-MM
  is_extra boolean DEFAULT false NOT NULL
);

-- Table: income_configs
-- Modèles de revenus récurrents
CREATE TABLE IF NOT EXISTS income_configs (
  id text PRIMARY KEY,
  label text NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  day_of_month integer NOT NULL CHECK (day_of_month >= 1 AND day_of_month <= 31),
  category text NOT NULL,
  beneficiary_id text NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  sub_category text,
  is_extra boolean DEFAULT false NOT NULL,
  is_salary boolean DEFAULT false NOT NULL,
  start_month text, -- Format: YYYY-MM
  end_month text    -- Format: YYYY-MM
);

-- Table: projects
-- Regroupements libres d'opérations (ex: "Vacances été 2026") pour calculer un coût réel
-- transverse aux catégories. Une opération pointée appartient à au plus un projet.
CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  is_archived boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Table: paid_items
-- Opérations pointées (récurrentes + variables)
-- Note: le bénéficiaire n'est PAS stocké ici — il est dans paid_item_beneficiaries.
CREATE TABLE IF NOT EXISTS paid_items (
  id text DEFAULT gen_random_uuid()::text, -- ID technique (compatibilité)
  instance_id text PRIMARY KEY,
  amount numeric NOT NULL,
  payment_date date NOT NULL,
  account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  label text NOT NULL,
  category text NOT NULL,
  sub_category text,
  is_variable boolean DEFAULT false NOT NULL,
  is_extra boolean DEFAULT false NOT NULL,
  is_refund boolean DEFAULT false NOT NULL,
  is_salary boolean DEFAULT false NOT NULL,
  is_waiting boolean DEFAULT false NOT NULL,
  comments text,
  position bigint DEFAULT 0,
  type text NOT NULL CHECK (type IN ('EXPENSE', 'INCOME'))
);

-- Colonne ajoutée après la création initiale de la table (installations existantes) :
-- ré-exécutable sans risque, y compris juste après le CREATE TABLE ci-dessus.
ALTER TABLE paid_items ADD COLUMN IF NOT EXISTS project_id text REFERENCES projects(id) ON DELETE SET NULL;

-- Table: paid_item_beneficiaries
-- Ventilation des montants par bénéficiaire
CREATE TABLE IF NOT EXISTS paid_item_beneficiaries (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  paid_item_instance_id text NOT NULL REFERENCES paid_items(instance_id) ON DELETE CASCADE,
  beneficiary_id text NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  created_at timestamptz DEFAULT now(),

  CONSTRAINT unique_paid_item_beneficiary UNIQUE(paid_item_instance_id, beneficiary_id)
);

-- Table: transfers
-- Virements internes entre comptes
CREATE TABLE IF NOT EXISTS transfers (
  id text PRIMARY KEY,
  date date NOT NULL,
  label text NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  source_account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  destination_account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  position bigint DEFAULT 0,
  
  CONSTRAINT no_self_transfer CHECK (source_account_id != destination_account_id)
);

-- =====================================
-- 2. INDEX DE PERFORMANCE
-- =====================================

-- Index sur les clés étrangères (PostgreSQL ne les crée pas automatiquement)
CREATE INDEX IF NOT EXISTS idx_accounts_owner ON accounts(owner_id);
CREATE INDEX IF NOT EXISTS idx_expense_configs_beneficiary ON expense_configs(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_expense_configs_account ON expense_configs(account_id);
CREATE INDEX IF NOT EXISTS idx_income_configs_account ON income_configs(account_id);
CREATE INDEX IF NOT EXISTS idx_income_configs_beneficiary ON income_configs(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_paid_items_account ON paid_items(account_id);
CREATE INDEX IF NOT EXISTS idx_paid_items_project ON paid_items(project_id);
CREATE INDEX IF NOT EXISTS idx_transfers_source ON transfers(source_account_id);
CREATE INDEX IF NOT EXISTS idx_transfers_dest ON transfers(destination_account_id);
CREATE INDEX IF NOT EXISTS idx_paid_item_beneficiaries_instance ON paid_item_beneficiaries(paid_item_instance_id);
CREATE INDEX IF NOT EXISTS idx_paid_item_beneficiaries_beneficiary ON paid_item_beneficiaries(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_sub_categories_category ON sub_categories(category_id);
CREATE INDEX IF NOT EXISTS idx_saved_labels_category ON saved_labels(category_id);
CREATE INDEX IF NOT EXISTS idx_saved_labels_sub_category ON saved_labels(sub_category_id);

-- Index sur les colonnes de tri (drag & drop)
CREATE INDEX IF NOT EXISTS idx_paid_items_position ON paid_items(position);
CREATE INDEX IF NOT EXISTS idx_transfers_position ON transfers(position);

-- Index composite optimisé pour le planner mensuel
CREATE INDEX IF NOT EXISTS idx_paid_items_planner 
  ON paid_items(payment_date, account_id, is_waiting)
  INCLUDE (position, amount, type, label, category);

-- Index pour tri chronologique
CREATE INDEX IF NOT EXISTS idx_transfers_date ON transfers(date DESC);
CREATE INDEX IF NOT EXISTS idx_paid_items_date ON paid_items(payment_date DESC);

-- Index pour filtres spécifiques
CREATE INDEX IF NOT EXISTS idx_authorized_users_allowed ON authorized_users(is_allowed) WHERE is_allowed = false;

-- Index de recherche full-text (ILIKE)
CREATE INDEX IF NOT EXISTS idx_expense_configs_label_trgm ON expense_configs USING gin(label gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_income_configs_label_trgm ON income_configs USING gin(label gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_paid_items_label_trgm ON paid_items USING gin(label gin_trgm_ops);

-- =====================================
-- 3. ROW LEVEL SECURITY (RLS)
-- =====================================

-- Activation RLS sur toutes les tables
ALTER TABLE people ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE sub_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE authorized_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE income_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE paid_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE paid_item_beneficiaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- Politiques (identiques à la migration 20261208173704_secure_rls_whitelist.sql) :
--   - lecture des tables métier : utilisateurs approuvés (authorized_users.is_allowed) ;
--   - écriture des tables métier : administrateurs approuvés (is_allowed + is_admin) ;
--   - authorized_users : chacun lit sa ligne et crée sa demande d'accès ;
--     les admins lisent tout, approuvent, modifient et suppriment ;
--   - aucun accès pour le rôle anon.
-- Après exécution, créez le premier administrateur (voir NOTES D'IMPLÉMENTATION).

-- 3.a Fonctions d'autorisation
-- SECURITY DEFINER : elles lisent authorized_users sans dépendre de ses policies
-- (évite toute récursion). search_path vide : noms entièrement qualifiés.
CREATE OR REPLACE FUNCTION public.is_allowed_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
	SELECT EXISTS (
		SELECT 1
		FROM public.authorized_users u
		WHERE lower(u.email) = lower(auth.jwt() ->> 'email')
			AND u.is_allowed
	);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
	SELECT EXISTS (
		SELECT 1
		FROM public.authorized_users u
		WHERE lower(u.email) = lower(auth.jwt() ->> 'email')
			AND u.is_allowed
			AND u.is_admin
	);
$$;

-- Mise à jour des informations de connexion de l'utilisateur courant uniquement
CREATE OR REPLACE FUNCTION public.touch_authorized_user_login(p_name text, p_avatar_url text)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
	UPDATE public.authorized_users
	SET last_login_at = now(),
		name = COALESCE(p_name, name),
		avatar_url = COALESCE(p_avatar_url, avatar_url)
	WHERE lower(email) = lower(auth.jwt() ->> 'email')
		AND is_allowed;
$$;

-- 3.b Suppression de toutes les policies existantes des 13 tables
-- (quel que soit leur nom : une policy permissive oubliée annulerait les nouvelles)
DO $$
DECLARE
	pol record;
BEGIN
	FOR pol IN
		SELECT schemaname, tablename, policyname
		FROM pg_policies
		WHERE schemaname = 'public'
			AND tablename IN (
				'people', 'accounts', 'categories', 'sub_categories', 'authorized_users',
				'app_settings', 'saved_labels', 'expense_configs', 'income_configs',
				'paid_items', 'paid_item_beneficiaries', 'transfers', 'projects'
			)
	LOOP
		EXECUTE format('DROP POLICY %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
	END LOOP;
END;
$$;

-- 3.c Tables métier : lecture = utilisateur approuvé, écriture = admin approuvé
DO $$
DECLARE
	t text;
BEGIN
	FOREACH t IN ARRAY ARRAY[
		'people', 'accounts', 'categories', 'sub_categories', 'app_settings',
		'saved_labels', 'expense_configs', 'income_configs', 'paid_items',
		'paid_item_beneficiaries', 'transfers', 'projects'
	]
	LOOP
		EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

		EXECUTE format(
			'CREATE POLICY "Lecture utilisateurs autorises" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.is_allowed_user()))',
			t
		);
		EXECUTE format(
			'CREATE POLICY "Ajout admins" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin_user()))',
			t
		);
		EXECUTE format(
			'CREATE POLICY "Modification admins" ON public.%I FOR UPDATE TO authenticated USING ((SELECT public.is_admin_user())) WITH CHECK ((SELECT public.is_admin_user()))',
			t
		);
		EXECUTE format(
			'CREATE POLICY "Suppression admins" ON public.%I FOR DELETE TO authenticated USING ((SELECT public.is_admin_user()))',
			t
		);
	END LOOP;
END;
$$;

-- 3.d authorized_users
ALTER TABLE public.authorized_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Lecture de sa ligne ou admin" ON public.authorized_users
	FOR SELECT TO authenticated
	USING (
		lower(email) = lower(auth.jwt() ->> 'email')
		OR (SELECT public.is_admin_user())
	);

-- Demande d'accès : uniquement pour son propre email, non approuvée, non admin
CREATE POLICY "Demande d'acces pour soi" ON public.authorized_users
	FOR INSERT TO authenticated
	WITH CHECK (
		lower(email) = lower(auth.jwt() ->> 'email')
		AND is_allowed = false
		AND is_admin = false
	);

CREATE POLICY "Ajout par un admin" ON public.authorized_users
	FOR INSERT TO authenticated
	WITH CHECK ((SELECT public.is_admin_user()));

CREATE POLICY "Modification par un admin" ON public.authorized_users
	FOR UPDATE TO authenticated
	USING ((SELECT public.is_admin_user()))
	WITH CHECK ((SELECT public.is_admin_user()));

CREATE POLICY "Suppression par un admin" ON public.authorized_users
	FOR DELETE TO authenticated
	USING ((SELECT public.is_admin_user()));


-- =====================================
-- 3.1 FONCTIONS RPC TRANSACTIONNELLES
-- =====================================

-- Fonction RPC: upsert paid_item + remplacement atomique des bénéficiaires
-- Note: p_beneficiary_id supprimé (migration 006) — tout passe par p_beneficiary_amounts
CREATE OR REPLACE FUNCTION public.upsert_paid_item_atomic(
  p_instance_id         text,
  p_amount              numeric,
  p_payment_date        date,
  p_account_id          text,
  p_label               text,
  p_category            text,
  p_sub_category        text,
  p_type                public.transaction_type,
  p_is_variable         boolean,
  p_is_waiting          boolean,
  p_is_extra            boolean,
  p_is_refund           boolean,
  p_is_salary           boolean,
  p_comments            text,
  p_beneficiary_amounts jsonb DEFAULT NULL,
  p_project_id          text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_sum_beneficiaries numeric := 0;
BEGIN
  IF p_instance_id IS NULL OR length(trim(p_instance_id)) = 0 THEN
    RAISE EXCEPTION 'instance_id requis';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'amount invalide: %', p_amount;
  END IF;

  -- p_beneficiary_amounts obligatoire (min 1 entrée)
  IF p_beneficiary_amounts IS NULL
     OR jsonb_typeof(p_beneficiary_amounts) <> 'array'
     OR jsonb_array_length(p_beneficiary_amounts) = 0 THEN
    RAISE EXCEPTION 'p_beneficiary_amounts requis et doit contenir au moins 1 bénéficiaire';
  END IF;

  INSERT INTO public.paid_items (
    instance_id,
    amount,
    payment_date,
    account_id,
    label,
    category,
    sub_category,
    type,
    is_variable,
    is_waiting,
    is_extra,
    is_refund,
    is_salary,
    comments,
    project_id
  ) VALUES (
    p_instance_id,
    p_amount,
    p_payment_date,
    p_account_id,
    p_label,
    p_category,
    p_sub_category,
    p_type,
    COALESCE(p_is_variable, false),
    COALESCE(p_is_waiting, false),
    COALESCE(p_is_extra, false),
    COALESCE(p_is_refund, false),
    COALESCE(p_is_salary, false),
    p_comments,
    p_project_id
  )
  ON CONFLICT (instance_id) DO UPDATE SET
    amount       = EXCLUDED.amount,
    payment_date = EXCLUDED.payment_date,
    account_id   = EXCLUDED.account_id,
    label        = EXCLUDED.label,
    category     = EXCLUDED.category,
    sub_category = EXCLUDED.sub_category,
    type         = EXCLUDED.type,
    is_variable  = EXCLUDED.is_variable,
    is_waiting   = EXCLUDED.is_waiting,
    is_extra     = EXCLUDED.is_extra,
    is_refund    = EXCLUDED.is_refund,
    is_salary    = EXCLUDED.is_salary,
    comments     = EXCLUDED.comments,
    project_id   = EXCLUDED.project_id;

  -- Bénéficiaires (déjà validés ci-dessus : non NULL, array, min 1 entrée)
  SELECT COALESCE(sum((entry->>'amount')::numeric), 0)
    INTO v_sum_beneficiaries
  FROM jsonb_array_elements(p_beneficiary_amounts) AS entry;

  IF v_sum_beneficiaries > p_amount THEN
    RAISE EXCEPTION 'Somme des bénéficiaires (%) > montant (%)', v_sum_beneficiaries, p_amount;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_beneficiary_amounts) AS entry
    WHERE COALESCE((entry->>'amount')::numeric, 0) <= 0
  ) THEN
    RAISE EXCEPTION 'Chaque montant bénéficiaire doit être > 0';
  END IF;

  DELETE FROM public.paid_item_beneficiaries
  WHERE paid_item_instance_id = p_instance_id;

  INSERT INTO public.paid_item_beneficiaries (paid_item_instance_id, beneficiary_id, amount)
  SELECT
    p_instance_id,
    entry->>'beneficiaryId',
    (entry->>'amount')::numeric
  FROM jsonb_array_elements(p_beneficiary_amounts) AS entry;
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_paid_item_atomic(
  text, numeric, date, text, text, text, text,
  public.transaction_type, boolean, boolean, boolean, boolean, boolean, text, jsonb, text
) TO authenticated;

-- Droits : aucun accès anonyme (après la création de toutes les fonctions)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

-- =====================================
-- 4. COMMENTAIRES DE DOCUMENTATION
-- =====================================

COMMENT ON TABLE people IS 'Membres du foyer (famille)';
COMMENT ON TABLE accounts IS 'Comptes bancaires (courants, épargne)';
COMMENT ON TABLE categories IS 'Catégories hiérarchiques pour les dépenses/revenus (structure relationnelle via sub_categories)';
COMMENT ON TABLE sub_categories IS 'Sous-catégories liées aux catégories principales avec contrainte d''unicité par catégorie';
COMMENT ON TABLE authorized_users IS 'Whitelist des utilisateurs autorisés à accéder à l''application';
COMMENT ON TABLE app_settings IS 'Paramètres globaux de l''application (budget personnel, périodes de découpage)';
COMMENT ON TABLE saved_labels IS 'Libellés pré-enregistrés avec association catégorie/sous-catégorie pour auto-suggestion';

COMMENT ON COLUMN saved_labels.category_id IS 'Catégorie suggérée pour auto-complétion (optionnel)';
COMMENT ON COLUMN saved_labels.sub_category_id IS 'Sous-catégorie suggérée pour auto-complétion (optionnel)';
COMMENT ON COLUMN saved_labels.account_id IS 'Compte suggéré pour auto-complétion (optionnel)';
COMMENT ON COLUMN saved_labels.beneficiary_id IS 'Bénéficiaire suggéré pour auto-complétion (optionnel)';
COMMENT ON TABLE expense_configs IS 'Modèles de dépenses récurrentes (loyer, abonnements, etc.)';
COMMENT ON TABLE income_configs IS 'Modèles de revenus récurrents (salaires, etc.)';
COMMENT ON TABLE paid_items IS 'Opérations réelles pointées (récurrentes + variables)';
COMMENT ON TABLE paid_item_beneficiaries IS 'Ventilation des montants par bénéficiaire pour calculs budgétaires';
COMMENT ON TABLE transfers IS 'Virements internes entre comptes (ne comptent pas dans le budget)';
COMMENT ON TABLE projects IS 'Regroupements libres d''opérations pointées pour suivre le coût réel d''un événement ou projet (ex: vacances)';
COMMENT ON COLUMN paid_items.project_id IS 'Projet auquel rattacher l''opération (optionnel, indépendant de la catégorie)';

COMMENT ON COLUMN people.is_child IS 'Les enfants sont exclus des calculs d''équité';
COMMENT ON COLUMN income_configs.is_salary IS 'Identifie les revenus structurels (salaires) pour les calculs';
-- =====================================
-- 5. ANALYSE DES TABLES
-- =====================================

-- Mise à jour des statistiques pour l'optimiseur de requêtes PostgreSQL
ANALYZE people;
ANALYZE accounts;
ANALYZE categories;
ANALYZE sub_categories;
ANALYZE authorized_users;
ANALYZE app_settings;
ANALYZE saved_labels;
ANALYZE expense_configs;
ANALYZE income_configs;
ANALYZE paid_items;
ANALYZE paid_item_beneficiaries;
ANALYZE transfers;
ANALYZE projects;

-- =====================================
-- NOTES D'IMPLÉMENTATION
-- =====================================

/*
DÉPLOIEMENT :

1. Sur Supabase Dashboard :
   - Aller dans SQL Editor
   - Créer une nouvelle query
   - Copier-coller ce fichier complet
   - Exécuter

2. Vérification :
   - Toutes les tables doivent apparaître dans Table Editor
   - RLS doit être activé (icône bouclier vert)
   - Les index doivent être listés dans les métadonnées

3. Configuration Auth :
   - Activer Google Auth dans Authentication > Providers
   - Désactiver le provider Email (l'application n'utilise que Google)
   - Configurer Site URL et Redirect URLs (origine de l'application, sans chemin)

3 bis. Premier administrateur (obligatoire, sinon personne ne peut écrire) :
   INSERT INTO authorized_users (email, is_allowed, is_admin)
   VALUES ('votre.email@gmail.com', true, true)
   ON CONFLICT (email) DO UPDATE SET is_allowed = true, is_admin = true;

4. Données initiales (optionnel) :
   - Insérer un enregistrement dans app_settings (id='global')
   - Créer quelques catégories par défaut

MIGRATIONS FUTURES :

Ce schéma inclut déjà toutes les migrations jusqu'à v2.6.5 :
- 001_add_critical_indexes.sql : Index de performance
- 002_add_types_and_validations.sql : Contraintes et validations
- 004_refactor_categories_to_relational.sql : Structure relationnelle sous-catégories
- 005_finalize_relational_structure.sql : Suppression colonnes obsolètes + saved_labels

Les ajouts récents (tri manuel + RPC transactionnelle) sont désormais intégrés directement
dans ce schéma complet pour faciliter les déploiements manuels sans rejouer les migrations.

Pour les futures modifications, créer une migration horodatée dans
supabase/migrations/, la reporter dans ce fichier et la documenter dans CHANGELOG.md.
Toute nouvelle table doit activer RLS et recevoir les mêmes policies
(lecture : is_allowed_user(), écriture : is_admin_user()).
*/

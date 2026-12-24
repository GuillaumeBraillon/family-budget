-- =====================================================
-- SCHÉMA COMPLET - FAMILY BUDGET
-- Base de données PostgreSQL pour Supabase
-- Version: 2.25.0
-- Date: 2026-12-20
-- =====================================================
--
-- Sections 0 à 2 réécrites le 2026-12-08 à partir du schéma de production exporté
-- (`supabase db dump`, structure seule), augmenté des migrations du dépôt. Le script est
-- rejouable : objets créés seulement s'ils manquent, contraintes et policies recréées.
-- Pour une base créée avec une ancienne version de ce script, les colonnes ajoutées depuis
-- sont rattrapées par des ALTER TABLE ... ADD COLUMN IF NOT EXISTS (fin de la section 1).

-- =====================================
-- 0. EXTENSIONS ET TYPES
-- =====================================

CREATE EXTENSION IF NOT EXISTS pg_trgm; -- Index de recherche ILIKE (gin_trgm_ops)

DO $$
BEGIN
  IF to_regtype('public.account_type') IS NULL THEN
    CREATE TYPE public.account_type AS ENUM ('COURANT', 'EPARGNE', 'VIREMENT');
  END IF;
  IF to_regtype('public.period_type') IS NULL THEN
    CREATE TYPE public.period_type AS ENUM ('FIXED_DAYS', 'CALENDAR_WEEKS', 'CUSTOM_SPLIT');
  END IF;
  IF to_regtype('public.transaction_type') IS NULL THEN
    CREATE TYPE public.transaction_type AS ENUM ('EXPENSE', 'INCOME');
  END IF;
END
$$;

-- =====================================
-- 1. TABLES PRINCIPALES
-- =====================================
-- Suppressions : un compte ou une personne encore utilisé par une opération, un virement, une
-- ventilation ou une règle ne peut pas être supprimé (ON DELETE RESTRICT). Seuls les liens sans
-- historique sont en cascade ou SET NULL (voir la migration 20261208213138_data_integrity.sql).

-- Table: people
-- Membres du foyer
CREATE TABLE IF NOT EXISTS public.people (
  id text PRIMARY KEY,
  name text NOT NULL,
  is_child boolean DEFAULT false,
  display_order smallint
);

-- Table: accounts
-- Comptes bancaires (courants, épargne). current_balance est ajusté par la base (section 3.2).
CREATE TABLE IF NOT EXISTS public.accounts (
  id text PRIMARY KEY,
  name text NOT NULL,
  owner_id text NOT NULL CONSTRAINT accounts_owner_id_fkey REFERENCES public.people(id) ON DELETE RESTRICT,
  current_balance numeric(12,2) DEFAULT 0,
  bank_name text,
  is_joint boolean DEFAULT false,
  type public.account_type NOT NULL
);

-- Table: categories
-- Catégories de dépenses/revenus (sous-catégories dans sub_categories)
CREATE TABLE IF NOT EXISTS public.categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  type public.transaction_type
);

-- Table: sub_categories
CREATE TABLE IF NOT EXISTS public.sub_categories (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  category_id text NOT NULL CONSTRAINT sub_categories_category_id_fkey REFERENCES public.categories(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT unique_sub_category_per_category UNIQUE (category_id, name)
);

-- Table: authorized_users
-- Whitelist des utilisateurs (demande d'accès, approbation, rôle admin)
CREATE TABLE IF NOT EXISTS public.authorized_users (
  email text PRIMARY KEY,
  name text,
  added_at timestamptz DEFAULT now(),
  added_by text,
  notes text,
  avatar_url text,
  last_login_at timestamptz,
  is_allowed boolean DEFAULT false NOT NULL,
  is_admin boolean DEFAULT false NOT NULL,
  -- Personne du foyer représentée par ce compte et début des validations automatiques (section 3.6)
  person_id text CONSTRAINT authorized_users_person_id_fkey REFERENCES public.people(id) ON DELETE SET NULL,
  review_since date
);

-- Table: app_settings
-- Une seule ligne, id = 'global'. monthly_envelope, carryover_strategy et budget_mode existent en
-- production mais ne sont plus lus par l'application.
CREATE TABLE IF NOT EXISTS public.app_settings (
  id text PRIMARY KEY,
  monthly_envelope numeric(12,2) DEFAULT 2000,
  period_value integer DEFAULT 4 CONSTRAINT check_period_value_positive CHECK (period_value > 0),
  period_type public.period_type NOT NULL,
  carryover_strategy text DEFAULT 'NEXT_PERIOD' NOT NULL CHECK (carryover_strategy IN ('NEXT_PERIOD', 'SPREAD_REMAINING')),
  operations_sorting text[] DEFAULT '{}' NOT NULL,
  accounts_sorting text[] DEFAULT '{}' NOT NULL,
  transfers_sorting text[] DEFAULT '{}' NOT NULL,
  budget_mode text DEFAULT 'ENVELOPE' NOT NULL CHECK (budget_mode IN ('ENVELOPE', 'PERSONAL')),
  personal_budget_amount numeric(12,2) DEFAULT 350 NOT NULL CHECK (personal_budget_amount >= 0),
  family_variable_budget numeric(12,2) DEFAULT 0 NOT NULL CHECK (family_variable_budget >= 0)
);
-- Installation antérieure à 2.27.12 (migration 20261224110000_transfers_sorting.sql)
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS transfers_sorting text[] DEFAULT '{}' NOT NULL;

-- Table: saved_labels
-- Libellés enregistrés pour la saisie rapide et l'auto-suggestion de catégorie
CREATE TABLE IF NOT EXISTS public.saved_labels (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL CONSTRAINT unique_name UNIQUE,
  type text NOT NULL,
  is_expense boolean DEFAULT true,
  category_id text CONSTRAINT saved_labels_category_id_fkey REFERENCES public.categories(id) ON DELETE SET NULL,
  sub_category_id text CONSTRAINT saved_labels_sub_category_id_fkey REFERENCES public.sub_categories(id) ON DELETE SET NULL,
  account_id text CONSTRAINT saved_labels_account_id_fkey REFERENCES public.accounts(id) ON DELETE SET NULL,
  beneficiary_id text CONSTRAINT saved_labels_beneficiary_id_fkey REFERENCES public.people(id) ON DELETE SET NULL,
  is_extra boolean DEFAULT false NOT NULL,
  is_refund boolean DEFAULT false NOT NULL
);

-- Table: expense_configs
-- Règles de dépenses récurrentes
CREATE TABLE IF NOT EXISTS public.expense_configs (
  id text PRIMARY KEY,
  label text NOT NULL,
  amount numeric(12,2) NOT NULL CONSTRAINT check_amount_positive CHECK (amount > 0),
  category text NOT NULL,
  sub_category text,
  beneficiary_id text NOT NULL CONSTRAINT expense_configs_beneficiary_id_fkey REFERENCES public.people(id) ON DELETE RESTRICT,
  account_id text NOT NULL CONSTRAINT expense_configs_account_id_fkey REFERENCES public.accounts(id) ON DELETE RESTRICT,
  day_of_month integer NOT NULL CONSTRAINT check_day_of_month_valid CHECK (day_of_month >= 1 AND day_of_month <= 31),
  start_month text CONSTRAINT check_month_format_start CHECK (start_month IS NULL OR start_month ~ '^\d{4}-\d{2}$'),
  end_month text CONSTRAINT check_month_format_end CHECK (end_month IS NULL OR end_month ~ '^\d{4}-\d{2}$'),
  is_extra boolean DEFAULT false,
  CONSTRAINT check_month_order CHECK (start_month IS NULL OR end_month IS NULL OR start_month <= end_month)
);

-- Table: income_configs
-- Règles de revenus récurrents
CREATE TABLE IF NOT EXISTS public.income_configs (
  id text PRIMARY KEY,
  label text NOT NULL,
  amount numeric(12,2) NOT NULL CONSTRAINT check_amount_positive CHECK (amount > 0),
  account_id text NOT NULL CONSTRAINT income_configs_account_id_fkey REFERENCES public.accounts(id) ON DELETE RESTRICT,
  day_of_month integer NOT NULL CONSTRAINT check_day_of_month_valid CHECK (day_of_month >= 1 AND day_of_month <= 31),
  category text NOT NULL,
  beneficiary_id text NOT NULL CONSTRAINT income_configs_beneficiary_id_fkey REFERENCES public.people(id) ON DELETE RESTRICT,
  sub_category text,
  is_extra boolean DEFAULT false,
  is_salary boolean DEFAULT false,
  start_month text CONSTRAINT check_month_format_start CHECK (start_month IS NULL OR start_month ~ '^\d{4}-\d{2}$'),
  end_month text CONSTRAINT check_month_format_end CHECK (end_month IS NULL OR end_month ~ '^\d{4}-\d{2}$'),
  CONSTRAINT check_month_order CHECK (start_month IS NULL OR end_month IS NULL OR start_month <= end_month)
);

-- Table: projects
-- Regroupements libres d'opérations (ex: "Vacances été 2026") pour calculer un coût réel
-- transverse aux catégories. Une opération pointée appartient à au plus un projet.
CREATE TABLE IF NOT EXISTS public.projects (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  is_archived boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Table: paid_items
-- Opérations pointées (récurrentes + variables). Le bénéficiaire est dans paid_item_beneficiaries.
-- Contraintes de montant et de libellé : section 3.3.
CREATE TABLE IF NOT EXISTS public.paid_items (
  instance_id text PRIMARY KEY,
  amount numeric(12,2) NOT NULL,
  payment_date date NOT NULL,
  account_id text NOT NULL CONSTRAINT paid_items_account_id_fkey REFERENCES public.accounts(id) ON DELETE RESTRICT,
  label text NOT NULL,
  category text NOT NULL,
  sub_category text,
  is_variable boolean DEFAULT false,
  is_extra boolean DEFAULT false,
  is_waiting boolean DEFAULT false,
  comments text,
  is_salary boolean DEFAULT false,
  position bigint DEFAULT 0,
  type public.transaction_type,
  is_refund boolean DEFAULT false NOT NULL,
  project_id text CONSTRAINT paid_items_project_id_fkey REFERENCES public.projects(id) ON DELETE SET NULL
);

-- Table: paid_item_beneficiaries
-- Ventilation des montants par bénéficiaire (supprimée avec l'opération)
CREATE TABLE IF NOT EXISTS public.paid_item_beneficiaries (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  paid_item_instance_id text NOT NULL CONSTRAINT paid_item_beneficiaries_paid_item_instance_id_fkey REFERENCES public.paid_items(instance_id) ON DELETE CASCADE,
  beneficiary_id text NOT NULL CONSTRAINT paid_item_beneficiaries_beneficiary_id_fkey REFERENCES public.people(id) ON DELETE RESTRICT,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  created_at timestamptz DEFAULT now(),
  CONSTRAINT unique_paid_item_beneficiary UNIQUE (paid_item_instance_id, beneficiary_id)
);

-- Table: operation_reviews
-- Validation d'une opération pointée par la personne concernée (section 3.6). Supprimée avec
-- l'opération ; une personne qui a des validations ne peut pas être supprimée.
CREATE TABLE IF NOT EXISTS public.operation_reviews (
  paid_item_instance_id text PRIMARY KEY CONSTRAINT operation_reviews_paid_item_instance_id_fkey REFERENCES public.paid_items(instance_id) ON DELETE CASCADE,
  person_id text NOT NULL CONSTRAINT operation_reviews_person_id_fkey REFERENCES public.people(id) ON DELETE RESTRICT,
  status text DEFAULT 'PENDING' NOT NULL CONSTRAINT operation_reviews_status_check CHECK (status IN ('PENDING', 'MINE', 'NOT_MINE')),
  comment text,
  requested_at timestamptz DEFAULT now() NOT NULL,
  requested_by text,
  answered_at timestamptz,
  answered_by text,
  reassigned boolean DEFAULT false NOT NULL,
  resolved_at timestamptz,
  suggested_person_id text CONSTRAINT operation_reviews_suggested_person_id_fkey REFERENCES public.people(id) ON DELETE SET NULL,
  CONSTRAINT operation_reviews_comment_check CHECK (comment IS NULL OR length(btrim(comment)) BETWEEN 1 AND 500),
  -- Commentaire obligatoire pour « Pas pour moi » seulement
  CONSTRAINT operation_reviews_answer_check CHECK (status = 'PENDING' OR (answered_at IS NOT NULL AND (status = 'MINE' OR comment IS NOT NULL)))
);

-- Table: transfers
-- Virements internes entre comptes (hors budget). Contraintes de saisie et règle pivot : section 3.3.
CREATE TABLE IF NOT EXISTS public.transfers (
  id text PRIMARY KEY,
  date date NOT NULL,
  label text NOT NULL,
  amount numeric(12,2) NOT NULL CONSTRAINT check_amount_positive CHECK (amount > 0),
  source_account_id text NOT NULL CONSTRAINT transfers_source_account_id_fkey REFERENCES public.accounts(id) ON DELETE RESTRICT,
  destination_account_id text NOT NULL CONSTRAINT transfers_destination_account_id_fkey REFERENCES public.accounts(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  is_interest boolean DEFAULT false,
  CONSTRAINT check_no_self_transfer CHECK (source_account_id <> destination_account_id)
);

-- Rattrapage des bases créées avec une ancienne version de ce script (sans effet sinon)
ALTER TABLE public.people ADD COLUMN IF NOT EXISTS display_order smallint;
ALTER TABLE public.authorized_users ADD COLUMN IF NOT EXISTS is_admin boolean DEFAULT false NOT NULL;
ALTER TABLE public.authorized_users ADD COLUMN IF NOT EXISTS person_id text CONSTRAINT authorized_users_person_id_fkey REFERENCES public.people(id) ON DELETE SET NULL;
ALTER TABLE public.authorized_users ADD COLUMN IF NOT EXISTS review_since date;
ALTER TABLE public.operation_reviews ADD COLUMN IF NOT EXISTS suggested_person_id text CONSTRAINT operation_reviews_suggested_person_id_fkey REFERENCES public.people(id) ON DELETE SET NULL;
ALTER TABLE public.saved_labels ADD COLUMN IF NOT EXISTS is_extra boolean DEFAULT false NOT NULL;
ALTER TABLE public.saved_labels ADD COLUMN IF NOT EXISTS is_refund boolean DEFAULT false NOT NULL;
ALTER TABLE public.paid_items ADD COLUMN IF NOT EXISTS is_refund boolean DEFAULT false NOT NULL;
ALTER TABLE public.paid_items ADD COLUMN IF NOT EXISTS project_id text CONSTRAINT paid_items_project_id_fkey REFERENCES public.projects(id) ON DELETE SET NULL;
ALTER TABLE public.transfers ADD COLUMN IF NOT EXISTS is_interest boolean DEFAULT false;

-- =====================================
-- 2. INDEX
-- =====================================

-- Clés étrangères (PostgreSQL ne les indexe pas automatiquement)
CREATE INDEX IF NOT EXISTS idx_accounts_owner ON public.accounts(owner_id);
CREATE INDEX IF NOT EXISTS idx_expense_configs_beneficiary ON public.expense_configs(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_expense_configs_account ON public.expense_configs(account_id);
CREATE INDEX IF NOT EXISTS idx_income_configs_account ON public.income_configs(account_id);
CREATE INDEX IF NOT EXISTS idx_income_configs_beneficiary ON public.income_configs(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_paid_items_account ON public.paid_items(account_id);
CREATE INDEX IF NOT EXISTS idx_paid_items_project ON public.paid_items(project_id);
CREATE INDEX IF NOT EXISTS idx_transfers_source ON public.transfers(source_account_id);
CREATE INDEX IF NOT EXISTS idx_transfers_dest ON public.transfers(destination_account_id);
CREATE INDEX IF NOT EXISTS idx_paid_item_beneficiaries_instance ON public.paid_item_beneficiaries(paid_item_instance_id);
CREATE INDEX IF NOT EXISTS idx_paid_item_beneficiaries_beneficiary ON public.paid_item_beneficiaries(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_sub_categories_category_id ON public.sub_categories(category_id);
CREATE INDEX IF NOT EXISTS idx_saved_labels_category ON public.saved_labels(category_id);
CREATE INDEX IF NOT EXISTS idx_saved_labels_sub_category ON public.saved_labels(sub_category_id);
CREATE INDEX IF NOT EXISTS idx_operation_reviews_person ON public.operation_reviews(person_id);
CREATE INDEX IF NOT EXISTS idx_operation_reviews_status ON public.operation_reviews(status);
CREATE INDEX IF NOT EXISTS idx_operation_reviews_suggested_person ON public.operation_reviews(suggested_person_id);
-- Une personne est reliée à un seul compte
CREATE UNIQUE INDEX IF NOT EXISTS authorized_users_person_id_key ON public.authorized_users(person_id) WHERE person_id IS NOT NULL;
-- idx_saved_labels_account_id et idx_saved_labels_beneficiary_id : section 3.3

-- Tri et filtres
CREATE INDEX IF NOT EXISTS idx_paid_items_position ON public.paid_items(position);
CREATE INDEX IF NOT EXISTS idx_paid_items_date ON public.paid_items(payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_date ON public.transfers(date DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_is_interest ON public.transfers(is_interest) WHERE is_interest = true;
CREATE INDEX IF NOT EXISTS idx_authorized_users_allowed ON public.authorized_users(is_allowed) WHERE is_allowed = true;
CREATE INDEX IF NOT EXISTS idx_sub_categories_name ON public.sub_categories(name);

-- Recherche ILIKE
CREATE INDEX IF NOT EXISTS idx_expense_configs_label_trgm ON public.expense_configs USING gin (label gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_income_configs_label_trgm ON public.income_configs USING gin (label gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_paid_items_label_trgm ON public.paid_items USING gin (label gin_trgm_ops);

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
ALTER TABLE operation_reviews ENABLE ROW LEVEL SECURITY;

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

-- 3.b Suppression de toutes les policies existantes des 14 tables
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
				'paid_items', 'paid_item_beneficiaries', 'transfers', 'projects', 'operation_reviews'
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
		'paid_item_beneficiaries', 'transfers', 'projects', 'operation_reviews'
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

-- Demande d'accès : uniquement pour son propre email, non approuvée, non admin, reliée à
-- aucune personne (seul un admin relie un compte à une personne)
CREATE POLICY "Demande d'acces pour soi" ON public.authorized_users
	FOR INSERT TO authenticated
	WITH CHECK (
		lower(email) = lower(auth.jwt() ->> 'email')
		AND is_allowed = false
		AND is_admin = false
		AND person_id IS NULL
		AND review_since IS NULL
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

  -- 0 € : échéance récurrente non payée ce mois-là (jamais pour une opération variable)
  IF p_amount IS NULL OR p_amount < 0 OR (p_amount = 0 AND COALESCE(p_is_variable, false)) THEN
    RAISE EXCEPTION 'amount invalide: %', p_amount;
  END IF;

  IF p_amount = 0 THEN
    -- Aucune ventilation pour une échéance non payée
    IF p_beneficiary_amounts IS NOT NULL
       AND (jsonb_typeof(p_beneficiary_amounts) <> 'array' OR jsonb_array_length(p_beneficiary_amounts) > 0) THEN
      RAISE EXCEPTION 'Une échéance non payée (0 €) n''a pas de bénéficiaire';
    END IF;
    p_beneficiary_amounts := '[]'::jsonb;
  -- Sinon p_beneficiary_amounts obligatoire (min 1 entrée)
  ELSIF p_beneficiary_amounts IS NULL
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

  -- Bénéficiaires (déjà validés ci-dessus : array, min 1 entrée sauf à 0 €)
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
-- Droits de table explicites (Supabase les accorde déjà par défaut aux nouvelles tables ; les
-- écrire rend le script autonome). REVOKE d'abord : Supabase accorde aussi TRUNCATE, REFERENCES et
-- TRIGGER, que la RLS ne couvre pas (audit M14). La RLS décide ensuite ligne par ligne, et la section 3.2
-- retire à authenticated la modification de accounts.current_balance.
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- =====================================
-- 3.2 SOLDES DES COMPTES (triggers atomiques)
-- =====================================
-- Issu des migrations 20261208180207_atomic_account_balances.sql et
-- 20261223110000_balance_rules_pending_interest.sql.
-- accounts.current_balance (solde réel) est ajusté par des triggers sur paid_items
-- et transfers, dans la même transaction que l'opération (EXPENSE : -montant,
-- INCOME : +montant, rien tant que l'opération est en attente ; virement :
-- source -montant, destination +montant ; intérêts : destination +montant seulement).
-- Le client ne peut pas écrire current_balance directement : la régularisation
-- manuelle passe par la RPC set_account_balance (administrateurs).
-- Placé après le bloc de droits ci-dessus : les REVOKE explicites ci-dessous
-- retirent l'accès des rôles API aux fonctions internes.

-- 1. Impact d'une opération sur le solde de son compte
CREATE OR REPLACE FUNCTION public.paid_item_balance_impact(p_type text, p_amount numeric)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE WHEN p_type = 'INCOME' THEN COALESCE(p_amount, 0) ELSE -COALESCE(p_amount, 0) END;
$$;

-- 2. Ajustement relatif et atomique d'un solde (usage interne aux triggers)
CREATE OR REPLACE FUNCTION public.apply_account_balance_delta(p_account_id text, p_delta numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_account_id IS NULL OR p_delta IS NULL OR p_delta = 0 THEN
    RETURN;
  END IF;

  UPDATE public.accounts
  SET current_balance = round(current_balance + p_delta, 2)
  WHERE id = p_account_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Compte introuvable pour l''ajustement de solde : %', p_account_id;
  END IF;
END;
$$;

-- 3. Trigger paid_items
CREATE OR REPLACE FUNCTION public.paid_items_sync_account_balance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_old_impact numeric := 0;
  v_new_impact numeric := 0;
BEGIN
  -- Suppression en cascade d'un compte (ou de son propriétaire) : le compte n'existe
  -- déjà plus quand ce trigger s'exécute ; aucun solde à ajuster.
  -- (pg_trigger_depth() ne permet pas de le détecter : les cascades de clés
  -- étrangères déclenchent leurs triggers au niveau de la requête d'origine.)
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.accounts WHERE id = OLD.account_id) THEN
    RETURN NULL;
  END IF;

  -- Une opération en attente n'a pas d'impact sur le solde réel
  IF TG_OP IN ('UPDATE', 'DELETE') AND NOT coalesce(OLD.is_waiting, false) THEN
    v_old_impact := public.paid_item_balance_impact(OLD.type::text, OLD.amount);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') AND NOT coalesce(NEW.is_waiting, false) THEN
    v_new_impact := public.paid_item_balance_impact(NEW.type::text, NEW.amount);
  END IF;

  IF TG_OP = 'INSERT' THEN
    PERFORM public.apply_account_balance_delta(NEW.account_id, v_new_impact);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.apply_account_balance_delta(OLD.account_id, -v_old_impact);
  ELSIF OLD.account_id IS NOT DISTINCT FROM NEW.account_id THEN
    PERFORM public.apply_account_balance_delta(NEW.account_id, v_new_impact - v_old_impact);
  ELSE
    PERFORM public.apply_account_balance_delta(OLD.account_id, -v_old_impact);
    PERFORM public.apply_account_balance_delta(NEW.account_id, v_new_impact);
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_paid_items_sync_account_balance ON public.paid_items;
CREATE TRIGGER trg_paid_items_sync_account_balance
  AFTER INSERT OR UPDATE OR DELETE ON public.paid_items
  FOR EACH ROW EXECUTE FUNCTION public.paid_items_sync_account_balance();

-- 4. Trigger transfers
CREATE OR REPLACE FUNCTION public.transfers_sync_account_balance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Suppression en cascade d'un des deux comptes : le solde de l'autre compte
  -- n'est pas modifié (comportement historique de l'application).
  IF TG_OP = 'DELETE' AND (
    NOT EXISTS (SELECT 1 FROM public.accounts WHERE id = OLD.source_account_id)
    OR NOT EXISTS (SELECT 1 FROM public.accounts WHERE id = OLD.destination_account_id)
  ) THEN
    RETURN NULL;
  END IF;

  -- Intérêts ou ajustement (is_interest) : seule la destination est concernée

  -- Annuler l'ancien virement
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    IF NOT coalesce(OLD.is_interest, false) THEN
      PERFORM public.apply_account_balance_delta(OLD.source_account_id, OLD.amount);
    END IF;
    PERFORM public.apply_account_balance_delta(OLD.destination_account_id, -OLD.amount);
  END IF;

  -- Appliquer le nouveau virement
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    IF NOT coalesce(NEW.is_interest, false) THEN
      PERFORM public.apply_account_balance_delta(NEW.source_account_id, -NEW.amount);
    END IF;
    PERFORM public.apply_account_balance_delta(NEW.destination_account_id, NEW.amount);
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_transfers_sync_account_balance ON public.transfers;
CREATE TRIGGER trg_transfers_sync_account_balance
  AFTER INSERT OR UPDATE OR DELETE ON public.transfers
  FOR EACH ROW EXECUTE FUNCTION public.transfers_sync_account_balance();

-- 5. Régularisation manuelle d'un solde (vue Soldes), réservée aux administrateurs
CREATE OR REPLACE FUNCTION public.set_account_balance(p_account_id text, p_balance numeric)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_balance numeric;
BEGIN
  IF NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Seul un administrateur peut modifier un solde' USING ERRCODE = '42501';
  END IF;

  IF p_balance IS NULL OR p_balance = 'NaN'::numeric OR p_balance IN ('Infinity'::numeric, '-Infinity'::numeric) THEN
    RAISE EXCEPTION 'Solde invalide : %', p_balance;
  END IF;

  UPDATE public.accounts
  SET current_balance = round(p_balance, 2)
  WHERE id = p_account_id
  RETURNING current_balance INTO v_balance;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Compte introuvable : %', p_account_id;
  END IF;

  RETURN v_balance;
END;
$$;

-- 6. Droits
-- Les fonctions internes ne sont pas appelables via l'API
REVOKE EXECUTE ON FUNCTION public.apply_account_balance_delta(text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.paid_items_sync_account_balance() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.transfers_sync_account_balance() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.paid_item_balance_impact(text, numeric) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_account_balance(text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.paid_item_balance_impact(text, numeric) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_account_balance(text, numeric) TO authenticated, service_role;

-- current_balance n'est plus modifiable directement par les utilisateurs :
-- UPDATE autorisé sur toutes les autres colonnes de accounts (liste calculée
-- pour inclure d'éventuelles colonnes ajoutées en production).
-- L'INSERT reste autorisé sur toutes les colonnes (solde initial d'un nouveau compte).
REVOKE UPDATE ON public.accounts FROM authenticated;
DO $$
DECLARE
  v_columns text;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
  INTO v_columns
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'accounts'
    AND column_name <> 'current_balance';

  EXECUTE format('GRANT UPDATE (%s) ON public.accounts TO authenticated', v_columns);
END;
$$;

-- =====================================
-- 3.3 CONTRAINTES DE SAISIE ET INDEX
-- =====================================
-- Identique à la migration 20261208211040_input_constraints.sql : montants positifs et
-- plafonnés, libellés non vides, règle pivot épargne sur les virements, index de saved_labels.
-- Les contraintes sont en NOT VALID pour rester rejouables sur une base existante.

-- 1. Montants : strictement positifs, plafonnés à 1 000 000 € (MAX_OPERATION_AMOUNT côté client).
--    0 € est permis pour une échéance récurrente seulement : elle n'a pas été payée ce mois-là
--    (migration 20261209100000_recurring_not_paid.sql).
ALTER TABLE public.paid_items DROP CONSTRAINT IF EXISTS paid_items_amount_range;
ALTER TABLE public.paid_items
  ADD CONSTRAINT paid_items_amount_range CHECK (amount >= 0 AND amount <= 1000000 AND (amount > 0 OR NOT is_variable)) NOT VALID;

ALTER TABLE public.transfers DROP CONSTRAINT IF EXISTS transfers_amount_max;
ALTER TABLE public.transfers
  ADD CONSTRAINT transfers_amount_max CHECK (amount <= 1000000) NOT VALID;

-- 2. Libellés : non vides, 500 caractères au plus (le client limite la saisie à 200 ;
--    la marge couvre les libellés de règles récurrentes recopiés lors du pointage)
ALTER TABLE public.paid_items DROP CONSTRAINT IF EXISTS paid_items_label_length;
ALTER TABLE public.paid_items
  ADD CONSTRAINT paid_items_label_length CHECK (char_length(btrim(label)) BETWEEN 1 AND 500) NOT VALID;

ALTER TABLE public.transfers DROP CONSTRAINT IF EXISTS transfers_label_length;
ALTER TABLE public.transfers
  ADD CONSTRAINT transfers_label_length CHECK (char_length(btrim(label)) BETWEEN 1 AND 500) NOT VALID;

-- 3. Règle pivot épargne (hooks/transfers/useTransferForm.ts) :
--    un virement depuis un compte d'épargne va vers un compte joint,
--    un virement vers un compte d'épargne vient d'un compte joint.
--    Vérifiée seulement quand les comptes du virement changent : modifier le libellé ou le
--    montant d'un ancien virement non conforme reste possible.
CREATE OR REPLACE FUNCTION public.transfers_check_savings_pivot()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_source public.accounts%ROWTYPE;
  v_destination public.accounts%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE'
    AND NEW.source_account_id IS NOT DISTINCT FROM OLD.source_account_id
    AND NEW.destination_account_id IS NOT DISTINCT FROM OLD.destination_account_id THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_source FROM public.accounts WHERE id = NEW.source_account_id;
  SELECT * INTO v_destination FROM public.accounts WHERE id = NEW.destination_account_id;

  -- Compte introuvable : la clé étrangère produira l'erreur adaptée
  IF v_source.id IS NULL OR v_destination.id IS NULL THEN
    RETURN NEW;
  END IF;

  IF v_source.type = 'EPARGNE' AND NOT v_destination.is_joint THEN
    RAISE EXCEPTION 'Un virement depuis un compte d''épargne (%) doit aller vers le compte joint', v_source.name
      USING ERRCODE = '23514';
  END IF;

  IF v_destination.type = 'EPARGNE' AND NOT v_source.is_joint THEN
    RAISE EXCEPTION 'Un virement vers un compte d''épargne (%) doit provenir du compte joint', v_destination.name
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.transfers_check_savings_pivot() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_transfers_check_savings_pivot ON public.transfers;
CREATE TRIGGER trg_transfers_check_savings_pivot
  BEFORE INSERT OR UPDATE ON public.transfers
  FOR EACH ROW EXECUTE FUNCTION public.transfers_check_savings_pivot();

-- 4. Index manquants sur les clés étrangères de saved_labels (P3-13)
CREATE INDEX IF NOT EXISTS idx_saved_labels_account_id ON public.saved_labels(account_id);
CREATE INDEX IF NOT EXISTS idx_saved_labels_beneficiary_id ON public.saved_labels(beneficiary_id);

-- =====================================
-- 3.4 INTÉGRITÉ DES DONNÉES
-- =====================================
-- Identique à la migration 20261208213138_data_integrity.sql (audit P1-4, P1-5, P1-6).
-- Sur une installation neuve, les clés étrangères de la section 1 sont déjà en RESTRICT ;
-- le bloc 2 ci-dessous met à niveau une base créée avec une version antérieure.

-- -----------------------------------------------------
-- 1. upsert_category_with_sub_categories (P1-5)
-- -----------------------------------------------------
-- Avant : le client supprimait toutes les sous-catégories puis réinsérait la liste, en deux
-- requêtes, sans vérifier l'erreur de la suppression, et ne faisait rien quand la liste était
-- vide. Une insertion en échec effaçait les sous-catégories, et les libellés enregistrés
-- (saved_labels.sub_category_id, ON DELETE SET NULL) perdaient leur sous-catégorie même
-- quand elle était réinsérée avec le même id.
--
-- Désormais : une seule fonction, donc une seule transaction. Les sous-catégories conservées
-- gardent leur ligne (et leurs références), seules celles retirées de la liste sont
-- supprimées, y compris quand la liste est vide.
--
-- Depuis 20261223100000_category_rename_propagation.sql, un renommage est reporté sur les
-- opérations et les règles, qui enregistrent le nom de la catégorie et non son identifiant.
--
-- SECURITY INVOKER : la RLS s'applique (écriture réservée aux administrateurs).

CREATE OR REPLACE FUNCTION public.upsert_category_with_sub_categories(
	p_id text,
	p_name text,
	p_type text,
	p_sub_categories jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
	v_ids text[];
	v_new_name text := btrim(p_name);
	v_old_name text;
	v_old_type public.transaction_type;
	v_name_shared boolean;
	v_sub_renames jsonb;
BEGIN
	IF p_id IS NULL OR btrim(p_id) = '' THEN
		RAISE EXCEPTION 'Identifiant de catégorie requis' USING ERRCODE = '22023';
	END IF;
	IF p_name IS NULL OR btrim(p_name) = '' THEN
		RAISE EXCEPTION 'Le nom de la catégorie est obligatoire' USING ERRCODE = '22023';
	END IF;
	IF p_sub_categories IS NULL OR jsonb_typeof(p_sub_categories) <> 'array' THEN
		RAISE EXCEPTION 'p_sub_categories doit être un tableau JSON' USING ERRCODE = '22023';
	END IF;
	IF EXISTS (
		SELECT 1
		FROM jsonb_array_elements(p_sub_categories) AS e
		WHERE coalesce(btrim(e->>'id'), '') = '' OR coalesce(btrim(e->>'name'), '') = ''
	) THEN
		RAISE EXCEPTION 'Chaque sous-catégorie doit avoir un identifiant et un nom' USING ERRCODE = '22023';
	END IF;

	-- Relever les renommages avant d'écrire (rien à relever pour une nouvelle catégorie)
	SELECT c.name, c.type INTO v_old_name, v_old_type
	FROM public.categories AS c
	WHERE c.id = p_id
	FOR UPDATE;

	-- { "ancien nom": "nouveau nom" } des sous-catégories renommées
	SELECT coalesce(jsonb_object_agg(s.name, btrim(e->>'name')), '{}'::jsonb)
	INTO v_sub_renames
	FROM jsonb_array_elements(p_sub_categories) AS e
	JOIN public.sub_categories AS s ON s.id = e->>'id' AND s.category_id = p_id
	WHERE s.name <> btrim(e->>'name');

	IF v_old_name <> v_new_name THEN
		IF v_old_name = 'Virement Interne' THEN
			RAISE EXCEPTION 'La catégorie « Virement Interne » ne peut pas être renommée : les calculs de budget s''appuient sur ce nom' USING ERRCODE = '22023';
		END IF;
		IF EXISTS (
			SELECT 1 FROM public.categories AS c
			WHERE c.id <> p_id AND c.name = v_new_name AND c.type IS NOT DISTINCT FROM p_type::public.transaction_type
		) THEN
			RAISE EXCEPTION 'Une autre catégorie porte déjà le nom « % »', v_new_name USING ERRCODE = '22023';
		END IF;
	END IF;
	IF v_sub_renames ? 'Intérêts' THEN
		RAISE EXCEPTION 'La sous-catégorie « Intérêts » ne peut pas être renommée : les calculs de budget s''appuient sur ce nom' USING ERRCODE = '22023';
	END IF;

	INSERT INTO public.categories (id, name, type)
	VALUES (p_id, v_new_name, p_type::public.transaction_type)
	ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type;

	SELECT coalesce(array_agg(e->>'id'), ARRAY[]::text[])
	INTO v_ids
	FROM jsonb_array_elements(p_sub_categories) AS e;

	-- Supprimer d'abord celles qui ont été retirées (libère leurs noms pour l'unicité par catégorie)
	DELETE FROM public.sub_categories
	WHERE category_id = p_id
		AND NOT (id = ANY (v_ids));

	INSERT INTO public.sub_categories (id, name, category_id)
	SELECT e->>'id', btrim(e->>'name'), p_id
	FROM jsonb_array_elements(p_sub_categories) AS e
	ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category_id = EXCLUDED.category_id;

	-- Reporter les renommages sur l'historique et les règles
	IF v_old_name <> v_new_name OR v_sub_renames <> '{}'::jsonb THEN
		-- Une dépense et un revenu peuvent porter le même nom de catégorie : dans ce seul cas, se
		-- limiter au type de la catégorie renommée. Sinon le nom suffit (un remboursement est un
		-- revenu classé dans une catégorie de dépense).
		v_name_shared := EXISTS (SELECT 1 FROM public.categories AS c WHERE c.id <> p_id AND c.name = v_old_name);

		UPDATE public.paid_items
		SET category = v_new_name, sub_category = coalesce(v_sub_renames->>sub_category, sub_category)
		WHERE category = v_old_name
			AND (NOT v_name_shared OR type = v_old_type)
			AND (v_old_name <> v_new_name OR v_sub_renames ? sub_category);

		UPDATE public.expense_configs
		SET category = v_new_name, sub_category = coalesce(v_sub_renames->>sub_category, sub_category)
		WHERE category = v_old_name
			AND (NOT v_name_shared OR v_old_type = 'EXPENSE')
			AND (v_old_name <> v_new_name OR v_sub_renames ? sub_category);

		UPDATE public.income_configs
		SET category = v_new_name, sub_category = coalesce(v_sub_renames->>sub_category, sub_category)
		WHERE category = v_old_name
			AND (NOT v_name_shared OR v_old_type = 'INCOME')
			AND (v_old_name <> v_new_name OR v_sub_renames ? sub_category);
	END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_category_with_sub_categories(text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_category_with_sub_categories(text, text, text, jsonb) TO authenticated;

-- -----------------------------------------------------
-- 2. Clés étrangères : RESTRICT sur l'historique (P1-6)
-- -----------------------------------------------------
-- État constaté en production (schéma exporté le 2026-12-08) :
--   - transfers.source_account_id / destination_account_id → accounts : ON DELETE CASCADE.
--     Supprimer un compte sans opération pointée effaçait tous ses virements ;
--   - paid_item_beneficiaries.beneficiary_id → people : ON DELETE CASCADE (ventilations perdues) ;
--   - expense_configs.account_id / income_configs.account_id : ON DELETE SET NULL sur une
--     colonne NOT NULL (suppression refusée par une erreur peu lisible) ;
--   - income_configs.beneficiary_id : aucune clé étrangère.
-- Les autres liens (accounts.owner_id, paid_items.account_id, expense_configs.beneficiary_id)
-- bloquaient déjà la suppression (NO ACTION) ; ils passent en RESTRICT explicite.
--
-- Résultat : une personne ou un compte encore utilisé par une opération, un virement, une
-- ventilation ou une règle ne peut plus être supprimé. Restent en cascade ou SET NULL les liens
-- qui ne détruisent pas d'historique : ventilations d'une opération supprimée, sous-catégories
-- d'une catégorie supprimée, libellés enregistrés, projet d'une opération.

ALTER TABLE public.accounts DROP CONSTRAINT IF EXISTS accounts_owner_id_fkey;
ALTER TABLE public.accounts
	ADD CONSTRAINT accounts_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.people(id) ON DELETE RESTRICT;

ALTER TABLE public.paid_items DROP CONSTRAINT IF EXISTS paid_items_account_id_fkey;
ALTER TABLE public.paid_items
	ADD CONSTRAINT paid_items_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE public.transfers DROP CONSTRAINT IF EXISTS transfers_source_account_id_fkey;
ALTER TABLE public.transfers
	ADD CONSTRAINT transfers_source_account_id_fkey FOREIGN KEY (source_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE public.transfers DROP CONSTRAINT IF EXISTS transfers_destination_account_id_fkey;
ALTER TABLE public.transfers
	ADD CONSTRAINT transfers_destination_account_id_fkey FOREIGN KEY (destination_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE public.paid_item_beneficiaries DROP CONSTRAINT IF EXISTS paid_item_beneficiaries_beneficiary_id_fkey;
ALTER TABLE public.paid_item_beneficiaries
	ADD CONSTRAINT paid_item_beneficiaries_beneficiary_id_fkey FOREIGN KEY (beneficiary_id) REFERENCES public.people(id) ON DELETE RESTRICT;

ALTER TABLE public.expense_configs DROP CONSTRAINT IF EXISTS expense_configs_account_id_fkey;
ALTER TABLE public.expense_configs
	ADD CONSTRAINT expense_configs_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE public.expense_configs DROP CONSTRAINT IF EXISTS expense_configs_beneficiary_id_fkey;
ALTER TABLE public.expense_configs
	ADD CONSTRAINT expense_configs_beneficiary_id_fkey FOREIGN KEY (beneficiary_id) REFERENCES public.people(id) ON DELETE RESTRICT;

ALTER TABLE public.income_configs DROP CONSTRAINT IF EXISTS income_configs_account_id_fkey;
ALTER TABLE public.income_configs
	ADD CONSTRAINT income_configs_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

-- Nouvelle : NOT VALID, l'historique n'est pas revérifié (seules les nouvelles écritures le sont).
ALTER TABLE public.income_configs DROP CONSTRAINT IF EXISTS income_configs_beneficiary_id_fkey;
ALTER TABLE public.income_configs
	ADD CONSTRAINT income_configs_beneficiary_id_fkey FOREIGN KEY (beneficiary_id) REFERENCES public.people(id) ON DELETE RESTRICT NOT VALID;

CREATE INDEX IF NOT EXISTS idx_income_configs_beneficiary ON public.income_configs(beneficiary_id);

-- Index en double constatés en production (mêmes colonnes que idx_saved_labels_category et
-- idx_saved_labels_sub_category) : ils ralentissent les écritures sans servir aux lectures.
DROP INDEX IF EXISTS public.idx_saved_labels_category_id;
DROP INDEX IF EXISTS public.idx_saved_labels_sub_category_id;

-- -----------------------------------------------------
-- 3. Fonctions hors dépôt (P1-4)
-- -----------------------------------------------------
-- is_authorized_user() : SECURITY DEFINER sans search_path, et vraie pour toute ligne de
-- authorized_users, y compris une demande non approuvée. Utilisée nulle part (ni code, ni policy).
DROP FUNCTION IF EXISTS public.is_authorized_user();

-- get_sub_categories(text) : utilisée nulle part.
DROP FUNCTION IF EXISTS public.get_sub_categories(text);

-- suggest_category_from_label(text) : appelée par hooks/useCategoryAutoSuggest.ts.
-- Recréée à l'identique (SECURITY INVOKER, donc soumise à la RLS) avec un search_path fixé.
CREATE OR REPLACE FUNCTION public.suggest_category_from_label(p_label_name text)
RETURNS TABLE (category_id text, category_name text, sub_category_id text, sub_category_name text)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
	RETURN QUERY
	SELECT c.id, c.name, sl.sub_category_id, sc.name
	FROM public.saved_labels sl
	LEFT JOIN public.categories c ON c.id = sl.category_id
	LEFT JOIN public.sub_categories sc ON sc.id = sl.sub_category_id
	WHERE sl.name ILIKE p_label_name
	LIMIT 1;
END;
$$;

COMMENT ON FUNCTION public.suggest_category_from_label(text) IS 'Suggère catégorie et sous-catégorie à partir d''un libellé enregistré';
REVOKE ALL ON FUNCTION public.suggest_category_from_label(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.suggest_category_from_label(text) TO authenticated;

-- sync_user_on_login() : fonction trigger SECURITY DEFINER sans search_path. Aucun trigger du
-- schéma public ne l'utilise, mais elle peut être attachée à auth.users (schéma absent de
-- l'export). Elle est donc conservée, avec un search_path vide (son corps n'utilise que des noms
-- qualifiés) et sans droit d'exécution direct pour les rôles de l'API (un trigger n'en a pas besoin).
DO $$
BEGIN
	IF to_regprocedure('public.sync_user_on_login()') IS NOT NULL THEN
		ALTER FUNCTION public.sync_user_on_login() SET search_path = '';
		REVOKE ALL ON FUNCTION public.sync_user_on_login() FROM PUBLIC, anon, authenticated;
	END IF;
END
$$;

-- -----------------------------------------------------
-- 4. Privilèges par défaut (P1-4)
-- -----------------------------------------------------
-- En production, ALTER DEFAULT PRIVILEGES accorde encore ALL à anon sur toute table, séquence ou
-- fonction créée plus tard par postgres dans public. La migration 2.15.0 a retiré les droits
-- existants, mais chaque nouvelle table les retrouvait (la RLS restait la seule protection).
-- L'application n'utilise jamais le rôle anon.
--
-- Limite : PostgreSQL accorde aussi EXECUTE à PUBLIC sur toute nouvelle fonction, de façon
-- globale ; une révocation limitée au schéma public ne l'annule pas, et une révocation globale
-- toucherait aussi les extensions installées plus tard. Chaque migration qui crée une fonction
-- doit donc continuer à faire REVOKE ... FROM PUBLIC, anon puis GRANT ... TO authenticated.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
-- authenticated : seulement lire et écrire des lignes (audit M14)
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;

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
COMMENT ON TABLE operation_reviews IS 'Validation d''une opération pointée par la personne concernée : PENDING (demandée), MINE (pour elle), NOT_MINE (pas pour elle)';
COMMENT ON COLUMN operation_reviews.suggested_person_id IS 'Réponse « Pas pour moi » : personne pour qui est l''opération, selon la personne qui valide';
COMMENT ON COLUMN authorized_users.person_id IS 'Personne du foyer représentée par ce compte (validation des opérations)';
COMMENT ON COLUMN authorized_users.review_since IS 'Date à partir de laquelle les dépenses variables de la personne sont à valider (NULL = aucune validation automatique)';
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
ANALYZE operation_reviews;

-- =====================================
-- NOTES D'IMPLÉMENTATION
-- =====================================


-- =====================================
-- 3.5 MONTANTS AU CENTIME
-- =====================================
-- Identique à la migration 20261208230000_money_two_decimals.sql (audit P1-8).
-- Sur une installation neuve, les colonnes de la section 1 sont déjà en numeric(12,2) ;
-- ce bloc met à niveau une base créée avec une version antérieure. Il échoue sans rien
-- modifier si une valeur existante a plus de deux décimales.

DO $$
DECLARE
	v_check record;
	v_count bigint;
BEGIN
	FOR v_check IN
		SELECT * FROM (VALUES
			('accounts', 'current_balance'),
			('app_settings', 'monthly_envelope'),
			('app_settings', 'personal_budget_amount'),
			('app_settings', 'family_variable_budget'),
			('expense_configs', 'amount'),
			('income_configs', 'amount'),
			('paid_items', 'amount'),
			('paid_item_beneficiaries', 'amount'),
			('transfers', 'amount')
		) AS t(table_name, column_name)
	LOOP
		EXECUTE format('SELECT count(*) FROM public.%I WHERE %I <> round(%I, 2)', v_check.table_name, v_check.column_name, v_check.column_name)
			INTO v_count;
		IF v_count > 0 THEN
			RAISE EXCEPTION '%.%: % valeur(s) avec plus de deux décimales, à corriger avant cette migration', v_check.table_name, v_check.column_name, v_count;
		END IF;
	END LOOP;
END;
$$;

ALTER TABLE public.accounts ALTER COLUMN current_balance TYPE numeric(12,2);
ALTER TABLE public.app_settings
	ALTER COLUMN monthly_envelope TYPE numeric(12,2),
	ALTER COLUMN personal_budget_amount TYPE numeric(12,2),
	ALTER COLUMN family_variable_budget TYPE numeric(12,2);
ALTER TABLE public.expense_configs ALTER COLUMN amount TYPE numeric(12,2);
ALTER TABLE public.income_configs ALTER COLUMN amount TYPE numeric(12,2);
ALTER TABLE public.paid_items ALTER COLUMN amount TYPE numeric(12,2);
ALTER TABLE public.paid_item_beneficiaries ALTER COLUMN amount TYPE numeric(12,2);
ALTER TABLE public.transfers ALTER COLUMN amount TYPE numeric(12,2);

-- =====================================
-- 3.6 VALIDATION DES OPÉRATIONS
-- =====================================
-- Identique à la migration 20261220120000_operation_reviews.sql (tables et policies : sections 1
-- et 3). Un utilisateur relié à une personne (authorized_users.person_id) valide les opérations
-- qui la concernent : dépenses variables dont elle est bénéficiaire à partir de review_since,
-- et opérations soumises par un admin (ligne PENDING). Il répond uniquement par la RPC
-- answer_operation_review ; « Pour moi » sur l'opération d'un autre bénéficiaire la lui réaffecte.

-- 1. Réponse de la personne liée au compte connecté (migrations 20261220120000 et 20261220150000).
-- Commentaire obligatoire pour « Pas pour moi » seulement ; « Pas pour moi » peut proposer une
-- personne. Renvoie vrai si la ventilation a été remplacée (« Pour moi » sur l'opération d'un autre).
-- Une base à l'ancien schéma garde sa contrainte de réponse : elle est remplacée ici.
ALTER TABLE public.operation_reviews DROP CONSTRAINT IF EXISTS operation_reviews_answer_check;
ALTER TABLE public.operation_reviews
	ADD CONSTRAINT operation_reviews_answer_check CHECK (
		status = 'PENDING' OR (answered_at IS NOT NULL AND (status = 'MINE' OR comment IS NOT NULL))
	);

DROP FUNCTION IF EXISTS public.answer_operation_review(text, text, text);

CREATE OR REPLACE FUNCTION public.answer_operation_review(
	p_instance_id text,
	p_answer text,
	p_comment text DEFAULT NULL,
	p_suggested_person_id text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
	v_email text := lower(auth.jwt() ->> 'email');
	v_person_id text;
	v_review_since date;
	v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
	v_suggested text := nullif(btrim(coalesce(p_suggested_person_id, '')), '');
	v_item record;
	v_review public.operation_reviews%ROWTYPE;
	v_is_beneficiary boolean;
	v_is_auto boolean;
	v_reassign boolean := false;
BEGIN
	SELECT u.person_id, u.review_since
	INTO v_person_id, v_review_since
	FROM public.authorized_users u
	WHERE lower(u.email) = v_email
		AND u.is_allowed;

	IF v_person_id IS NULL THEN
		RAISE EXCEPTION 'Votre compte n''est relié à aucune personne du foyer' USING ERRCODE = '42501';
	END IF;

	IF p_answer IS NULL OR p_answer NOT IN ('MINE', 'NOT_MINE') THEN
		RAISE EXCEPTION 'Réponse invalide : %', p_answer USING ERRCODE = '22023';
	END IF;

	IF p_answer = 'NOT_MINE' AND v_comment IS NULL THEN
		RAISE EXCEPTION 'Un commentaire est obligatoire pour « Pas pour moi »' USING ERRCODE = '23514';
	END IF;

	IF length(v_comment) > 500 THEN
		RAISE EXCEPTION 'Commentaire trop long (500 caractères au plus)' USING ERRCODE = '23514';
	END IF;

	-- La personne proposée n'a de sens que pour « Pas pour moi », et pas soi-même
	IF p_answer = 'MINE' OR v_suggested = v_person_id THEN
		v_suggested := NULL;
	END IF;
	IF v_suggested IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.people p WHERE p.id = v_suggested) THEN
		RAISE EXCEPTION 'Personne inconnue : %', v_suggested USING ERRCODE = '23503';
	END IF;

	SELECT p.instance_id, p.amount, p.payment_date, p.type, p.is_variable
	INTO v_item
	FROM public.paid_items p
	WHERE p.instance_id = p_instance_id
	FOR UPDATE;

	IF NOT FOUND THEN
		RAISE EXCEPTION 'Opération introuvable : %', p_instance_id USING ERRCODE = 'P0002';
	END IF;

	SELECT * INTO v_review FROM public.operation_reviews r WHERE r.paid_item_instance_id = p_instance_id FOR UPDATE;

	v_is_beneficiary := EXISTS (
		SELECT 1 FROM public.paid_item_beneficiaries b
		WHERE b.paid_item_instance_id = p_instance_id AND b.beneficiary_id = v_person_id
	);

	-- Même règle que isAutoReviewCandidate (services/operationReviews.ts)
	v_is_auto := v_review_since IS NOT NULL
		AND v_is_beneficiary
		AND v_item.is_variable
		AND v_item.type = 'EXPENSE'
		AND v_item.amount > 0
		AND v_item.payment_date >= v_review_since;

	IF v_review.paid_item_instance_id IS NOT NULL THEN
		IF v_review.person_id <> v_person_id THEN
			RAISE EXCEPTION 'Cette opération est soumise à la validation d''une autre personne' USING ERRCODE = '42501';
		END IF;
	ELSIF NOT v_is_auto THEN
		RAISE EXCEPTION 'Cette opération ne vous est pas soumise' USING ERRCODE = '42501';
	END IF;

	-- « Pour moi » sur l'opération d'un autre bénéficiaire : elle devient entièrement la sienne
	IF p_answer = 'MINE' AND NOT v_is_beneficiary AND v_item.amount > 0 THEN
		DELETE FROM public.paid_item_beneficiaries WHERE paid_item_instance_id = p_instance_id;
		INSERT INTO public.paid_item_beneficiaries (paid_item_instance_id, beneficiary_id, amount)
		VALUES (p_instance_id, v_person_id, v_item.amount);
		v_reassign := true;
	END IF;

	INSERT INTO public.operation_reviews AS r (
		paid_item_instance_id, person_id, status, comment, suggested_person_id, answered_at, answered_by, reassigned, resolved_at
	)
	VALUES (
		p_instance_id, v_person_id, p_answer, v_comment, v_suggested, now(), v_email, v_reassign,
		-- « Pour moi » : rien à faire pour l'admin ; « Pas pour moi » : à traiter
		CASE WHEN p_answer = 'MINE' THEN now() END
	)
	ON CONFLICT (paid_item_instance_id) DO UPDATE SET
		status = excluded.status,
		comment = excluded.comment,
		suggested_person_id = excluded.suggested_person_id,
		answered_at = excluded.answered_at,
		answered_by = excluded.answered_by,
		reassigned = r.reassigned OR excluded.reassigned,
		resolved_at = excluded.resolved_at;

	RETURN v_reassign;
END;
$$;

-- 2. Réaffectation d'une opération à une personne (admin) : remplace la ventilation et clôt la
-- validation éventuelle. SECURITY INVOKER : la RLS réserve ces écritures aux admins.
CREATE OR REPLACE FUNCTION public.reassign_paid_item(p_instance_id text, p_person_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
	v_amount numeric;
BEGIN
	IF NOT public.is_admin_user() THEN
		RAISE EXCEPTION 'Seul un administrateur peut réaffecter une opération' USING ERRCODE = '42501';
	END IF;

	SELECT p.amount INTO v_amount FROM public.paid_items p WHERE p.instance_id = p_instance_id FOR UPDATE;
	IF NOT FOUND THEN
		RAISE EXCEPTION 'Opération introuvable : %', p_instance_id USING ERRCODE = 'P0002';
	END IF;
	IF v_amount <= 0 THEN
		RAISE EXCEPTION 'Une échéance non payée (0 €) n''a pas de bénéficiaire' USING ERRCODE = '23514';
	END IF;

	DELETE FROM public.paid_item_beneficiaries WHERE paid_item_instance_id = p_instance_id;
	INSERT INTO public.paid_item_beneficiaries (paid_item_instance_id, beneficiary_id, amount)
	VALUES (p_instance_id, p_person_id, v_amount);

	UPDATE public.operation_reviews
	SET resolved_at = coalesce(resolved_at, now())
	WHERE paid_item_instance_id = p_instance_id AND status <> 'PENDING';
END;
$$;

REVOKE ALL ON FUNCTION public.answer_operation_review(text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reassign_paid_item(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.answer_operation_review(text, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reassign_paid_item(text, text) TO authenticated, service_role;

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

Ce schéma reproduit la production au 2026-12-08 (export du schéma public) et intègre
toutes les migrations jusqu'à 20261220150000_operation_review_answers.sql (archivées dans
supabase/archive/migrations/ depuis 2.27.1). Il a été testé sur PostgreSQL 17 (installation
neuve, puis rejoué une seconde fois). La migration de référence
supabase/migrations/20261221120000_baseline.sql crée le même schéma public, plus le trigger
on_auth_user_login sur auth.users et sa fonction sync_user_on_login(), que ce script ne crée pas.
Hors de ce script : ce trigger et la configuration Auth (provider Google seul, provider Email
désactivé).

Pour les futures modifications, créer une migration horodatée dans
supabase/migrations/, la reporter dans ce fichier et la documenter dans CHANGELOG.md.
Toute nouvelle table doit activer RLS et recevoir les mêmes policies
(lecture : is_allowed_user(), écriture : is_admin_user()).
*/

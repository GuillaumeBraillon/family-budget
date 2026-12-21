-- =====================================================
-- MIGRATION DE RÉFÉRENCE : schéma public de la production au 2026-12-21 (version 2.27.1)
-- =====================================================
--
-- Remplace les onze migrations 20260830113931 à 20261220150000, archivées dans
-- supabase/archive/migrations/ (la première était vide : les migrations seules ne reconstruisaient
-- pas la base, audit P1-4). Ce fichier est un pg_dump 17 (structure seule) du schéma public,
-- remis en ordre de dépendance, puis comparé objet par objet à la production le 2026-12-21 :
-- colonnes, contraintes, index, policies, fonctions (corps compris), triggers, droits et
-- commentaires identiques.
--
-- La production ne l'exécute pas : elle a déjà ce schéma, et ce fichier y est seulement marqué
-- comme appliqué par `supabase migration repair`. Il sert à reconstruire le schéma ailleurs
-- (`supabase db reset` en local, nouveau projet Supabase). Poussé par erreur sur la production,
-- il échouerait dès le premier CREATE TYPE, sans rien avoir modifié avant.
--
-- Supabase fournit ce que ce fichier ne crée pas : les rôles anon, authenticated et service_role,
-- les schémas auth et extensions, le droit USAGE sur public.
--
-- Différence avec startup/database_complete.sql (script d'installation rejouable) : ce fichier
-- crée aussi sync_user_on_login() et son trigger sur auth.users (section 10), présents en
-- production seulement.

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public; -- index de recherche ILIKE (gin_trgm_ops)

-- Privilèges par défaut : aucun droit pour anon sur les objets que postgres créera dans public
-- (Supabase en accorde par défaut). PostgreSQL accorde quand même EXECUTE à PUBLIC sur toute
-- nouvelle fonction : chaque migration qui crée une fonction fait REVOKE ... FROM PUBLIC, anon
-- puis GRANT EXECUTE ... TO authenticated.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;

-- =====================================================
-- 1. Types
-- =====================================================

CREATE TYPE public.account_type AS ENUM (
    'COURANT',
    'EPARGNE',
    'VIREMENT'
);

CREATE TYPE public.period_type AS ENUM (
    'FIXED_DAYS',
    'CALENDAR_WEEKS',
    'CUSTOM_SPLIT'
);

CREATE TYPE public.transaction_type AS ENUM (
    'EXPENSE',
    'INCOME'
);

-- =====================================================
-- 2. Tables et commentaires
-- =====================================================

CREATE TABLE public.accounts (
    id text NOT NULL,
    name text NOT NULL,
    owner_id text NOT NULL,
    current_balance numeric(12,2) DEFAULT 0,
    bank_name text,
    is_joint boolean DEFAULT false,
    type public.account_type NOT NULL
);

CREATE TABLE public.app_settings (
    id text NOT NULL,
    monthly_envelope numeric(12,2) DEFAULT 2000,
    period_value integer DEFAULT 4,
    period_type public.period_type NOT NULL,
    carryover_strategy text DEFAULT 'NEXT_PERIOD'::text NOT NULL,
    operations_sorting text[] DEFAULT '{}'::text[] NOT NULL,
    accounts_sorting text[] DEFAULT '{}'::text[] NOT NULL,
    budget_mode text DEFAULT 'ENVELOPE'::text NOT NULL,
    personal_budget_amount numeric(12,2) DEFAULT 350 NOT NULL,
    family_variable_budget numeric(12,2) DEFAULT 0 NOT NULL,
    CONSTRAINT app_settings_budget_mode_check CHECK ((budget_mode = ANY (ARRAY['ENVELOPE'::text, 'PERSONAL'::text]))),
    CONSTRAINT app_settings_carryover_strategy_check CHECK ((carryover_strategy = ANY (ARRAY['NEXT_PERIOD'::text, 'SPREAD_REMAINING'::text]))),
    CONSTRAINT app_settings_family_variable_budget_check CHECK ((family_variable_budget >= (0)::numeric)),
    CONSTRAINT app_settings_personal_budget_amount_check CHECK ((personal_budget_amount >= (0)::numeric)),
    CONSTRAINT check_period_value_positive CHECK ((period_value > 0))
);

COMMENT ON TABLE public.app_settings IS 'Paramètres globaux de l''application (modes budget, périodes, reports, montants).';

COMMENT ON COLUMN public.app_settings.monthly_envelope IS 'Montant de l''enveloppe globale mensuelle (mode ENVELOPE).';

COMMENT ON COLUMN public.app_settings.period_type IS 'Type de découpage des périodes (enum public.period_type).';

COMMENT ON COLUMN public.app_settings.carryover_strategy IS 'Stratégie de report entre périodes (NEXT_PERIOD|SPREAD_REMAINING).';

COMMENT ON COLUMN public.app_settings.budget_mode IS 'Mode de budget actif (ENVELOPE|ALLOWANCE).';

COMMENT ON COLUMN public.app_settings.personal_budget_amount IS 'Montant mensuel par bénéficiaire (mode ALLOWANCE).';

COMMENT ON COLUMN public.app_settings.family_variable_budget IS 'Budget variable famille mensuel (réparti sur les périodes).';

CREATE TABLE public.authorized_users (
    email text NOT NULL,
    name text,
    added_at timestamp with time zone DEFAULT now(),
    added_by text,
    notes text,
    avatar_url text,
    last_login_at timestamp with time zone,
    is_allowed boolean DEFAULT false NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    person_id text,
    review_since date
);

COMMENT ON TABLE public.authorized_users IS 'Liste des utilisateurs autorisés avec synchronisation automatique depuis Google OAuth';

COMMENT ON COLUMN public.authorized_users.avatar_url IS 'URL de la photo de profil Google';

COMMENT ON COLUMN public.authorized_users.last_login_at IS 'Dernière connexion (mis à jour automatiquement)';

COMMENT ON COLUMN public.authorized_users.person_id IS 'Personne du foyer représentée par ce compte (validation des opérations)';

COMMENT ON COLUMN public.authorized_users.review_since IS 'Date à partir de laquelle les dépenses variables de la personne sont à valider (NULL = aucune validation automatique)';

CREATE TABLE public.categories (
    id text NOT NULL,
    name text NOT NULL,
    type public.transaction_type
);

COMMENT ON TABLE public.categories IS 'Catégories hiérarchiques pour les dépenses/revenus (structure relationnelle via sub_categories)';

CREATE TABLE public.expense_configs (
    id text NOT NULL,
    label text NOT NULL,
    amount numeric(12,2) NOT NULL,
    category text NOT NULL,
    sub_category text,
    beneficiary_id text NOT NULL,
    account_id text NOT NULL,
    day_of_month integer NOT NULL,
    start_month text,
    end_month text,
    is_extra boolean DEFAULT false,
    CONSTRAINT check_amount_positive CHECK ((amount > (0)::numeric)),
    CONSTRAINT check_day_of_month_valid CHECK (((day_of_month >= 1) AND (day_of_month <= 31))),
    CONSTRAINT check_month_format_end CHECK (((end_month IS NULL) OR (end_month ~ '^\d{4}-\d{2}$'::text))),
    CONSTRAINT check_month_format_start CHECK (((start_month IS NULL) OR (start_month ~ '^\d{4}-\d{2}$'::text))),
    CONSTRAINT check_month_order CHECK (((start_month IS NULL) OR (end_month IS NULL) OR (start_month <= end_month)))
);

CREATE TABLE public.income_configs (
    id text NOT NULL,
    label text NOT NULL,
    amount numeric(12,2) NOT NULL,
    account_id text NOT NULL,
    day_of_month integer NOT NULL,
    category text NOT NULL,
    beneficiary_id text NOT NULL,
    sub_category text,
    is_extra boolean DEFAULT false,
    is_salary boolean DEFAULT false,
    start_month text,
    end_month text,
    CONSTRAINT check_amount_positive CHECK ((amount > (0)::numeric)),
    CONSTRAINT check_day_of_month_valid CHECK (((day_of_month >= 1) AND (day_of_month <= 31))),
    CONSTRAINT check_month_format_end CHECK (((end_month IS NULL) OR (end_month ~ '^\d{4}-\d{2}$'::text))),
    CONSTRAINT check_month_format_start CHECK (((start_month IS NULL) OR (start_month ~ '^\d{4}-\d{2}$'::text))),
    CONSTRAINT check_month_order CHECK (((start_month IS NULL) OR (end_month IS NULL) OR (start_month <= end_month)))
);

CREATE TABLE public.operation_reviews (
    paid_item_instance_id text NOT NULL,
    person_id text NOT NULL,
    status text DEFAULT 'PENDING'::text NOT NULL,
    comment text,
    requested_at timestamp with time zone DEFAULT now() NOT NULL,
    requested_by text,
    answered_at timestamp with time zone,
    answered_by text,
    reassigned boolean DEFAULT false NOT NULL,
    resolved_at timestamp with time zone,
    suggested_person_id text,
    CONSTRAINT operation_reviews_answer_check CHECK (((status = 'PENDING'::text) OR ((answered_at IS NOT NULL) AND ((status = 'MINE'::text) OR (comment IS NOT NULL))))),
    CONSTRAINT operation_reviews_comment_check CHECK (((comment IS NULL) OR ((length(btrim(comment)) >= 1) AND (length(btrim(comment)) <= 500)))),
    CONSTRAINT operation_reviews_status_check CHECK ((status = ANY (ARRAY['PENDING'::text, 'MINE'::text, 'NOT_MINE'::text])))
);

COMMENT ON TABLE public.operation_reviews IS 'Validation d''une opération pointée par la personne concernée : PENDING (demandée), MINE (pour elle), NOT_MINE (pas pour elle)';

COMMENT ON COLUMN public.operation_reviews.suggested_person_id IS 'Réponse « Pas pour moi » : personne pour qui est l''opération, selon la personne qui valide';

CREATE TABLE public.paid_item_beneficiaries (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    paid_item_instance_id text NOT NULL,
    beneficiary_id text NOT NULL,
    amount numeric(12,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT paid_item_beneficiaries_amount_check CHECK ((amount > (0)::numeric))
);

CREATE TABLE public.paid_items (
    instance_id text NOT NULL,
    amount numeric(12,2) NOT NULL,
    payment_date date NOT NULL,
    account_id text NOT NULL,
    label text NOT NULL,
    category text NOT NULL,
    sub_category text,
    is_variable boolean DEFAULT false,
    is_extra boolean DEFAULT false,
    is_waiting boolean DEFAULT false,
    comments text,
    is_salary boolean DEFAULT false,
    "position" bigint DEFAULT 0,
    type public.transaction_type,
    is_refund boolean DEFAULT false NOT NULL,
    project_id text
);

CREATE TABLE public.people (
    id text NOT NULL,
    name text NOT NULL,
    is_child boolean DEFAULT false,
    display_order smallint
);

CREATE TABLE public.projects (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    name text NOT NULL,
    is_archived boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.saved_labels (
    id text DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    is_expense boolean DEFAULT true,
    category_id text,
    sub_category_id text,
    account_id text,
    beneficiary_id text,
    is_extra boolean DEFAULT false NOT NULL,
    is_refund boolean DEFAULT false NOT NULL
);

COMMENT ON TABLE public.saved_labels IS 'Libellés pré-enregistrés avec association catégorie/sous-catégorie pour auto-suggestion';

COMMENT ON COLUMN public.saved_labels.category_id IS 'Catégorie suggérée pour auto-complétion (optionnel)';

COMMENT ON COLUMN public.saved_labels.sub_category_id IS 'Sous-catégorie suggérée pour auto-complétion (optionnel)';

COMMENT ON COLUMN public.saved_labels.account_id IS 'Compte suggéré pour auto-complétion (optionnel)';

COMMENT ON COLUMN public.saved_labels.beneficiary_id IS 'Bénéficiaire suggéré pour auto-complétion (optionnel)';

CREATE TABLE public.sub_categories (
    id text DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    category_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

COMMENT ON TABLE public.sub_categories IS 'Sous-catégories relationnelles liées aux catégories principales';

COMMENT ON COLUMN public.sub_categories.id IS 'Identifiant unique de la sous-catégorie';

COMMENT ON COLUMN public.sub_categories.name IS 'Nom de la sous-catégorie';

COMMENT ON COLUMN public.sub_categories.category_id IS 'Référence vers la catégorie parente';

CREATE TABLE public.transfers (
    id text NOT NULL,
    date date NOT NULL,
    label text NOT NULL,
    amount numeric(12,2) NOT NULL,
    source_account_id text NOT NULL,
    destination_account_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    is_interest boolean DEFAULT false,
    CONSTRAINT check_amount_positive CHECK ((amount > (0)::numeric)),
    CONSTRAINT check_no_self_transfer CHECK ((source_account_id <> destination_account_id))
);

COMMENT ON COLUMN public.transfers.is_interest IS 'Indique si le virement est un ajout d''intérêts ou un ajustement exceptionnel (true) ou un virement standard (false)';

-- =====================================================
-- 3. Contraintes (clés primaires, unicité, CHECK, clés étrangères)
-- =====================================================

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.app_settings
    ADD CONSTRAINT app_settings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.authorized_users
    ADD CONSTRAINT authorized_users_pkey PRIMARY KEY (email);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.expense_configs
    ADD CONSTRAINT expense_configs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.income_configs
    ADD CONSTRAINT income_configs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.operation_reviews
    ADD CONSTRAINT operation_reviews_pkey PRIMARY KEY (paid_item_instance_id);

ALTER TABLE ONLY public.paid_item_beneficiaries
    ADD CONSTRAINT paid_item_beneficiaries_pkey PRIMARY KEY (id);

ALTER TABLE public.paid_items
    ADD CONSTRAINT paid_items_amount_range CHECK (((amount >= (0)::numeric) AND (amount <= (1000000)::numeric) AND ((amount > (0)::numeric) OR (NOT is_variable)))) NOT VALID;

ALTER TABLE public.paid_items
    ADD CONSTRAINT paid_items_label_length CHECK (((char_length(btrim(label)) >= 1) AND (char_length(btrim(label)) <= 500))) NOT VALID;

ALTER TABLE ONLY public.paid_items
    ADD CONSTRAINT paid_items_pkey PRIMARY KEY (instance_id);

ALTER TABLE ONLY public.people
    ADD CONSTRAINT people_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.saved_labels
    ADD CONSTRAINT saved_labels_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sub_categories
    ADD CONSTRAINT sub_categories_pkey PRIMARY KEY (id);

ALTER TABLE public.transfers
    ADD CONSTRAINT transfers_amount_max CHECK ((amount <= (1000000)::numeric)) NOT VALID;

ALTER TABLE public.transfers
    ADD CONSTRAINT transfers_label_length CHECK (((char_length(btrim(label)) >= 1) AND (char_length(btrim(label)) <= 500))) NOT VALID;

ALTER TABLE ONLY public.transfers
    ADD CONSTRAINT transfers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.saved_labels
    ADD CONSTRAINT unique_name UNIQUE (name);

ALTER TABLE ONLY public.paid_item_beneficiaries
    ADD CONSTRAINT unique_paid_item_beneficiary UNIQUE (paid_item_instance_id, beneficiary_id);

ALTER TABLE ONLY public.sub_categories
    ADD CONSTRAINT unique_sub_category_per_category UNIQUE (category_id, name);

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.people(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.authorized_users
    ADD CONSTRAINT authorized_users_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.people(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.expense_configs
    ADD CONSTRAINT expense_configs_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.expense_configs
    ADD CONSTRAINT expense_configs_beneficiary_id_fkey FOREIGN KEY (beneficiary_id) REFERENCES public.people(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.income_configs
    ADD CONSTRAINT income_configs_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.income_configs
    ADD CONSTRAINT income_configs_beneficiary_id_fkey FOREIGN KEY (beneficiary_id) REFERENCES public.people(id) ON DELETE RESTRICT NOT VALID;

ALTER TABLE ONLY public.operation_reviews
    ADD CONSTRAINT operation_reviews_paid_item_instance_id_fkey FOREIGN KEY (paid_item_instance_id) REFERENCES public.paid_items(instance_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.operation_reviews
    ADD CONSTRAINT operation_reviews_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.people(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.operation_reviews
    ADD CONSTRAINT operation_reviews_suggested_person_id_fkey FOREIGN KEY (suggested_person_id) REFERENCES public.people(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.paid_item_beneficiaries
    ADD CONSTRAINT paid_item_beneficiaries_beneficiary_id_fkey FOREIGN KEY (beneficiary_id) REFERENCES public.people(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.paid_item_beneficiaries
    ADD CONSTRAINT paid_item_beneficiaries_paid_item_instance_id_fkey FOREIGN KEY (paid_item_instance_id) REFERENCES public.paid_items(instance_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.paid_items
    ADD CONSTRAINT paid_items_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.paid_items
    ADD CONSTRAINT paid_items_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.saved_labels
    ADD CONSTRAINT saved_labels_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.saved_labels
    ADD CONSTRAINT saved_labels_beneficiary_id_fkey FOREIGN KEY (beneficiary_id) REFERENCES public.people(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.saved_labels
    ADD CONSTRAINT saved_labels_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.saved_labels
    ADD CONSTRAINT saved_labels_sub_category_id_fkey FOREIGN KEY (sub_category_id) REFERENCES public.sub_categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.sub_categories
    ADD CONSTRAINT sub_categories_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.transfers
    ADD CONSTRAINT transfers_destination_account_id_fkey FOREIGN KEY (destination_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.transfers
    ADD CONSTRAINT transfers_source_account_id_fkey FOREIGN KEY (source_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

-- =====================================================
-- 4. Index
-- =====================================================

CREATE UNIQUE INDEX authorized_users_person_id_key ON public.authorized_users USING btree (person_id) WHERE (person_id IS NOT NULL);

CREATE INDEX idx_accounts_owner ON public.accounts USING btree (owner_id);

CREATE INDEX idx_authorized_users_allowed ON public.authorized_users USING btree (is_allowed) WHERE (is_allowed = true);

CREATE INDEX idx_expense_configs_account ON public.expense_configs USING btree (account_id);

CREATE INDEX idx_expense_configs_beneficiary ON public.expense_configs USING btree (beneficiary_id);

CREATE INDEX idx_expense_configs_label_trgm ON public.expense_configs USING gin (label public.gin_trgm_ops);

CREATE INDEX idx_income_configs_account ON public.income_configs USING btree (account_id);

CREATE INDEX idx_income_configs_beneficiary ON public.income_configs USING btree (beneficiary_id);

CREATE INDEX idx_income_configs_label_trgm ON public.income_configs USING gin (label public.gin_trgm_ops);

CREATE INDEX idx_operation_reviews_person ON public.operation_reviews USING btree (person_id);

CREATE INDEX idx_operation_reviews_status ON public.operation_reviews USING btree (status);

CREATE INDEX idx_operation_reviews_suggested_person ON public.operation_reviews USING btree (suggested_person_id);

CREATE INDEX idx_paid_item_beneficiaries_beneficiary ON public.paid_item_beneficiaries USING btree (beneficiary_id);

CREATE INDEX idx_paid_item_beneficiaries_instance ON public.paid_item_beneficiaries USING btree (paid_item_instance_id);

CREATE INDEX idx_paid_items_account ON public.paid_items USING btree (account_id);

CREATE INDEX idx_paid_items_date ON public.paid_items USING btree (payment_date DESC);

CREATE INDEX idx_paid_items_label_trgm ON public.paid_items USING gin (label public.gin_trgm_ops);

CREATE INDEX idx_paid_items_position ON public.paid_items USING btree ("position");

CREATE INDEX idx_paid_items_project ON public.paid_items USING btree (project_id);

CREATE INDEX idx_saved_labels_account_id ON public.saved_labels USING btree (account_id);

CREATE INDEX idx_saved_labels_beneficiary_id ON public.saved_labels USING btree (beneficiary_id);

CREATE INDEX idx_saved_labels_category ON public.saved_labels USING btree (category_id);

CREATE INDEX idx_saved_labels_sub_category ON public.saved_labels USING btree (sub_category_id);

CREATE INDEX idx_sub_categories_category_id ON public.sub_categories USING btree (category_id);

CREATE INDEX idx_sub_categories_name ON public.sub_categories USING btree (name);

CREATE INDEX idx_transfers_date ON public.transfers USING btree (date DESC);

CREATE INDEX idx_transfers_dest ON public.transfers USING btree (destination_account_id);

CREATE INDEX idx_transfers_is_interest ON public.transfers USING btree (is_interest) WHERE (is_interest = true);

CREATE INDEX idx_transfers_source ON public.transfers USING btree (source_account_id);

-- =====================================================
-- 5. Fonctions (après les tables : les fonctions SQL sont vérifiées à la création)
-- =====================================================

CREATE FUNCTION public.answer_operation_review(p_instance_id text, p_answer text, p_comment text DEFAULT NULL::text, p_suggested_person_id text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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

CREATE FUNCTION public.apply_account_balance_delta(p_account_id text, p_delta numeric) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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

CREATE FUNCTION public.is_admin_user() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
	SELECT EXISTS (
		SELECT 1
		FROM public.authorized_users u
		WHERE lower(u.email) = lower(auth.jwt() ->> 'email')
			AND u.is_allowed
			AND u.is_admin
	);
$$;

CREATE FUNCTION public.is_allowed_user() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
	SELECT EXISTS (
		SELECT 1
		FROM public.authorized_users u
		WHERE lower(u.email) = lower(auth.jwt() ->> 'email')
			AND u.is_allowed
	);
$$;

CREATE FUNCTION public.paid_item_balance_impact(p_type text, p_amount numeric) RETURNS numeric
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  SELECT CASE WHEN p_type = 'INCOME' THEN COALESCE(p_amount, 0) ELSE -COALESCE(p_amount, 0) END;
$$;

CREATE FUNCTION public.paid_items_sync_account_balance() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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

  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    v_old_impact := public.paid_item_balance_impact(OLD.type::text, OLD.amount);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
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

CREATE FUNCTION public.reassign_paid_item(p_instance_id text, p_person_id text) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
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

CREATE FUNCTION public.set_account_balance(p_account_id text, p_balance numeric) RETURNS numeric
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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

CREATE FUNCTION public.suggest_category_from_label(p_label_name text) RETURNS TABLE(category_id text, category_name text, sub_category_id text, sub_category_name text)
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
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

COMMENT ON FUNCTION public.suggest_category_from_label(p_label_name text) IS 'Suggère catégorie et sous-catégorie à partir d''un libellé enregistré';

CREATE FUNCTION public.sync_user_on_login() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  -- Insérer ou mettre à jour l'utilisateur dans authorized_users
  INSERT INTO public.authorized_users (email, name, avatar_url, last_login_at)
  VALUES (
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    NOW()
  )
  ON CONFLICT (email) DO UPDATE SET
    name = COALESCE(EXCLUDED.name, authorized_users.name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, authorized_users.avatar_url),
    last_login_at = NOW();
  
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.touch_authorized_user_login(p_name text, p_avatar_url text) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
	UPDATE public.authorized_users
	SET last_login_at = now(),
		name = COALESCE(p_name, name),
		avatar_url = COALESCE(p_avatar_url, avatar_url)
	WHERE lower(email) = lower(auth.jwt() ->> 'email')
		AND is_allowed;
$$;

CREATE FUNCTION public.transfers_check_savings_pivot() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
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

CREATE FUNCTION public.transfers_sync_account_balance() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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

  -- Annuler l'ancien virement
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM public.apply_account_balance_delta(OLD.source_account_id, OLD.amount);
    PERFORM public.apply_account_balance_delta(OLD.destination_account_id, -OLD.amount);
  END IF;

  -- Appliquer le nouveau virement
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM public.apply_account_balance_delta(NEW.source_account_id, -NEW.amount);
    PERFORM public.apply_account_balance_delta(NEW.destination_account_id, NEW.amount);
  END IF;

  RETURN NULL;
END;
$$;

CREATE FUNCTION public.upsert_category_with_sub_categories(p_id text, p_name text, p_type text, p_sub_categories jsonb) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
DECLARE
	v_ids text[];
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

	INSERT INTO public.categories (id, name, type)
	VALUES (p_id, btrim(p_name), p_type::public.transaction_type)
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
END;
$$;

CREATE FUNCTION public.upsert_paid_item_atomic(p_instance_id text, p_amount numeric, p_payment_date date, p_account_id text, p_label text, p_category text, p_sub_category text, p_type public.transaction_type, p_is_variable boolean, p_is_waiting boolean, p_is_extra boolean, p_is_refund boolean, p_is_salary boolean, p_comments text, p_beneficiary_amounts jsonb DEFAULT NULL::jsonb, p_project_id text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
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

-- =====================================================
-- 6. Triggers du schéma public
-- =====================================================

CREATE TRIGGER trg_paid_items_sync_account_balance AFTER INSERT OR DELETE OR UPDATE ON public.paid_items FOR EACH ROW EXECUTE FUNCTION public.paid_items_sync_account_balance();

CREATE TRIGGER trg_transfers_check_savings_pivot BEFORE INSERT OR UPDATE ON public.transfers FOR EACH ROW EXECUTE FUNCTION public.transfers_check_savings_pivot();

CREATE TRIGGER trg_transfers_sync_account_balance AFTER INSERT OR DELETE OR UPDATE ON public.transfers FOR EACH ROW EXECUTE FUNCTION public.transfers_sync_account_balance();

-- =====================================================
-- 7. Row Level Security
-- =====================================================

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.authorized_users ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.expense_configs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.income_configs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.operation_reviews ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.paid_item_beneficiaries ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.paid_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.saved_labels ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.sub_categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.transfers ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 8. Policies
-- =====================================================

CREATE POLICY "Ajout admins" ON public.accounts FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.app_settings FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.categories FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.expense_configs FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.income_configs FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.operation_reviews FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.paid_item_beneficiaries FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.paid_items FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.people FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.projects FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.saved_labels FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.sub_categories FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout admins" ON public.transfers FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Ajout par un admin" ON public.authorized_users FOR INSERT TO authenticated WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Demande d'acces pour soi" ON public.authorized_users FOR INSERT TO authenticated WITH CHECK (((lower(email) = lower((auth.jwt() ->> 'email'::text))) AND (is_allowed = false) AND (is_admin = false) AND (person_id IS NULL) AND (review_since IS NULL)));

CREATE POLICY "Lecture de sa ligne ou admin" ON public.authorized_users FOR SELECT TO authenticated USING (((lower(email) = lower((auth.jwt() ->> 'email'::text))) OR ( SELECT public.is_admin_user() AS is_admin_user)));

CREATE POLICY "Lecture utilisateurs autorises" ON public.accounts FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.app_settings FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.categories FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.expense_configs FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.income_configs FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.operation_reviews FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.paid_item_beneficiaries FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.paid_items FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.people FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.projects FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.saved_labels FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.sub_categories FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Lecture utilisateurs autorises" ON public.transfers FOR SELECT TO authenticated USING (( SELECT public.is_allowed_user() AS is_allowed_user));

CREATE POLICY "Modification admins" ON public.accounts FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.app_settings FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.categories FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.expense_configs FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.income_configs FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.operation_reviews FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.paid_item_beneficiaries FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.paid_items FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.people FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.projects FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.saved_labels FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.sub_categories FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification admins" ON public.transfers FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Modification par un admin" ON public.authorized_users FOR UPDATE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user)) WITH CHECK (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.accounts FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.app_settings FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.categories FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.expense_configs FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.income_configs FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.operation_reviews FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.paid_item_beneficiaries FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.paid_items FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.people FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.projects FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.saved_labels FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.sub_categories FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression admins" ON public.transfers FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

CREATE POLICY "Suppression par un admin" ON public.authorized_users FOR DELETE TO authenticated USING (( SELECT public.is_admin_user() AS is_admin_user));

-- =====================================================
-- 9. Droits (posés explicitement : ne dépendent pas des privilèges par défaut)
-- =====================================================
-- anon n'a aucun droit ; authenticated passe par la RLS ; la colonne accounts.current_balance
-- n'est modifiable que par les triggers et set_account_balance (pas de GRANT UPDATE).

REVOKE ALL ON TABLE public.accounts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE public.accounts TO authenticated;
GRANT UPDATE (id, name, owner_id, bank_name, is_joint, type) ON TABLE public.accounts TO authenticated;
GRANT ALL ON TABLE public.accounts TO service_role;
REVOKE ALL ON TABLE public.app_settings FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.app_settings TO authenticated;
GRANT ALL ON TABLE public.app_settings TO service_role;
REVOKE ALL ON TABLE public.authorized_users FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.authorized_users TO authenticated;
GRANT ALL ON TABLE public.authorized_users TO service_role;
REVOKE ALL ON TABLE public.categories FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.categories TO authenticated;
GRANT ALL ON TABLE public.categories TO service_role;
REVOKE ALL ON TABLE public.expense_configs FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.expense_configs TO authenticated;
GRANT ALL ON TABLE public.expense_configs TO service_role;
REVOKE ALL ON TABLE public.income_configs FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.income_configs TO authenticated;
GRANT ALL ON TABLE public.income_configs TO service_role;
REVOKE ALL ON TABLE public.operation_reviews FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.operation_reviews TO authenticated;
GRANT ALL ON TABLE public.operation_reviews TO service_role;
REVOKE ALL ON TABLE public.paid_item_beneficiaries FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.paid_item_beneficiaries TO authenticated;
GRANT ALL ON TABLE public.paid_item_beneficiaries TO service_role;
REVOKE ALL ON TABLE public.paid_items FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.paid_items TO authenticated;
GRANT ALL ON TABLE public.paid_items TO service_role;
REVOKE ALL ON TABLE public.people FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.people TO authenticated;
GRANT ALL ON TABLE public.people TO service_role;
REVOKE ALL ON TABLE public.projects FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.projects TO authenticated;
GRANT ALL ON TABLE public.projects TO service_role;
REVOKE ALL ON TABLE public.saved_labels FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.saved_labels TO authenticated;
GRANT ALL ON TABLE public.saved_labels TO service_role;
REVOKE ALL ON TABLE public.sub_categories FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.sub_categories TO authenticated;
GRANT ALL ON TABLE public.sub_categories TO service_role;
REVOKE ALL ON TABLE public.transfers FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON TABLE public.transfers TO authenticated;
GRANT ALL ON TABLE public.transfers TO service_role;
REVOKE ALL ON FUNCTION public.answer_operation_review(p_instance_id text, p_answer text, p_comment text, p_suggested_person_id text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.answer_operation_review(p_instance_id text, p_answer text, p_comment text, p_suggested_person_id text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.apply_account_balance_delta(p_account_id text, p_delta numeric) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.apply_account_balance_delta(p_account_id text, p_delta numeric) TO service_role;
REVOKE ALL ON FUNCTION public.is_admin_user() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_user() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.is_allowed_user() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_allowed_user() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.paid_item_balance_impact(p_type text, p_amount numeric) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.paid_item_balance_impact(p_type text, p_amount numeric) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.paid_items_sync_account_balance() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.paid_items_sync_account_balance() TO service_role;
REVOKE ALL ON FUNCTION public.reassign_paid_item(p_instance_id text, p_person_id text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reassign_paid_item(p_instance_id text, p_person_id text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.set_account_balance(p_account_id text, p_balance numeric) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_account_balance(p_account_id text, p_balance numeric) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.suggest_category_from_label(p_label_name text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.suggest_category_from_label(p_label_name text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.sync_user_on_login() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_user_on_login() TO service_role;
REVOKE ALL ON FUNCTION public.touch_authorized_user_login(p_name text, p_avatar_url text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.touch_authorized_user_login(p_name text, p_avatar_url text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.transfers_check_savings_pivot() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.transfers_check_savings_pivot() TO service_role;
REVOKE ALL ON FUNCTION public.transfers_sync_account_balance() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.transfers_sync_account_balance() TO service_role;
REVOKE ALL ON FUNCTION public.upsert_category_with_sub_categories(p_id text, p_name text, p_type text, p_sub_categories jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.upsert_category_with_sub_categories(p_id text, p_name text, p_type text, p_sub_categories jsonb) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.upsert_paid_item_atomic(p_instance_id text, p_amount numeric, p_payment_date date, p_account_id text, p_label text, p_category text, p_sub_category text, p_type public.transaction_type, p_is_variable boolean, p_is_waiting boolean, p_is_extra boolean, p_is_refund boolean, p_is_salary boolean, p_comments text, p_beneficiary_amounts jsonb, p_project_id text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.upsert_paid_item_atomic(p_instance_id text, p_amount numeric, p_payment_date date, p_account_id text, p_label text, p_category text, p_sub_category text, p_type public.transaction_type, p_is_variable boolean, p_is_waiting boolean, p_is_extra boolean, p_is_refund boolean, p_is_salary boolean, p_comments text, p_beneficiary_amounts jsonb, p_project_id text) TO authenticated, service_role;

-- =====================================================
-- 10. Trigger sur auth.users (production seulement, absent de startup/database_complete.sql)
-- =====================================================
-- À chaque connexion, sync_user_on_login() crée ou met à jour la ligne authorized_users de
-- l'utilisateur (une nouvelle ligne n'est pas approuvée : is_allowed vaut false par défaut). Fait
-- doublon avec useAuthorization et touch_authorized_user_login ; conservé (risque accepté de l'audit).
CREATE TRIGGER on_auth_user_login AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW WHEN (NEW.last_sign_in_at IS NOT NULL) EXECUTE FUNCTION public.sync_user_on_login();

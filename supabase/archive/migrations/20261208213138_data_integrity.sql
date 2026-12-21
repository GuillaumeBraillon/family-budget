-- =====================================================
-- Intégrité des données (audit 2026-12-08, P1-4, P1-5 et P1-6)
-- =====================================================
--
-- 1. Catégorie et sous-catégories enregistrées en une seule transaction (P1-5).
-- 2. Plus aucune suppression en cascade de l'historique financier (P1-6).
-- 3. Fonctions présentes en production mais absentes du dépôt : suppression de celles
--    qui ne servent pas, durcissement des autres (P1-4).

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
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;

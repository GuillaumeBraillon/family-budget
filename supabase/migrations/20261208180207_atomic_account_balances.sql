-- =====================================================
-- Soldes des comptes : ajustement atomique côté base
-- Audit 2026-12-08, points P0-3 et P0-4
-- =====================================================
--
-- Avant cette migration, le navigateur calculait le nouveau solde à partir de
-- son état local, réécrivait la ligne entière du compte, puis enregistrait
-- l'opération dans une seconde requête, sans transaction :
--   - deux onglets / utilisateurs / clics rapprochés s'écrasaient (mise à jour perdue) ;
--   - une erreur entre les deux requêtes laissait un solde modifié sans opération.
--
-- Après cette migration :
--   - des triggers sur paid_items et transfers ajustent accounts.current_balance
--     dans la MÊME transaction que l'écriture de l'opération, à partir des
--     anciennes valeurs lues en base (OLD) et des nouvelles (NEW) ;
--   - l'ajustement est un UPDATE relatif (current_balance + delta), sans
--     lecture préalable côté client : aucune mise à jour perdue ;
--   - le client ne peut plus écrire current_balance directement (droit de
--     colonne retiré) ; la régularisation manuelle passe par la RPC
--     set_account_balance, réservée aux administrateurs.
--
-- Règles métier (identiques à l'ancien code client hooks/budget/useBudgetBalances.ts) :
--   - paid_items (opérations récurrentes pointées et variables), quel que soit is_waiting :
--     EXPENSE → solde - montant, INCOME → solde + montant, sur account_id ;
--   - transfers : source - montant, destination + montant ;
--   - modification : annulation de l'ancien impact puis application du nouveau ;
--   - suppression en cascade (suppression d'un compte ou d'une personne) :
--     aucun ajustement, comme auparavant.
--
-- ⚠️ Ordre de déploiement : appliquer cette migration AVANT de déployer le
-- client 2.16.0. Un ancien client encore ouvert ne peut plus écrire le solde
-- (erreur ignorée par son code) : seul le trigger ajuste, il n'y a donc pas de
-- double comptage.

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

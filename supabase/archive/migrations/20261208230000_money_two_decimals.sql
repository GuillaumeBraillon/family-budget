-- =====================================================
-- Montants en numeric(12,2) (audit 2026-12-08, P1-8)
-- =====================================================
--
-- Jusqu'ici les montants étaient des `numeric` sans échelle : la base acceptait 12.3456 et
-- conservait les résidus des anciens calculs en flottants du navigateur. Depuis 2.18.0, le
-- client arrondit chaque montant au centime avant écriture ; la base l'impose désormais aussi.
-- numeric(12,2) : jusqu'à 9 999 999 999,99 €, deux décimales exactes.
--
-- Garde-fou : la migration échoue, sans rien modifier, si une valeur existante a plus de deux
-- décimales (le changement de type l'arrondirait silencieusement). Vérifié en production le
-- 2026-12-08 : aucune valeur concernée après régularisation d'un solde.
--
-- Les fonctions et triggers (upsert_paid_item_atomic, apply_account_balance_delta…) gardent des
-- paramètres `numeric` : la valeur est arrondie au centime à l'affectation dans la colonne.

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

-- =====================================================
-- Renommage d'une catégorie : reporter le nouveau nom sur l'historique (audit I12)
-- =====================================================
-- paid_items, expense_configs et income_configs enregistrent le NOM de la catégorie et de la
-- sous-catégorie, pas leur identifiant. Renommer une catégorie ne changeait que la table
-- categories : les anciennes opérations et les règles gardaient l'ancien nom.
--
-- Désormais upsert_category_with_sub_categories reporte les renommages dans la même transaction.
-- saved_labels référence les identifiants : rien à y changer.
--
-- Deux renommages sont refusés, car le report les rendrait irréversibles ou fausserait les calculs :
--   - vers le nom d'une autre catégorie du même type (les deux historiques seraient fusionnés) ;
--   - depuis « Virement Interne » (catégorie) ou « Intérêts » (sous-catégorie), noms que
--     l'application reconnaît pour les exclure des budgets (isBudgetExcluded, financeUtils.ts).
--
-- Même signature : compatible avec la version du client déjà déployée. Aucune donnée modifiée
-- à l'application de la migration.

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

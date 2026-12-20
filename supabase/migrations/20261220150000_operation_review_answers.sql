-- Validation des opérations : réponses simplifiées (2.25.0)
--
-- Complète 20261220120000_operation_reviews.sql :
--   - le commentaire n'est obligatoire que pour « Pas pour moi » (facultatif pour « Pour moi ») ;
--   - « Pas pour moi » peut indiquer pour qui est l'opération (operation_reviews.suggested_person_id) :
--     l'admin la réaffecte ensuite en un clic. Rien n'est modifié automatiquement.
--
-- À appliquer AVANT de déployer le front 2.25.0 (il lit suggested_person_id). Rejouable.

-- 1. Personne proposée par la réponse « Pas pour moi »
ALTER TABLE public.operation_reviews ADD COLUMN IF NOT EXISTS suggested_person_id text;
ALTER TABLE public.operation_reviews DROP CONSTRAINT IF EXISTS operation_reviews_suggested_person_id_fkey;
ALTER TABLE public.operation_reviews
	ADD CONSTRAINT operation_reviews_suggested_person_id_fkey FOREIGN KEY (suggested_person_id) REFERENCES public.people(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_operation_reviews_suggested_person ON public.operation_reviews(suggested_person_id);

COMMENT ON COLUMN public.operation_reviews.suggested_person_id IS 'Réponse « Pas pour moi » : personne pour qui est l''opération, selon la personne qui valide';

-- 2. Commentaire obligatoire seulement pour « Pas pour moi »
ALTER TABLE public.operation_reviews DROP CONSTRAINT IF EXISTS operation_reviews_answer_check;
ALTER TABLE public.operation_reviews
	ADD CONSTRAINT operation_reviews_answer_check CHECK (
		status = 'PENDING' OR (answered_at IS NOT NULL AND (status = 'MINE' OR comment IS NOT NULL))
	);

-- 3. RPC de réponse : nouvel argument facultatif (l'ancienne signature est remplacée)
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

REVOKE ALL ON FUNCTION public.answer_operation_review(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.answer_operation_review(text, text, text, text) TO authenticated, service_role;

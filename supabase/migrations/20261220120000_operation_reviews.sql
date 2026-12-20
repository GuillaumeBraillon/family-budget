-- Validation des opérations par la personne concernée (2.25.0)
--
-- Un utilisateur approuvé (non admin) peut être relié à une personne du foyer
-- (authorized_users.person_id). Il valide alors, dans la vue « À valider », les opérations qui le
-- concernent : « Pour moi » ou « Pas pour moi », avec un commentaire obligatoire.
--
-- Opérations à valider :
--   - automatiquement : les dépenses variables pointées dont la personne est bénéficiaire, à
--     partir de authorized_users.review_since (NULL = pas de validation automatique) ;
--   - sur demande d'un admin : n'importe quelle opération pointée (ligne PENDING dans
--     operation_reviews), par exemple une dépense affectée à la famille en cas de doute.
--
-- Réponse « Pour moi » sur une opération dont la personne n'est pas bénéficiaire : la ventilation
-- est remplacée par la personne seule (montant entier), dans la même transaction. Aucun solde ne
-- change (les soldes ne dépendent pas des bénéficiaires). Réponse « Pas pour moi » : rien n'est
-- modifié, l'admin réaffecte l'opération (RPC reassign_paid_item) ou marque la réponse traitée.
--
-- La personne reste en lecture seule sur les tables métier : elle ne répond que par la RPC
-- answer_operation_review (SECURITY DEFINER), qui vérifie que l'opération lui est soumise.
--
-- À appliquer AVANT de déployer le front 2.25.0 : il lit operation_reviews et les nouvelles
-- colonnes de authorized_users au démarrage, et ne se charge pas sans elles. Rejouable.

-- 1. Personne liée à un utilisateur et début des validations automatiques
ALTER TABLE public.authorized_users ADD COLUMN IF NOT EXISTS person_id text;
ALTER TABLE public.authorized_users ADD COLUMN IF NOT EXISTS review_since date;

ALTER TABLE public.authorized_users DROP CONSTRAINT IF EXISTS authorized_users_person_id_fkey;
ALTER TABLE public.authorized_users
	ADD CONSTRAINT authorized_users_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.people(id) ON DELETE SET NULL;

-- Une personne est reliée à un seul compte
CREATE UNIQUE INDEX IF NOT EXISTS authorized_users_person_id_key ON public.authorized_users(person_id) WHERE person_id IS NOT NULL;

COMMENT ON COLUMN public.authorized_users.person_id IS 'Personne du foyer représentée par ce compte (validation des opérations)';
COMMENT ON COLUMN public.authorized_users.review_since IS 'Date à partir de laquelle les dépenses variables de la personne sont à valider (NULL = aucune validation automatique)';

-- Une demande d'accès ne peut pas se relier elle-même à une personne : seul un admin le fait
DROP POLICY IF EXISTS "Demande d'acces pour soi" ON public.authorized_users;
CREATE POLICY "Demande d'acces pour soi" ON public.authorized_users
	FOR INSERT TO authenticated
	WITH CHECK (
		lower(email) = lower(auth.jwt() ->> 'email')
		AND is_allowed = false
		AND is_admin = false
		AND person_id IS NULL
		AND review_since IS NULL
	);

-- 2. Table des validations (une par opération pointée)
CREATE TABLE IF NOT EXISTS public.operation_reviews (
	paid_item_instance_id text PRIMARY KEY
		CONSTRAINT operation_reviews_paid_item_instance_id_fkey REFERENCES public.paid_items(instance_id) ON DELETE CASCADE,
	person_id text NOT NULL
		CONSTRAINT operation_reviews_person_id_fkey REFERENCES public.people(id) ON DELETE RESTRICT,
	status text DEFAULT 'PENDING' NOT NULL
		CONSTRAINT operation_reviews_status_check CHECK (status IN ('PENDING', 'MINE', 'NOT_MINE')),
	comment text,
	requested_at timestamptz DEFAULT now() NOT NULL,
	requested_by text,
	answered_at timestamptz,
	answered_by text,
	reassigned boolean DEFAULT false NOT NULL,
	resolved_at timestamptz,
	CONSTRAINT operation_reviews_comment_check CHECK (
		comment IS NULL OR length(btrim(comment)) BETWEEN 1 AND 500
	),
	CONSTRAINT operation_reviews_answer_check CHECK (
		status = 'PENDING' OR (comment IS NOT NULL AND answered_at IS NOT NULL)
	)
);

CREATE INDEX IF NOT EXISTS idx_operation_reviews_person ON public.operation_reviews(person_id);
CREATE INDEX IF NOT EXISTS idx_operation_reviews_status ON public.operation_reviews(status);

COMMENT ON TABLE public.operation_reviews IS 'Validation d''une opération pointée par la personne concernée : PENDING (demandée), MINE (pour elle), NOT_MINE (pas pour elle)';

-- 3. RLS : mêmes règles que les autres tables métier (réponses via la RPC ci-dessous)
ALTER TABLE public.operation_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lecture utilisateurs autorises" ON public.operation_reviews;
DROP POLICY IF EXISTS "Ajout admins" ON public.operation_reviews;
DROP POLICY IF EXISTS "Modification admins" ON public.operation_reviews;
DROP POLICY IF EXISTS "Suppression admins" ON public.operation_reviews;

CREATE POLICY "Lecture utilisateurs autorises" ON public.operation_reviews
	FOR SELECT TO authenticated USING ((SELECT public.is_allowed_user()));
CREATE POLICY "Ajout admins" ON public.operation_reviews
	FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin_user()));
CREATE POLICY "Modification admins" ON public.operation_reviews
	FOR UPDATE TO authenticated USING ((SELECT public.is_admin_user())) WITH CHECK ((SELECT public.is_admin_user()));
CREATE POLICY "Suppression admins" ON public.operation_reviews
	FOR DELETE TO authenticated USING ((SELECT public.is_admin_user()));

REVOKE ALL ON public.operation_reviews FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.operation_reviews TO authenticated;
GRANT ALL ON public.operation_reviews TO service_role;

-- 4. Réponse de la personne liée au compte connecté
-- Renvoie vrai si la ventilation a été remplacée (« Pour moi » sur une opération d'un autre bénéficiaire).
CREATE OR REPLACE FUNCTION public.answer_operation_review(p_instance_id text, p_answer text, p_comment text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
	v_email text := lower(auth.jwt() ->> 'email');
	v_person_id text;
	v_review_since date;
	v_comment text := btrim(coalesce(p_comment, ''));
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

	IF length(v_comment) = 0 OR length(v_comment) > 500 THEN
		RAISE EXCEPTION 'Le commentaire est obligatoire (500 caractères au plus)' USING ERRCODE = '23514';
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
		paid_item_instance_id, person_id, status, comment, answered_at, answered_by, reassigned, resolved_at
	)
	VALUES (
		p_instance_id, v_person_id, p_answer, v_comment, now(), v_email, v_reassign,
		-- « Pour moi » : rien à faire pour l'admin ; « Pas pour moi » : à traiter
		CASE WHEN p_answer = 'MINE' THEN now() END
	)
	ON CONFLICT (paid_item_instance_id) DO UPDATE SET
		status = excluded.status,
		comment = excluded.comment,
		answered_at = excluded.answered_at,
		answered_by = excluded.answered_by,
		reassigned = r.reassigned OR excluded.reassigned,
		resolved_at = excluded.resolved_at;

	RETURN v_reassign;
END;
$$;

-- 5. Réaffectation d'une opération à une personne (admin) : remplace la ventilation et clôt la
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

REVOKE ALL ON FUNCTION public.answer_operation_review(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reassign_paid_item(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.answer_operation_review(text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reassign_paid_item(text, text) TO authenticated, service_role;

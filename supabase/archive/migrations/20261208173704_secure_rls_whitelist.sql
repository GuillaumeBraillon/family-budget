-- =====================================================
-- Sécurité : application de la whitelist et du rôle admin en base (RLS)
-- Audit 2026-12-08, points P0-1 et P0-2
-- =====================================================
--
-- Avant cette migration, chaque table avait une seule policy
-- "Enable all for authenticated users" (auth.role() = 'authenticated') :
-- tout compte connecté pouvait lire et modifier toutes les données, et
-- se donner lui-même is_allowed / is_admin dans authorized_users.
--
-- Après cette migration :
--   - lecture des tables métier : utilisateurs approuvés (is_allowed) ;
--   - écriture des tables métier : administrateurs approuvés (is_allowed + is_admin) ;
--   - authorized_users : chacun lit sa propre ligne et peut créer sa demande
--     d'accès (is_allowed = false, is_admin = false) ; seuls les admins lisent
--     toutes les lignes, approuvent, modifient et suppriment ;
--   - mise à jour de last_login_at / name / avatar_url via la RPC
--     touch_authorized_user_login (aucune autre colonne modifiable par l'utilisateur) ;
--   - aucun accès pour le rôle anon.
--
-- Prérequis : au moins une ligne authorized_users avec is_allowed = true ET
-- is_admin = true, sinon plus personne ne peut écrire depuis l'application.
-- Vérification :
--   SELECT email FROM public.authorized_users WHERE is_allowed AND is_admin;

-- 1. Colonne is_admin (déjà présente en production, absente du bootstrap historique)
ALTER TABLE public.authorized_users
	ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

-- 2. Fonctions d'autorisation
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

-- 3. Suppression de toutes les policies existantes des 13 tables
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

-- 4. Tables métier : lecture = utilisateur approuvé, écriture = admin approuvé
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

-- 5. authorized_users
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

-- 6. Droits : aucun accès anonyme
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

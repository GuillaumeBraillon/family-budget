-- =====================================================
-- Soldes : opérations en attente et intérêts (audit V2 et V3)
-- =====================================================
-- accounts.current_balance est le solde RÉEL du compte :
--   - une opération en attente (is_waiting) ne le modifie plus ; elle s'applique quand elle passe
--     à « réel ». L'écran Soldes ajoute déjà les opérations en attente au solde enregistré pour
--     afficher le solde prévisionnel : elles y étaient comptées deux fois ;
--   - un virement d'intérêts ou d'ajustement (is_interest) crédite le compte de destination sans
--     débiter le compte source : l'argent vient de la banque. source_account_id reste renseigné
--     (colonne obligatoire, règle pivot) mais n'a pas d'effet sur le solde.
--
-- Les lignes de ce genre déjà enregistrées ont modifié les soldes selon l'ancienne règle. La
-- migration s'arrête s'il en existe, au lieu de corriger des soldes peut-être régularisés à la
-- main (aucune en production au 2026-12-23). Aucun solde n'est modifié.

-- Transaction explicite : la CLI Supabase n'en ouvre pas, et LOCK TABLE en a besoin.
BEGIN;

LOCK TABLE public.paid_items, public.transfers IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.paid_items WHERE is_waiting) OR EXISTS (SELECT 1 FROM public.transfers WHERE is_interest) THEN
    RAISE EXCEPTION 'Des opérations en attente ou des virements d''intérêts existent : régulariser les soldes avant cette migration';
  END IF;
END;
$$;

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

REVOKE ALL ON FUNCTION public.paid_items_sync_account_balance() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.transfers_sync_account_balance() FROM PUBLIC, anon, authenticated;

COMMIT;

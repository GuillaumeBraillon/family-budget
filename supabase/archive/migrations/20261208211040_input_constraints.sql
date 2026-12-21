-- =====================================================
-- Contraintes de saisie et index (audit 2026-12-08, P3-13 et P3-16)
-- =====================================================
--
-- Jusqu'ici, ces règles n'existaient que dans le navigateur. Elles sont désormais garanties
-- par la base, même pour une écriture faite directement via l'API.
--
-- Les contraintes CHECK sont ajoutées en NOT VALID : elles s'appliquent à toute nouvelle
-- écriture, sans rejeter l'historique existant. Pour vérifier l'historique plus tard :
--   ALTER TABLE public.paid_items VALIDATE CONSTRAINT paid_items_amount_range;
-- (échoue en listant la première ligne non conforme, sans rien modifier).

-- 1. Montants : strictement positifs, plafonnés à 1 000 000 € (MAX_OPERATION_AMOUNT côté client)
ALTER TABLE public.paid_items DROP CONSTRAINT IF EXISTS paid_items_amount_range;
ALTER TABLE public.paid_items
	ADD CONSTRAINT paid_items_amount_range CHECK (amount > 0 AND amount <= 1000000) NOT VALID;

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

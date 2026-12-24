-- =====================================================
-- Ordre manuel des virements séparé de celui des comptes (audit M15)
-- =====================================================
-- La vue Comptes (virements) et Réglages > Comptes rangeaient leur ordre manuel dans la même colonne,
-- accounts_sorting. Les virements passent dans transfers_sorting, dans le même ordre ; les
-- identifiants qui n'existent plus et les doublons sont retirés.
--
-- À appliquer AVANT le déploiement : le client lit la nouvelle colonne au chargement. L'ancien client
-- continue de fonctionner (il ignore la colonne). Aucun solde ni aucune opération n'est modifié.

BEGIN;

ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS transfers_sorting text[] DEFAULT '{}' NOT NULL;

UPDATE public.app_settings AS s
SET
  transfers_sorting = ARRAY(
    SELECT o.id
    FROM unnest(s.accounts_sorting) WITH ORDINALITY AS o(id, rang)
    WHERE EXISTS (SELECT 1 FROM public.transfers t WHERE t.id = o.id)
       OR EXISTS (SELECT 1 FROM public.paid_items p WHERE p.instance_id = o.id)
    GROUP BY o.id
    ORDER BY min(o.rang)
  ),
  accounts_sorting = ARRAY(
    SELECT o.id
    FROM unnest(s.accounts_sorting) WITH ORDINALITY AS o(id, rang)
    WHERE EXISTS (SELECT 1 FROM public.accounts a WHERE a.id = o.id)
    GROUP BY o.id
    ORDER BY min(o.rang)
  )
-- Rejouable : ne touche plus à l'ordre une fois la séparation faite
WHERE s.transfers_sorting = '{}';

COMMENT ON COLUMN public.app_settings.transfers_sorting IS 'Ordre manuel de la vue Comptes (virements et opérations directes sur épargne)';

COMMIT;

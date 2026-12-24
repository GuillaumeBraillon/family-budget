-- =====================================================
-- Droits de table du rôle authenticated réduits au nécessaire (audit M14)
-- =====================================================
-- authenticated gardait TRUNCATE, REFERENCES, TRIGGER et MAINTAIN, accordés par défaut par Supabase.
-- La RLS ne couvre pas ces droits. L'API ne permet pas de s'en servir : c'est du durcissement.
--
-- SELECT, INSERT, UPDATE et DELETE ne changent pas (la RLS décide ligne par ligne), ni le droit
-- UPDATE colonne par colonne sur accounts. Aucune donnée modifiée.

REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON ALL TABLES IN SCHEMA public FROM authenticated;

-- Tables créées plus tard par postgres dans public
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES FROM authenticated;

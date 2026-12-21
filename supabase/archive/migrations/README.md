# Migrations archivées

Les onze migrations appliquées à la production du 2026-08-30 au 2026-12-20. Depuis 2.27.1, elles sont remplacées par la migration de référence [`../../migrations/20261221120000_baseline.sql`](../../migrations/20261221120000_baseline.sql), qui crée d'un coup le schéma qu'elles produisaient. La première, `20260830113931_remote_schema.sql`, était vide : la suite seule ne reconstruisait pas la base.

La CLI Supabase ne lit que `supabase/migrations/` : ces fichiers ne sont plus exécutés. Ils restent ici parce que le code, les tests, le CHANGELOG et `startup/database_complete.sql` les citent par leur nom pour expliquer une règle (soldes, RLS, contraintes de saisie…).

Ne pas les remettre dans `supabase/migrations/` : la production les a retirés de son historique (`supabase migration repair --status reverted`).

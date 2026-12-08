/**
 * Nettoie `operations_sorting` avant écriture :
 * - retire les anciens IDs de config récurrente (legacy : `c2`, `c3`…) ;
 * - conserve les instanceId (ex. `c2-2026-06`) et les IDs de transactions variables ;
 * - déduplique en préservant l'ordre (première occurrence conservée).
 */
export const sanitizeOperationsSorting = (sorting: string[], recurringConfigIds: ReadonlySet<string>): string[] => {
  const seen = new Set<string>();
  return sorting.filter((id) => {
    if (recurringConfigIds.has(id)) return false;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

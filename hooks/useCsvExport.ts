/**
 * @file Hook réutilisable pour l'export CSV
 * @description Fournit une fonction générique pour générer et télécharger des fichiers CSV
 * avec gestion du BOM UTF-8 pour Excel et échappement des caractères spéciaux.
 */

import { toLocalISODate } from "../services/dateUtils";

/**
 * Hook d'export CSV générique.
 *
 * @description
 * Génère un fichier CSV à partir de données tabulaires et déclenche le téléchargement.
 * Compatible Excel avec BOM UTF-8 et échappement RFC 4180.
 *
 * @returns {Object} Fonction d'export
 * @returns {Function} exportToCsv - Génère et télécharge le CSV
 *
 * @example
 * ```tsx
 * const { exportToCsv } = useCsvExport();
 *
 * const handleExport = () => {
 *   const headers = ["Nom", "Prénom", "Age"];
 *   const rows = [
 *     ["Doe", "John", "30"],
 *     ["Smith", "Jane", "25"]
 *   ];
 *   exportToCsv(headers, rows, "export_contacts");
 * };
 * ```
 */
/** Caractères qui font interpréter une cellule comme une formule par Excel, LibreOffice ou Google Sheets. */
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

/**
 * Échappe un champ TEXTE pour CSV (RFC 4180) et neutralise l'injection de formules.
 *
 * Le champ est toujours entouré de guillemets, les guillemets internes sont doublés. Une valeur
 * qui commence par `=`, `+`, `-`, `@`, une tabulation ou un retour chariot est préfixée d'une
 * apostrophe : sans cela, un libellé comme `=HYPERLINK("…")` serait exécuté à l'ouverture du
 * fichier dans un tableur. Les montants ne passent pas par cette fonction (`formatNumberFr`)
 * et restent des nombres.
 */
export const escapeCsv = (str: string): string => {
  const value = (str || "").toString();
  const neutralized = FORMULA_TRIGGER.test(value) ? `'${value}` : value;
  return `"${neutralized.replace(/"/g, '""')}"`;
};

/**
 * Formate un nombre au format français pour CSV : virgule décimale, sans séparateur de milliers
 * (`formatNumberFr(1234.56)` → `"1234,56"`).
 */
export const formatNumberFr = (num: number, decimals: number = 2): string => num.toFixed(decimals).replace(".", ",");

export const useCsvExport = () => {
  /**
   * Génère et télécharge un fichier CSV.
   *
   * @param {string[]} headers - En-têtes de colonnes
   * @param {string[][]} rows - Lignes de données (tableau 2D)
   * @param {string} filename - Nom du fichier sans extension
   *
   * @example
   * ```tsx
   * exportToCsv(
   *   ["Date", "Montant", "Libellé"],
   *   [["2025-01-15", "50.00", "Courses"]],
   *   "export_operations"
   * );
   * // Télécharge : export_operations_2025-01-23.csv
   * ```
   */
  const exportToCsv = (headers: string[], rows: string[][], filename: string) => {
    // Échapper les headers
    const escapedHeaders = headers.map(escapeCsv);

    // Construire le contenu CSV
    const csvContent = [escapedHeaders.join(";"), ...rows.map((row) => row.join(";"))].join("\n");

    // Ajouter BOM UTF-8 pour Excel
    const BOM = "\uFEFF";
    const blob = new Blob([BOM + csvContent], { type: "text/csv;charset=utf-8;" });

    // Créer un lien de téléchargement
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      const today = toLocalISODate();
      link.setAttribute("href", url);
      link.setAttribute("download", `${filename}_${today}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url); // Nettoyage mémoire
    }
  };

  return { exportToCsv, escapeCsv, formatNumberFr };
};

import { useState } from "react";
import { CategoryDef, SubCategory } from "../types";

const sortByName = (subCategories: SubCategory[]) => [...subCategories].sort((a, b) => a.name.localeCompare(b.name));

/**
 * Hook de gestion des catégories de dépenses/revenus.
 *
 * @description
 * Fournit une interface complète pour gérer les catégories et sous-catégories :
 * - Ajout, édition, suppression de catégories
 * - Gestion des sous-catégories (objets SubCategory)
 * - Filtre par type (EXPENSE/INCOME)
 * - Expansion/collapse des catégories
 * - Confirmation de suppression
 *
 * @param {CategoryDef[]} categories - Liste des catégories existantes
 * @param {Function} onSaveCategory - Enregistre la catégorie ajoutée ou modifiée (et elle seule)
 * @param {Function} onDeleteCategory - Supprime une catégorie par son identifiant
 * @returns {Object} État et actions de gestion des catégories
 *
 * @example
 * ```tsx
 * const categoryManager = useCategoryManager(categories, actions.upsertCategory, actions.deleteCategory);
 *
 * return (
 *   <CategoryList
 *     categories={categoryManager.filteredCategories}
 *     onAddCategory={categoryManager.addCategory}
 *     onDeleteCategory={categoryManager.deleteCategory}
 *   />
 * );
 * ```
 */
export const useCategoryManager = (categories: CategoryDef[], onSaveCategory: (category: CategoryDef) => void, onDeleteCategory: (id: string) => void) => {
  const [mode, setMode] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [expandedCat, setExpandedCat] = useState<string | null>(null);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [tempName, setTempName] = useState("");

  const [newSubCat, setNewSubCat] = useState("");
  const [editingSubCat, setEditingSubCat] = useState<{ catId: string; subCatId: string } | null>(null);
  const [tempSubName, setTempSubName] = useState("");

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  // Filtrage par mode et Tri Alphabétique
  const currentList = categories.filter((c) => c.type === mode).sort((a, b) => a.name.localeCompare(b.name));

  /** Enregistre la version modifiée d'une catégorie existante */
  const updateCategory = (id: string, change: (category: CategoryDef) => CategoryDef) => {
    const category = categories.find((c) => c.id === id);
    if (category) onSaveCategory(change(category));
  };

  const addCategory = () => {
    const newCat: CategoryDef = {
      id: `${mode === "INCOME" ? "inc" : "cat"}_${Date.now()}`,
      name: "Nouvelle Catégorie",
      type: mode,
      subCategories: [],
    };
    onSaveCategory(newCat);
    setEditingCatId(newCat.id);
    setTempName(newCat.name);
  };

  const saveCatName = (id: string) => {
    updateCategory(id, (c) => ({ ...c, name: tempName }));
    setEditingCatId(null);
  };

  const handleDelete = () => {
    if (deleteConfirm) {
      onDeleteCategory(deleteConfirm.id);
      setDeleteConfirm(null);
    }
  };

  const addSubCat = (catId: string) => {
    if (!newSubCat.trim()) return;
    const newSubCategory: SubCategory = { id: `sub_${Date.now()}`, name: newSubCat.trim(), categoryId: catId };
    updateCategory(catId, (c) => ({ ...c, subCategories: sortByName([...c.subCategories, newSubCategory]) }));
    setNewSubCat("");
  };

  const removeSubCat = (catId: string, subCatId: string) => {
    updateCategory(catId, (c) => ({ ...c, subCategories: c.subCategories.filter((s) => s.id !== subCatId) }));
  };

  const saveSubCat = () => {
    if (!editingSubCat) return;
    updateCategory(editingSubCat.catId, (c) => ({
      ...c,
      subCategories: sortByName(c.subCategories.map((s) => (s.id === editingSubCat.subCatId ? { ...s, name: tempSubName } : s))),
    }));
    setEditingSubCat(null);
    setTempSubName("");
  };

  return {
    mode,
    setMode,
    currentList,
    expandedCat,
    setExpandedCat,
    editingCatId,
    setEditingCatId,
    tempName,
    setTempName,
    newSubCat,
    setNewSubCat,
    editingSubCat,
    setEditingSubCat,
    tempSubName,
    setTempSubName,
    deleteConfirm,
    setDeleteConfirm,
    addCategory,
    saveCatName,
    handleDelete,
    addSubCat,
    removeSubCat,
    saveSubCat,
  };
};

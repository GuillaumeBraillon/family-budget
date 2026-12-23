import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useCategoryManager } from "../hooks/useCategoryManager";
import type { CategoryDef } from "../types";

const maison: CategoryDef = {
  id: "c1",
  name: "Maison",
  type: "EXPENSE",
  subCategories: [
    { id: "s1", name: "Loyer", categoryId: "c1" },
    { id: "s2", name: "Travaux", categoryId: "c1" },
  ],
};
const loisirs: CategoryDef = { id: "c2", name: "Loisirs", type: "EXPENSE", subCategories: [] };

const setup = () => {
  const onSave = vi.fn();
  const onDelete = vi.fn();
  const { result } = renderHook(() => useCategoryManager([maison, loisirs], onSave, onDelete));
  return { result, onSave, onDelete };
};

describe("useCategoryManager", () => {
  it("supprime la catégorie confirmée, sans réenregistrer les autres", () => {
    const { result, onSave, onDelete } = setup();
    act(() => result.current.setDeleteConfirm({ id: "c1", name: "Maison" }));
    act(() => result.current.handleDelete());

    expect(onDelete).toHaveBeenCalledExactlyOnceWith("c1");
    expect(onSave).not.toHaveBeenCalled();
    expect(result.current.deleteConfirm).toBeNull();
  });

  it("n'enregistre que la catégorie renommée", () => {
    const { result, onSave } = setup();
    act(() => result.current.setTempName("Logement"));
    act(() => result.current.saveCatName("c1"));
    expect(onSave).toHaveBeenCalledExactlyOnceWith({ ...maison, name: "Logement" });
  });

  it("n'enregistre que la catégorie ajoutée", () => {
    const { result, onSave } = setup();
    act(() => result.current.addCategory());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ type: "EXPENSE", subCategories: [] });
  });

  it("ajoute une sous-catégorie à sa place alphabétique", () => {
    const { result, onSave } = setup();
    act(() => result.current.setNewSubCat(" Meubles "));
    act(() => result.current.addSubCat("c1"));
    const saved = onSave.mock.calls[0]?.[0] as CategoryDef;
    expect(saved.subCategories.map((s) => s.name)).toEqual(["Loyer", "Meubles", "Travaux"]);
  });

  it("renomme et retire une sous-catégorie sans toucher à la catégorie d'origine", () => {
    const { result, onSave } = setup();
    act(() => {
      result.current.setEditingSubCat({ catId: "c1", subCatId: "s1" });
      result.current.setTempSubName("Zone");
    });
    act(() => result.current.saveSubCat());
    act(() => result.current.removeSubCat("c1", "s1"));

    const names = onSave.mock.calls.map(([category]) => (category as CategoryDef).subCategories.map((s) => s.name));
    expect(names).toEqual([["Travaux", "Zone"], ["Travaux"]]);
    expect(maison.subCategories.map((s) => s.name)).toEqual(["Loyer", "Travaux"]);
  });
});

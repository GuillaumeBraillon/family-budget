import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryManager } from "../components/features/Configuration/components/organisms/CategoryManager";
import { UsersManager } from "../components/features/Configuration/components/organisms/UsersManager";
import { FormField } from "../components/ui/atoms/FormField";
import { AmountInput, SearchableTextInput, SelectInput, TextInput } from "../components/ui/molecules/FormInputs";
import type { CategoryDef } from "../types";

describe("libellés reliés aux champs", () => {
  it("relie chaque libellé à son propre champ, même quand il est répété", () => {
    render(
      <>
        <TextInput label="Nom" value="a" onChange={vi.fn()} />
        <TextInput label="Nom" value="b" onChange={vi.fn()} />
        <AmountInput label="Montant" value="12" onChange={vi.fn()} />
        <SearchableTextInput label="Motif" value="Loyer" onChange={vi.fn()} onClear={vi.fn()} />
        <SelectInput label="Compte" value="c1" onChange={vi.fn()}>
          <option value="c1">Joint</option>
        </SelectInput>
      </>
    );
    expect(screen.getAllByLabelText("Nom").map((field) => (field as HTMLInputElement).value)).toEqual(["a", "b"]);
    expect(screen.getByLabelText("Montant")).toHaveValue(12);
    expect(screen.getByLabelText("Motif")).toHaveValue("Loyer");
    expect(screen.getByLabelText("Compte")).toHaveValue("c1");
  });

  it("garde l'identifiant fourni", () => {
    render(<TextInput id="mon-champ" label="Nom" value="a" onChange={vi.fn()} />);
    expect(screen.getByLabelText("Nom")).toHaveAttribute("id", "mon-champ");
  });

  it("relie le libellé de FormField au champ qu'il contient", () => {
    render(
      <FormField label="Date effective">
        <input type="date" defaultValue="2026-12-24" />
      </FormField>
    );
    expect(screen.getByLabelText("Date effective")).toHaveValue("2026-12-24");
  });
});

describe("actions et messages accessibles", () => {
  it("affiche les boutons des sous-catégories sans survol", () => {
    const category = { id: "c1", name: "Logement", type: "EXPENSE", subCategories: [{ id: "s1", name: "Loyer" }] } as CategoryDef;
    render(<CategoryManager categories={[category]} onSaveCategory={vi.fn()} onDeleteCategory={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Logement" }));
    const button = screen.getByRole("button", { name: "Modifier la sous-catégorie Loyer" });
    // jsdom n'applique pas Tailwind : on vérifie qu'aucun parent ne masque le bouton
    expect(button.closest(".opacity-0")).toBeNull();
  });

  it("annonce le résultat d'une autorisation, puis retire le message", async () => {
    vi.useFakeTimers();
    try {
      render(
        <UsersManager
          users={[{ email: "nouveau@test.fr", isAllowed: false, isAdmin: false, addedAt: "2026-01-01" }]}
          onToggleAuthorization={vi.fn().mockResolvedValue({ ok: true, data: undefined })}
          onDeleteUser={vi.fn()}
          onUpdateNotes={vi.fn()}
        />
      );
      await act(async () => void fireEvent.click(screen.getByRole("button", { name: /Autoriser/ })));
      expect(screen.getByRole("status")).toHaveTextContent("Utilisateur autorisé avec succès");
      act(() => void vi.advanceTimersByTime(3000));
      expect(screen.queryByRole("status")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

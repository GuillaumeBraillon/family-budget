import { describe, it, expect, vi } from "vitest";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Modal } from "../components/ui/Modal";
import { ConfirmModal } from "../components/ui/atoms/ConfirmModal";

const Harness: React.FC<{ onClose: () => void; withConfirm?: boolean; onCancelConfirm?: () => void }> = ({
  onClose,
  withConfirm = false,
  onCancelConfirm = () => undefined,
}) => {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Ouvrir</button>
      <Modal
        isOpen={open}
        title="Modifier"
        onClose={() => {
          onClose();
          setOpen(false);
        }}
      >
        <input aria-label="Libellé" />
        <button>Enregistrer</button>
      </Modal>
      <ConfirmModal isOpen={open && withConfirm} title="Supprimer ?" message="Sûr ?" onConfirm={() => undefined} onCancel={onCancelConfirm} />
    </>
  );
};

describe("Modal accessible (P2-13)", () => {
  it("expose un dialog nommé par son titre et y place le focus", () => {
    render(<Harness onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Ouvrir"));

    const dialog = screen.getByRole("dialog", { name: "Modifier" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("se ferme avec Échap et rend le focus au bouton d'origine", () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const opener = screen.getByText("Ouvrir");
    opener.focus();
    fireEvent.click(opener);

    act(() => {
      fireEvent.keyDown(document, { key: "Escape" });
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("garde le focus dans la fenêtre avec Tab et Maj+Tab", () => {
    render(<Harness onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Ouvrir"));
    const dialog = screen.getByRole("dialog");
    const close = screen.getByLabelText("Fermer");
    const save = screen.getByText("Enregistrer");

    save.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(save);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("avec deux fenêtres empilées, Échap ne ferme que la plus récente", () => {
    const onClose = vi.fn();
    const onCancelConfirm = vi.fn();
    render(<Harness onClose={onClose} withConfirm onCancelConfirm={onCancelConfirm} />);
    fireEvent.click(screen.getByText("Ouvrir"));
    expect(screen.getByRole("alertdialog", { name: "Supprimer ?" })).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(onCancelConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("ne se ferme qu'au clic sur le fond, pas dans la fenêtre, et le clic ne remonte pas", () => {
    const onClose = vi.fn();
    const onParentClick = vi.fn();
    const Wrapper = () => (
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
      <div onClick={onParentClick}>
        <Modal isOpen title="Modifier" onClose={onClose}>
          <button>Dans la fenêtre</button>
        </Modal>
      </div>
    );
    render(<Wrapper />);

    fireEvent.click(screen.getByText("Dans la fenêtre"));
    expect(onClose).not.toHaveBeenCalled();

    const backdrop = screen.getByRole("dialog").parentElement;
    if (!backdrop) throw new Error("fond introuvable");
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onParentClick).not.toHaveBeenCalled();
  });
});

import { describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { TabBar, TabItem, TabPanel } from "../components/ui/molecules/TabBar";
import { usePersistentTab } from "../hooks/ui/usePersistentTab";

type Tab = "a" | "b" | "c";
const TABS: readonly TabItem<Tab>[] = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Bêta" },
  { id: "c", label: "Gamma" },
];
const TAB_IDS = TABS.map((tab) => tab.id);

const Harness: React.FC = () => {
  const [tab, setTab] = React.useState<Tab>("a");
  return (
    <>
      <TabBar idPrefix="test" ariaLabel="Sections" tabs={TABS} activeTab={tab} onTabChange={setTab} />
      <TabPanel idPrefix="test" tabId={tab}>
        Contenu {tab}
      </TabPanel>
    </>
  );
};

describe("TabBar", () => {
  it("relie l'onglet actif à son panneau et sort les autres de l'ordre de tabulation", () => {
    render(<Harness />);
    const active = screen.getByRole("tab", { name: "Alpha" });
    expect(active).toHaveAttribute("aria-selected", "true");
    expect(active).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Bêta" })).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("tabpanel", { name: "Alpha" })).toHaveTextContent("Contenu a");
  });

  it("change d'onglet au clic", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("tab", { name: "Gamma" }));
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Contenu c");
  });

  it("navigue au clavier (flèches en boucle, Début, Fin) et déplace le focus", () => {
    render(<Harness />);
    fireEvent.keyDown(screen.getByRole("tab", { name: "Alpha" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Bêta" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Bêta" })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole("tab", { name: "Bêta" }), { key: "End" });
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole("tab", { name: "Gamma" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Alpha" }), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Gamma" }), { key: "Home" });
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveFocus();
  });
});

describe("usePersistentTab", () => {
  beforeEach(() => localStorage.clear());

  it("démarre sur l'onglet par défaut et mémorise le choix", () => {
    const { result } = renderHook(() => usePersistentTab<Tab>("test_tab", TAB_IDS, "a"));
    expect(result.current[0]).toBe("a");
    act(() => result.current[1]("c"));
    expect(result.current[0]).toBe("c");
    expect(localStorage.getItem("test_tab")).toBe("c");

    const { result: remounted } = renderHook(() => usePersistentTab<Tab>("test_tab", TAB_IDS, "a"));
    expect(remounted.current[0]).toBe("c");
  });

  it("ignore une valeur enregistrée qui n'est plus un onglet connu", () => {
    localStorage.setItem("test_tab", "ancien_onglet");
    const { result } = renderHook(() => usePersistentTab<Tab>("test_tab", TAB_IDS, "b"));
    expect(result.current[0]).toBe("b");
  });
});

import React, { useState, useMemo } from "react";
import { Trash2, User, Save, Baby } from "lucide-react";
import { Person } from "../../../../../types";
import { ConfirmModal } from "../../../../ui/atoms/ConfirmModal";
import { DataList } from "../../../../ui/molecules/DataList";
import { DataListRow } from "../../../../ui/molecules/DataListRow";
import { Modal } from "../../../../ui/Modal";
import { TextInput } from "../../../../ui/molecules/FormInputs";
import type { ActionResult } from "../../../../../hooks/budget/actionResult";
import { usePendingAction } from "../../../../../hooks/ui/usePendingAction";

interface PeopleManagerProps {
  people: Person[];
  onUpsertPerson: (p: Person) => Promise<ActionResult<unknown>>;
  onDeletePerson: (id: string) => Promise<ActionResult<unknown>>;
}

export const PeopleManager: React.FC<PeopleManagerProps> = ({ people, onUpsertPerson, onDeletePerson }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { isPending, run } = usePendingAction();
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [isChild, setIsChild] = useState(false);
  const [displayOrder, setDisplayOrder] = useState<number | undefined>(undefined);

  // Tri par displayOrder (puis nom si égalité)
  const sortedPeople = useMemo(() => {
    return [...people].sort((a, b) => {
      const orderA = a.displayOrder ?? 999;
      const orderB = b.displayOrder ?? 999;

      if (orderA !== orderB) {
        return orderA - orderB;
      }

      return a.name.localeCompare(b.name);
    });
  }, [people]);

  const resetForm = () => {
    setName("");
    setIsChild(false);
    setDisplayOrder(undefined);
    setEditingPerson(null);
    setIsModalOpen(false);
    setDeleteConfirm(null);
  };

  const handleAddClick = () => {
    setEditingPerson(null);
    setName("");
    setIsChild(false);
    setDisplayOrder(undefined);
    setIsModalOpen(true);
  };

  const handleEditClick = (p: Person) => {
    setEditingPerson(p);
    setName(p.name);
    setDisplayOrder(p.displayOrder);
    setIsChild(!!p.isChild);
    setIsModalOpen(true);
  };

  // Le formulaire ne se ferme qu'après un enregistrement réussi : en cas d'échec, la saisie est gardée
  const handleFormSubmit = async () => {
    if (!name) return;
    const person: Person = {
      id: editingPerson ? editingPerson.id : `p_${Date.now()}`,
      displayOrder,
      name,
      isChild,
    };
    if (await run(() => onUpsertPerson(person))) resetForm();
  };

  const handleDelete = async () => {
    if (deleteConfirm) {
      if (await run(() => onDeletePerson(deleteConfirm.id))) resetForm();
      else setDeleteConfirm(null);
    }
  };

  return (
    <div className="space-y-4">
      <ConfirmModal
        isOpen={!!deleteConfirm}
        title="Supprimer le bénéficiaire ?"
        message={
          <span>
            Voulez-vous vraiment supprimer <strong>{deleteConfirm?.name}</strong> ?<br />
            <br />
            La suppression est refusée tant que cette personne possède des comptes, ou qu'elle est bénéficiaire d'opérations ou de règles : l'historique n'est
            jamais effacé.
          </span>
        }
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      <Modal isOpen={isModalOpen} onClose={resetForm} title={editingPerson ? "Modifier le bénéficiaire" : "Ajouter un bénéficiaire"}>
        <div className="space-y-4">
          <TextInput
            label="Prénom / Nom"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Marie, Pierre, Enfant 1..."
            required
            autoFocus
          />

          <div>
            <label htmlFor="person-display-order" className="text-xs font-medium text-slate-500 uppercase block mb-1.5">
              Ordre d'affichage
            </label>
            <input
              id="person-display-order"
              type="number"
              min="1"
              value={displayOrder ?? ""}
              onChange={(e) => setDisplayOrder(e.target.value ? parseInt(e.target.value) : undefined)}
              placeholder="Ordre (optionnel)"
              className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-hidden text-slate-900"
            />
            <p className="text-xs text-slate-500 mt-1">
              Les bénéficiaires seront triés par cet ordre (plus petit = affiché en premier). Si non défini, tri alphabétique.
            </p>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isChild}
                onChange={(e) => setIsChild(e.target.checked)}
                className="h-5 w-5 text-indigo-600 rounded-sm bg-white border-slate-300 focus:ring-indigo-500"
              />
              <div className="flex flex-col">
                <span className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <Baby size={16} className="text-indigo-500" /> Enfant (Non contributeur)
                </span>
                <span className="text-xs text-slate-500">
                  Les revenus et dépenses de ce bénéficiaire ne seront pas comptabilisés dans le calcul de l'équité du couple.
                </span>
              </div>
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            {editingPerson && (
              <button
                aria-label={`Supprimer ${editingPerson.name}`}
                type="button"
                onClick={() => setDeleteConfirm({ id: editingPerson.id, name: editingPerson.name })}
                className="px-4 bg-red-50 text-red-600 rounded-lg font-bold hover:bg-red-100"
              >
                <Trash2 size={20} />
              </button>
            )}
            <button
              onClick={handleFormSubmit}
              disabled={isPending}
              className="flex-1 bg-slate-900 text-white py-3 rounded-lg font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save size={18} /> {editingPerson ? "Enregistrer" : "Ajouter"}
            </button>
          </div>
        </div>
      </Modal>

      <DataList
        title="Bénéficiaires du Foyer"
        count={sortedPeople.length}
        onAdd={handleAddClick}
        addButtonLabel="Ajouter un bénéficiaire"
        emptyMessage="Aucun bénéficiaire défini."
      >
        {sortedPeople.map((p) => (
          <DataListRow
            key={p.id}
            icon={p.isChild ? <Baby size={20} /> : <User size={20} />}
            label={p.name}
            category={p.isChild ? "Enfant" : "Adulte / Payeur"}
            onClick={() => handleEditClick(p)}
            badge={p.isChild ? <span className="text-[11px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-sm font-bold uppercase">Enfant</span> : null}
          />
        ))}
      </DataList>
    </div>
  );
};

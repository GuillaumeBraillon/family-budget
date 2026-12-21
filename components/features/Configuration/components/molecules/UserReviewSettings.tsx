/**
 * @file Lien entre un compte et une personne du foyer (validation des opérations)
 * @description La personne reliée valide dans la vue « À valider » les opérations qui la
 * concernent ; ses dépenses variables y arrivent automatiquement à partir de la date choisie.
 */
import React, { useId, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { toLocalISODate } from "../../../../../services/dateUtils";
import type { ActionResult } from "../../../../../hooks/budget/actionResult";
import type { AuthorizedUser, Person } from "../../../../../types";

interface UserReviewSettingsProps {
  user: AuthorizedUser;
  people: Person[];
  /** Personnes déjà reliées à un autre compte */
  takenPersonIds: ReadonlySet<string>;
  onSave: (email: string, personId: string | null, reviewSince: string | null) => Promise<ActionResult<unknown>>;
}

const INPUT_CLASS = "rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 outline-hidden focus:ring-2 focus:ring-indigo-500";

export const UserReviewSettings: React.FC<UserReviewSettingsProps> = ({ user, people, takenPersonIds, onSave }) => {
  const [personId, setPersonId] = useState(user.personId ?? "");
  const [reviewSince, setReviewSince] = useState(user.reviewSince ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const personSelectId = useId();
  const sinceInputId = useId();
  const isDirty = personId !== (user.personId ?? "") || reviewSince !== (user.reviewSince ?? "");

  const handlePersonChange = (value: string) => {
    setPersonId(value);
    // Première liaison : validations automatiques à partir du début du mois en cours
    if (value && !reviewSince) setReviewSince(`${toLocalISODate().slice(0, 7)}-01`);
  };

  const handleSave = async () => {
    setIsSaving(true);
    await onSave(user.email, personId || null, personId && reviewSince ? reviewSince : null);
    setIsSaving(false);
  };

  return (
    <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-2">
      <div className="flex items-center gap-1.5 font-semibold text-slate-700">
        <ClipboardCheck size={14} className="text-sky-700" aria-hidden="true" /> Validation des opérations (vue « À valider »)
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={personSelectId} className="w-36">
          Ce compte est celui de
        </label>
        <select id={personSelectId} value={personId} onChange={(e) => handlePersonChange(e.target.value)} className={INPUT_CLASS}>
          <option value="">personne (pas de validation)</option>
          {people.map((person) => (
            <option key={person.id} value={person.id} disabled={takenPersonIds.has(person.id) && person.id !== user.personId}>
              {person.name}
            </option>
          ))}
        </select>
      </div>
      {personId && (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={sinceInputId} className="w-36">
            À valider à partir du
          </label>
          <input id={sinceInputId} type="date" value={reviewSince} onChange={(e) => setReviewSince(e.target.value)} className={INPUT_CLASS} />
        </div>
      )}
      {personId && (
        <p className="text-slate-500">
          Les dépenses variables affectées à {people.find((p) => p.id === personId)?.name ?? "cette personne"} à partir de cette date lui sont soumises
          automatiquement. Vous pouvez aussi lui soumettre d&apos;autres opérations depuis la vue « À valider ».
        </p>
      )}
      {isDirty && (
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving}
          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
        >
          Enregistrer
        </button>
      )}
    </div>
  );
};

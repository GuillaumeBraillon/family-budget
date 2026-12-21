/**
 * @file Demande de validation dans la saisie d'une opération
 * @description Sous la ventilation des bénéficiaires : « Faire valider par … » ajoute l'opération à la
 * vue « À valider » de la personne. Une dépense variable dont elle est bénéficiaire lui est déjà
 * soumise d'office ; une opération à laquelle elle a répondu affiche seulement sa réponse.
 */
import React from "react";
import { Check, ClipboardCheck } from "lucide-react";
import type { Person } from "../../../../types";
import type { ReviewRequestState, Reviewer } from "../../../../services/operationReviews";
import { ReviewStatusBadge } from "../../../ui/atoms/ReviewStatusBadge";

interface ReviewRequestFieldProps {
  state: ReviewRequestState;
  reviewers: Reviewer[];
  people: Person[];
  /** Personne à qui l'opération sera soumise (état `editable`) */
  wantedPersonId: string | null;
  onChoose: (personId: string | null) => void;
}

const nameOf = (people: Person[], reviewers: Reviewer[], personId: string) =>
  people.find((p) => p.id === personId)?.name ?? reviewers.find((r) => r.personId === personId)?.name ?? "la personne";

export const ReviewRequestField: React.FC<ReviewRequestFieldProps> = ({ state, reviewers, people, wantedPersonId, onChoose }) => {
  if (reviewers.length === 0) return null;

  if (state.kind === "answered") {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <ClipboardCheck size={14} className="text-slate-500" aria-hidden="true" />
        <ReviewStatusBadge status={state.status} personName={nameOf(people, reviewers, state.personId)} comment={state.comment} />
        <span>
          par {nameOf(people, reviewers, state.personId)}
          {state.comment ? ` : « ${state.comment} »` : ""}
        </span>
      </div>
    );
  }

  if (state.kind === "auto") {
    return (
      <p className="flex items-center gap-2 text-xs text-slate-600">
        <ClipboardCheck size={14} className="text-sky-600" aria-hidden="true" />
        Sera à valider par {nameOf(people, reviewers, state.personId)} (bénéficiaire).
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {reviewers.map((reviewer) => {
        const active = wantedPersonId === reviewer.personId;
        return (
          <button
            key={reviewer.personId}
            type="button"
            aria-pressed={active}
            onClick={() => onChoose(active ? null : reviewer.personId)}
            title="Ajoute l'opération à sa vue « À valider » : la personne dira si c'est pour elle ou non."
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition-all ${
              active ? "bg-sky-50 border-sky-200 text-sky-800" : "bg-white border-slate-200 text-slate-500 hover:border-slate-300"
            }`}
          >
            <span
              className={`flex h-3.5 w-3.5 items-center justify-center rounded-sm border transition-all ${active ? "bg-sky-500 border-sky-500" : "border-slate-300"}`}
            >
              {active && <Check size={9} className="text-white" strokeWidth={3} />}
            </span>
            <ClipboardCheck size={12} aria-hidden="true" />
            Faire valider par {nameOf(people, reviewers, reviewer.personId)}
          </button>
        );
      })}
    </div>
  );
};

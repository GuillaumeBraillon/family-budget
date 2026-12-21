/**
 * @file Réponse à une validation (mobile d'abord)
 * @description « Pour moi » répond en un geste. « Pas pour moi » demande un commentaire, puis la
 * réponse part dès que la personne pour qui est l'opération est choisie.
 */
import React, { useId, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import type { OperationReviewStatus, Person } from "../../../../types";

export type ReviewAnswer = Exclude<OperationReviewStatus, "PENDING">;

export type SubmitReviewAnswer = (answer: ReviewAnswer, comment: string, suggestedPersonId: string | null) => Promise<boolean>;

interface ReviewAnswerFormProps {
  /** Personnes proposées pour « Pas pour moi » (sans la personne qui valide) */
  otherPeople: Person[];
  initialComment?: string;
  initialSuggestedPersonId?: string;
  /** Ouvre directement le détail « Pas pour moi » (modification d'une réponse) */
  startWithNotMine?: boolean;
  onSubmit: SubmitReviewAnswer;
  onCancel?: () => void;
}

const MAX_COMMENT_LENGTH = 500;
const BIG_BUTTON =
  "flex-1 h-12 flex items-center justify-center gap-2 rounded-xl text-base font-bold transition-colors active:scale-[0.98] disabled:opacity-60";

export const ReviewAnswerForm: React.FC<ReviewAnswerFormProps> = ({
  otherPeople,
  initialComment = "",
  initialSuggestedPersonId,
  startWithNotMine = false,
  onSubmit,
  onCancel,
}) => {
  const [isNotMine, setIsNotMine] = useState(startWithNotMine);
  const [comment, setComment] = useState(initialComment);
  const [suggestedPersonId, setSuggestedPersonId] = useState<string | null>(initialSuggestedPersonId ?? null);
  const [saving, setSaving] = useState<ReviewAnswer | null>(null);
  const commentId = useId();

  // En cas d'échec, l'erreur est affichée par l'action et la saisie est conservée
  const submit = async (answer: ReviewAnswer, personId: string | null = null) => {
    if (saving) return;
    if (answer === "NOT_MINE") setSuggestedPersonId(personId);
    setSaving(answer);
    const ok = await onSubmit(answer, answer === "NOT_MINE" ? comment.trim() : "", answer === "NOT_MINE" ? personId : null);
    setSaving(null);
    if (ok) onCancel?.();
  };

  if (!isNotMine) {
    return (
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => void submit("MINE")} disabled={!!saving} className={`${BIG_BUTTON} bg-teal-600 text-white hover:bg-teal-700`}>
          {saving === "MINE" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}
          Pour moi
        </button>
        <button
          type="button"
          onClick={() => setIsNotMine(true)}
          disabled={!!saving}
          className={`${BIG_BUTTON} bg-white border border-slate-300 text-slate-800 hover:bg-slate-50`}
        >
          <X size={18} aria-hidden="true" />
          Pas pour moi
        </button>
      </div>
    );
  }

  const hasComment = comment.trim().length > 0;

  return (
    <div className="mt-3 space-y-3">
      <div>
        <label htmlFor={commentId} className="text-sm font-semibold text-slate-700 mb-1.5 block">
          Commentaire
        </label>
        <textarea
          id={commentId}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={MAX_COMMENT_LENGTH}
          rows={2}
          required
          autoFocus
          placeholder="Ex : courses pour la maison"
          className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 outline-hidden focus:ring-2 focus:ring-indigo-500 resize-none"
        />
      </div>
      <fieldset disabled={!hasComment || !!saving}>
        <legend className="text-sm font-semibold text-slate-700 mb-1.5">{hasComment ? "C'est pour qui ?" : "C'est pour qui ? (commentaire d'abord)"}</legend>
        <div className="flex flex-wrap gap-2">
          {otherPeople.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => void submit("NOT_MINE", person.id)}
              className={`h-11 px-4 flex items-center gap-2 rounded-full border text-base font-semibold transition-colors disabled:opacity-40 ${
                suggestedPersonId === person.id
                  ? "bg-indigo-600 border-indigo-600 text-white"
                  : "bg-white border-slate-300 text-slate-800 hover:border-indigo-400"
              }`}
            >
              {saving === "NOT_MINE" && suggestedPersonId === person.id && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
              {person.name}
            </button>
          ))}
        </div>
      </fieldset>
      <button
        type="button"
        onClick={() => (onCancel && startWithNotMine ? onCancel() : setIsNotMine(false))}
        className="text-sm font-semibold text-slate-500 hover:text-slate-700"
      >
        Retour
      </button>
    </div>
  );
};

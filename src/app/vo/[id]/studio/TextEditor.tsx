"use client";
import { useActionState } from "react";
import { saveTextAction, resetTextAction, type TextState } from "./actions";
import type { Violation } from "@/domain/text/rules";

export function TextEditor({ vehicleId, body, violations, edited }: { vehicleId: string; body: string; violations: Violation[]; edited: boolean }) {
  const [state, action, pending] = useActionState<TextState, FormData>(saveTextAction, {});
  const shown = state.violations ?? violations;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="vehicleId" value={vehicleId} />
      <label htmlFor="listing-body" className="font-semibold">
        Texte de l’annonce (Instagram et Facebook)
      </label>
      <textarea
        id="listing-body"
        name="body"
        defaultValue={body}
        rows={18}
        className="w-full rounded-2xl border-2 border-ink bg-white p-4 font-mono text-base leading-relaxed"
      />
      {shown.length > 0 ? (
        <ul aria-label="Règles enfreintes" className="flex flex-col gap-2">
          {shown.map((v, i) => (
            <li key={i} role="alert" className="rounded-2xl bg-alert p-3 font-semibold text-white">
              {v.message}
              {v.match ? ` (« ${v.match} »)` : ""}
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-semibold text-moss">✓ Le texte respecte les règles du garage.</p>
      )}
      {state.saved && <p role="status" className="font-semibold">Texte enregistré.</p>}
      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary flex-1" disabled={pending}>
          {pending ? "Contrôle…" : "Enregistrer le texte"}
        </button>
        {edited && (
          <button type="button" className="btn btn-ghost" onClick={() => resetTextAction(vehicleId)}>
            Texte d’origine
          </button>
        )}
      </div>
    </form>
  );
}

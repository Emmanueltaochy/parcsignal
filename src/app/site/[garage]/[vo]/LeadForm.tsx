"use client";

import { useActionState } from "react";
import { sendLeadAction, type LeadState } from "./actions";

export function LeadForm({ garage, vehicle, defaultMessage }: { garage: string; vehicle: string | null; defaultMessage: string }) {
  const [state, action, pending] = useActionState<LeadState, FormData>(sendLeadAction.bind(null, garage, vehicle), { status: "idle" });
  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-2xl bg-[var(--site-primary)] p-5 text-lg font-bold text-[var(--site-on-primary)]">
        Merci ! Le garage vous recontacte très vite.
      </p>
    );
  }
  const field = "min-h-12 w-full rounded-xl border-2 border-black/15 bg-white px-3 text-base focus:border-[var(--site-dark)]";
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 font-semibold">
        Votre nom
        <input name="nom" autoComplete="name" required className={field} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 font-semibold">
          Téléphone
          <input name="telephone" type="tel" inputMode="tel" autoComplete="tel" className={field} />
        </label>
        <label className="flex flex-col gap-1 font-semibold">
          E-mail <span className="text-sm font-normal opacity-70">(facultatif)</span>
          <input name="email" type="email" autoComplete="email" className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-1 font-semibold">
        Message
        <textarea name="message" rows={3} defaultValue={defaultMessage} className={`${field} py-2`} />
      </label>
      {/* Piège à robots : invisible pour les visiteurs. */}
      <input name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="consentement" value="oui" required className="mt-0.5 h-6 w-6 shrink-0" />
        J’accepte que le garage me recontacte au sujet de ma demande. Mes coordonnées ne servent qu’à cela.
      </label>
      {state.status === "error" && (
        <p role="alert" className="font-semibold text-red-700">
          {state.message}
        </p>
      )}
      <button disabled={pending} className="min-h-14 rounded-xl bg-[var(--site-primary)] text-lg font-extrabold text-[var(--site-on-primary)] disabled:opacity-60">
        {pending ? "Envoi…" : "Être rappelé par le garage"}
      </button>
    </form>
  );
}

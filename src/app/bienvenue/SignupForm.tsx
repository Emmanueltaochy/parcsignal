"use client";

import { useActionState } from "react";
import { createGarageAction, type SignupState } from "./actions";

const field = "min-h-14 rounded-2xl border-2 border-ink bg-white px-4 text-lg font-normal";

export function SignupForm({ referralCode }: { referralCode: string | null }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(createGarageAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 font-semibold">
        Nom du garage
        <input name="name" required autoComplete="organization" className={field} />
      </label>
      <label className="flex flex-col gap-2 font-semibold">
        Ville
        <input name="city" required autoComplete="address-level2" className={field} />
      </label>
      <label className="flex flex-col gap-2 font-semibold">
        Adresse du garage
        <input name="postalAddress" required autoComplete="street-address" placeholder="9 rue …, 97490 Sainte-Clotilde" className={field} />
      </label>
      <label className="flex flex-col gap-2 font-semibold">
        Téléphone du garage
        <input name="phone" required type="tel" autoComplete="tel" inputMode="tel" className={field} />
      </label>
      <details className="rounded-2xl bg-mist p-4">
        <summary className="cursor-pointer font-semibold">Raison sociale et SIRET (facultatif, pour les factures)</summary>
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex flex-col gap-2 font-semibold">
            Raison sociale
            <input name="legalName" className={field} />
          </label>
          <label className="flex flex-col gap-2 font-semibold">
            SIRET
            <input name="siret" inputMode="numeric" className={field} />
          </label>
        </div>
      </details>
      <label className="flex flex-col gap-2 font-semibold">
        Code de parrainage (facultatif)
        <input name="parrain" defaultValue={referralCode ?? ""} autoCapitalize="characters" placeholder="NADAUT-7K3P" className={`${field} font-mono uppercase`} />
      </label>
      {state.error && (
        <p role="alert" className="font-semibold text-alert">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Création…" : "Créer mon garage"}
      </button>
    </form>
  );
}

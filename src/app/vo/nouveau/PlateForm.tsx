"use client";

import { useActionState, useCallback, useState } from "react";
import { createFromPlate, type PlateState } from "../actions";
import { PlateScanner } from "./PlateScanner";

export function PlateForm() {
  const [state, action, pending] = useActionState<PlateState, FormData>(createFromPlate, {});
  const [plate, setPlate] = useState("");
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [scanned, setScanned] = useState(false);

  const onPlate = useCallback((p: string, alts: string[]) => {
    setPlate(p);
    setAlternatives(alts);
    setScanned(true);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <PlateScanner onPlate={onPlate} />

      <form action={action} className="flex flex-col gap-4">
        <label htmlFor="plate" className="font-semibold">
          Plaque d’immatriculation
        </label>
        <input
          id="plate"
          name="plate"
          value={plate}
          onChange={(e) => {
            setPlate(e.target.value.toUpperCase());
            setScanned(false);
          }}
          placeholder="AB-123-CD"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          className="min-h-16 rounded-2xl border-4 border-ink bg-white px-4 text-center font-mono text-3xl font-bold tracking-widest"
          aria-invalid={Boolean(state.error)}
          aria-describedby={state.error ? "plate-err" : undefined}
        />
        {scanned && (
          <p role="status" className="rounded-xl bg-lime/40 p-3 text-center font-semibold">
            Vérifiez la plaque lue avant de continuer : un seul caractère faux donne une autre voiture.
          </p>
        )}
        {alternatives.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">Ou peut-être :</span>
            {alternatives.slice(0, 3).map((a) => (
              <button key={a} type="button" onClick={() => {
                  setPlate(a);
                  setScanned(false);
                }} className="min-h-12 rounded-xl border-2 border-ink bg-white px-3 font-mono font-bold">
                {a}
              </button>
            ))}
          </div>
        )}
        {state.error && (
          <p id="plate-err" role="alert" className="font-semibold text-alert">
            {state.error}
          </p>
        )}
        <button type="submit" className="btn-primary" disabled={pending || plate.trim().length < 7}>
          {pending ? "Recherche…" : "Remplir la fiche"}
        </button>
      </form>
    </div>
  );
}

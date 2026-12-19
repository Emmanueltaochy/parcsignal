"use client";

import { createContext, useActionState, useContext } from "react";
import { saveVehicle, type VehicleSaveState } from "../actions";
import { OPTION_CHOICES } from "@/domain/vehicle/form";
import type { VehicleField } from "@/domain/vehicle/readiness";

type Initial = Record<
  | "make"
  | "model"
  | "engine"
  | "trim"
  | "year"
  | "firstRegistration"
  | "energy"
  | "fiscalPower"
  | "powerHp"
  | "gearbox"
  | "gears"
  | "seats"
  | "color"
  | "mileage"
  | "priceEur"
  | "strikePriceEur"
  | "optionsFreeText",
  string
> & { options: string[] };

const inputCls = "min-h-14 w-full rounded-2xl border-2 border-ink bg-white px-4 text-lg";

/** Champ de formulaire → champ de la fiche pour signaler « à compléter ». */
const MISSING_KEY: Partial<Record<keyof Initial, VehicleField>> = {
  make: "make",
  model: "model",
  engine: "engine",
  year: "year",
  firstRegistration: "firstRegistration",
  energy: "energy",
  fiscalPower: "fiscalPower",
  powerHp: "powerHp",
  gearbox: "gearbox",
  seats: "seats",
  mileage: "mileage",
  priceEur: "priceCents",
};

interface Ctx {
  initial: Initial;
  err: Record<string, string>;
  missing: VehicleField[];
}
const FormCtx = createContext<Ctx>({ initial: {} as Initial, err: {}, missing: [] });

function F(props: {
  name: keyof Initial;
  label: string;
  type?: "text" | "number" | "date";
  inputMode?: "numeric" | "text";
  suffix?: string;
  hint?: string;
}) {
  const { initial, err, missing } = useContext(FormCtx);
  const fieldId = `v-${props.name}`;
  const todo = MISSING_KEY[props.name] && missing.includes(MISSING_KEY[props.name]!);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={fieldId} className="font-semibold">
        {props.label} {todo && <span className="ml-1 rounded-md bg-amber-200 px-2 text-sm">à compléter</span>}
      </label>
      {props.hint && <p className="text-sm text-ink/70">{props.hint}</p>}
      <div className="flex items-center gap-2">
        <input
          id={fieldId}
          name={props.name}
          type={props.type === "date" ? "date" : "text"}
          inputMode={props.inputMode}
          defaultValue={initial[props.name] as string}
          className={inputCls}
          aria-invalid={Boolean(err[props.name])}
          aria-describedby={err[props.name] ? `${fieldId}-err` : undefined}
        />
        {props.suffix && <span className="text-lg font-bold">{props.suffix}</span>}
      </div>
      {err[props.name] && (
        <p id={`${fieldId}-err`} className="font-semibold text-alert">
          {err[props.name]}
        </p>
      )}
    </div>
  );
}

function Select(props: { name: keyof Initial; label: string; options: [string, string][] }) {
  const { initial, err, missing } = useContext(FormCtx);
  const fieldId = `v-${props.name}`;
  const todo = MISSING_KEY[props.name] && missing.includes(MISSING_KEY[props.name]!);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={fieldId} className="font-semibold">
        {props.label} {todo && <span className="ml-1 rounded-md bg-amber-200 px-2 text-sm">à compléter</span>}
      </label>
      <select id={fieldId} name={props.name} defaultValue={initial[props.name] as string} className={inputCls}>
        <option value="">—</option>
        {props.options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

export function VehicleForm({ id, initial, missing }: { id: string; initial: Initial; missing: VehicleField[] }) {
  const [state, action, pending] = useActionState<VehicleSaveState, FormData>(saveVehicle.bind(null, id), {
    ok: false,
  });
  const err = state.errors ?? {};

  return (
    <FormCtx.Provider value={{ initial, err, missing }}>
      <form action={action} className="flex flex-col gap-6 pb-28">
        <section className="flex flex-col gap-4 rounded-3xl bg-mist p-5">
          <h2 className="text-xl font-extrabold">À saisir</h2>
          <F name="mileage" label="Kilométrage" inputMode="numeric" suffix="km" />
          <F name="priceEur" label="Prix" inputMode="numeric" suffix="€" />
          <F
            name="strikePriceEur"
            label="Prix barré (facultatif)"
            inputMode="numeric"
            suffix="€"
            hint="Ancien prix, affiché « au lieu de »."
          />
          <F name="seats" label="Places" inputMode="numeric" />
        </section>

        <section className="flex flex-col gap-4 rounded-3xl bg-mist p-5">
          <h2 className="text-xl font-extrabold">Véhicule</h2>
          <F name="make" label="Marque" />
          <F name="model" label="Modèle" />
          <F name="engine" label="Motorisation" hint="Ex. TCe 90, 1.0 67 ch" />
          <F name="trim" label="Finition" hint="Ex. Équilibre. Vérifiez sur la fiche du véhicule." />
          <F name="year" label="Année" inputMode="numeric" />
          <F name="firstRegistration" label="1re mise en circulation" type="date" />
          <Select
            name="energy"
            label="Énergie"
            options={[
              ["ESSENCE", "Essence"],
              ["DIESEL", "Diesel"],
              ["HYBRIDE", "Hybride"],
              ["HYBRIDE_RECHARGEABLE", "Hybride rechargeable"],
              ["ELECTRIQUE", "Électrique"],
              ["GPL", "GPL"],
              ["AUTRE", "Autre"],
            ]}
          />
          <Select
            name="gearbox"
            label="Boîte"
            options={[
              ["MANUAL", "Manuelle"],
              ["AUTOMATIC", "Automatique"],
            ]}
          />
          <F name="gears" label="Nombre de rapports (facultatif)" inputMode="numeric" />
          <F name="fiscalPower" label="Puissance fiscale" inputMode="numeric" suffix="CV" />
          <F name="powerHp" label="Puissance" inputMode="numeric" suffix="ch" />
          <F
            name="color"
            label="Couleur (facultatif)"
            hint="Celle que vous voyez, pas forcément celle de la carte grise."
          />
        </section>

        <fieldset className="flex flex-col gap-3 rounded-3xl bg-mist p-5">
          <legend className="sr-only">Options</legend>
          <h2 className="text-xl font-extrabold">Options</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {OPTION_CHOICES.map((o) => (
              <label
                key={o}
                className="flex min-h-14 items-center gap-3 rounded-2xl border-2 border-line bg-white px-4"
              >
                <input
                  type="checkbox"
                  name="options"
                  value={o}
                  defaultChecked={initial.options.includes(o)}
                  className="size-6 accent-ink"
                />
                {o}
              </label>
            ))}
          </div>
          <label htmlFor="v-optionsFreeText" className="mt-2 font-semibold">
            Autres options
          </label>
          <textarea
            id="v-optionsFreeText"
            name="optionsFreeText"
            rows={3}
            defaultValue={initial.optionsFreeText}
            className="rounded-2xl border-2 border-ink bg-white p-4 text-lg"
          />
        </fieldset>

        <div className="above-nav fixed inset-x-0 border-t-2 border-line bg-paper/95 px-5 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl flex-col gap-2">
            {state.message && (
              <p role="status" className={`text-center font-semibold ${state.ok ? "text-moss" : "text-alert"}`}>
                {state.message}
              </p>
            )}
            <button type="submit" className="btn-primary" disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer la fiche"}
            </button>
          </div>
        </div>
      </form>
    </FormCtx.Provider>
  );
}

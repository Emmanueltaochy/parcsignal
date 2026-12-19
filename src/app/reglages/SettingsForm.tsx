"use client";

import { useActionState, useMemo, useState } from "react";
import { saveGarageSettings, type SaveState } from "./actions";
import { rulesFromForm, settingsFormSchema, type SettingsFormInput } from "@/domain/garage/settingsForm";
import { buildListing } from "@/domain/text/listing";
import { TEMPLATE_VARIABLES, unknownVariables } from "@/domain/text/template";
import { EXAMPLE_HOOK, EXAMPLE_VEHICLE } from "@/domain/vehicle/example";

type FormState = Required<{ [K in keyof SettingsFormInput]: Exclude<SettingsFormInput[K], undefined> }>;

const split = (s: string) =>
  s
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

const inputCls = "min-h-14 w-full rounded-2xl border-2 border-ink bg-white px-4 text-lg";
const areaCls = "w-full rounded-2xl border-2 border-ink bg-white p-4 text-base leading-relaxed";

function Field(props: {
  label: string;
  name: keyof FormState;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  rows?: number;
  mono?: boolean;
}) {
  const id = `f-${props.name}`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-semibold">
        {props.label}
      </label>
      {props.hint && <p className="-mt-1 text-sm text-ink/70">{props.hint}</p>}
      {props.rows ? (
        <textarea
          id={id}
          name={props.name}
          rows={props.rows}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          className={`${areaCls} ${props.mono ? "font-mono text-sm" : ""}`}
          aria-invalid={Boolean(props.error)}
          aria-describedby={props.error ? `${id}-err` : undefined}
        />
      ) : (
        <input
          id={id}
          name={props.name}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          className={inputCls}
          aria-invalid={Boolean(props.error)}
          aria-describedby={props.error ? `${id}-err` : undefined}
        />
      )}
      {props.error && (
        <p id={`${id}-err`} className="font-semibold text-alert">
          {props.error}
        </p>
      )}
    </div>
  );
}

function Toggle(props: { label: string; name: keyof FormState; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex min-h-14 items-center gap-4 rounded-2xl border-2 border-line bg-white px-4">
      <input
        type="checkbox"
        name={props.name}
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
        className="size-6 accent-ink"
      />
      <span>
        <span className="font-semibold">{props.label}</span>
        {props.hint && <span className="block text-sm text-ink/70">{props.hint}</span>}
      </span>
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-mist p-5">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export function SettingsForm({ initial }: { initial: FormState }) {
  const [v, setV] = useState<FormState>(initial);
  const [state, action, pending] = useActionState<SaveState, FormData>(saveGarageSettings, { ok: false });
  const set = <K extends keyof FormState>(k: K) => (val: FormState[K]) => setV((s) => ({ ...s, [k]: val }));
  const errors = state.errors ?? {};

  const preview = useMemo(() => {
    const parsed = settingsFormSchema.safeParse(v);
    const rules = rulesFromForm({
      forbidden: split(v.forbidden),
      required: split(v.required),
      strikeFormat: parsed.success ? v.strikeFormat.trim() : "",
      sameText: v.sameText,
    });
    return {
      unknown: unknownVariables(v.template),
      ...buildListing({
        template: v.template,
        rules,
        vehicle: EXAMPLE_VEHICLE,
        garage: {
          name: v.name,
          wazeQuery: v.wazeQuery,
          accessDirections: v.accessDirections,
          openingHours: split(v.openingHours),
          phone: v.phone,
          postalAddress: v.postalAddress,
          fixedMentions: split(v.fixedMentions),
        },
        ai: { accroche: EXAMPLE_HOOK },
      }),
    };
  }, [v]);

  return (
    <form action={action} className="flex flex-col gap-6 pb-28">
      <Section title="Coordonnées">
        <Field label="Nom du garage" name="name" value={v.name} onChange={set("name")} error={errors.name} />
        <Field label="Ville" name="city" value={v.city} onChange={set("city")} error={errors.city} />
        <Field label="Adresse postale" name="postalAddress" value={v.postalAddress} onChange={set("postalAddress")} />
        <Field label="Téléphone" name="phone" value={v.phone} onChange={set("phone")} />
        <Field label="Recherche Waze" name="wazeQuery" value={v.wazeQuery} onChange={set("wazeQuery")} hint="Ce que l’acheteur tape dans Waze." />
        <Field label="Indications d’accès" name="accessDirections" value={v.accessDirections} onChange={set("accessDirections")} rows={3} />
        <Field label="Horaires" name="openingHours" value={v.openingHours} onChange={set("openingHours")} rows={3} hint="Une ligne par période, telle qu’affichée dans l’annonce." />
        <Field label="Horaires courts (story)" name="openingHoursShort" value={v.openingHoursShort} onChange={set("openingHoursShort")} hint="Une seule ligne, ex. Lun–Ven 8h30–12h / 14h–18h • Sam 8h30–12h" />
      </Section>

      <Section title="Texte d’annonce">
        <Field label="Mentions fixes" name="fixedMentions" value={v.fixedMentions} onChange={set("fixedMentions")} rows={3} hint="Une par ligne. Variable {mentions_fixes}." />
        <Field label="Gabarit" name="template" value={v.template} onChange={set("template")} rows={16} mono error={errors.template ?? (preview.unknown.length ? `Variable inconnue : ${preview.unknown.map((u) => `{${u}}`).join(", ")}` : undefined)} />
        <details className="rounded-2xl bg-white p-4">
          <summary className="min-h-10 cursor-pointer font-semibold">Variables disponibles</summary>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {Object.entries(TEMPLATE_VARIABLES).map(([k, d]) => (
              <div key={k} className="contents">
                <dt className="font-mono font-semibold">{`{${k}}`}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </details>
        <div>
          <h3 className="font-semibold">Aperçu avec une Renault Clio</h3>
          <pre className="mt-2 whitespace-pre-wrap rounded-2xl border-2 border-line bg-white p-4 font-sans text-base" aria-live="polite">
            {preview.text}
          </pre>
          {preview.violations.length > 0 && (
            <ul className="mt-2 list-disc pl-6 font-semibold text-alert">
              {preview.violations.map((x, i) => (
                <li key={i}>{x.message}{x.match ? ` (« ${x.match} »)` : ""}</li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      <Section title="Règles">
        <Field label="Expressions interdites" name="forbidden" value={v.forbidden} onChange={set("forbidden")} rows={4} hint="Une par ligne. Majuscules, accents et pluriel sont pris en compte : « reprise » bloque aussi « Reprises »." />
        <Field label="Mentions obligatoires" name="required" value={v.required} onChange={set("required")} rows={3} hint="Une par ligne, à l’identique." />
        <Field label="Ligne prix barré" name="strikeFormat" value={v.strikeFormat} onChange={set("strikeFormat")} error={errors.strikeFormat} hint="Ex. 💰 {prix} € au lieu de {ancien_prix} €. Vide : pas de prix barré." />
        <Toggle label="Même texte sur Instagram et Facebook" name="sameText" checked={v.sameText} onChange={set("sameText")} />
      </Section>

      <Section title="Canaux et options">
        <Toggle label="Instagram" name="instagram" checked={v.instagram} onChange={set("instagram")} />
        <Toggle label="Page Facebook" name="facebook" checked={v.facebook} onChange={set("facebook")} />
        <Toggle label="Masquer les plaques" name="maskPlates" checked={v.maskPlates} onChange={set("maskPlates")} hint="Désactivé si vous posez une fausse plaque au nom du garage." />
      </Section>

      <div className="above-nav fixed inset-x-0 border-t-2 border-line bg-paper/95 px-5 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-col gap-2">
          {state.message && (
            <p role="status" className={`text-center font-semibold ${state.ok ? "text-moss" : "text-alert"}`}>
              {state.message}
            </p>
          )}
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    </form>
  );
}

import Link from "next/link";
import { db } from "@/lib/db";
import { currentMembership } from "@/lib/session";
import { redirect } from "next/navigation";
import { parseRule } from "@/domain/text/rules";
import { formFromRules } from "@/domain/garage/settingsForm";
import { parseGarageSettings } from "@/domain/garage/settings";
import { SettingsForm } from "./SettingsForm";

export const metadata = { title: "Réglages · ParcSignal" };

export default async function ReglagesPage() {
  const { current } = await currentMembership();
  if (!current) redirect("/");
  if (current.role !== "OWNER") {
    return (
      <main className="mx-auto max-w-md px-5 py-12">
        <h1 className="text-3xl font-extrabold">Réglages</h1>
        <p className="mt-4">Seul le propriétaire du garage peut modifier la charte et les règles.</p>
        <Link href="/" className="btn-ghost mt-6">
          Retour au parc
        </Link>
      </main>
    );
  }

  const garage = await db.garage.findUniqueOrThrow({
    where: { id: current.garageId },
    include: { brand: true, textTemplate: true, rules: true },
  });
  const settings = parseGarageSettings(garage.settings);
  const rules = garage.rules.map(parseRule);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8">
      <header>
        <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">
          ← Mon parc
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold">Réglages · {garage.name}</h1>
      </header>
      <nav className="grid grid-cols-2 gap-3">
        <Link href="/reglages/meta" className="btn btn-ghost">
          Facebook et Instagram
        </Link>
        <Link href="/abonnement" className="btn btn-ghost">
          Abonnement
        </Link>
        <Link href="/reglages/equipe" className="btn btn-ghost">
          Équipe
        </Link>
        <Link href="/reglages/site" className="btn btn-ghost">
          Site du garage
        </Link>
      </nav>
      <SettingsForm
        initial={{
          name: garage.name,
          city: garage.city,
          postalAddress: garage.postalAddress ?? "",
          phone: garage.phone ?? "",
          wazeQuery: garage.wazeQuery ?? "",
          accessDirections: garage.accessDirections ?? "",
          openingHours: garage.openingHours.join("\n"),
          openingHoursShort: garage.openingHoursShort ?? "",
          fixedMentions: (garage.brand?.fixedMentions ?? []).join("\n"),
          template: garage.textTemplate?.body ?? "",
          ...formFromRules(rules),
          instagram: settings.channels.instagram,
          facebook: settings.channels.facebook,
          maskPlates: settings.maskPlates,
        }}
      />
    </main>
  );
}

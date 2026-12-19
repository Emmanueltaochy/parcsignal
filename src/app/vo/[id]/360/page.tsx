import Link from "next/link";
import { requireVehicle } from "@/server/vehicle";
import { listSpins } from "@/server/spin";
import { SpinCapture } from "./SpinCapture";

export const metadata = { title: "Vue 360° · ParcSignal" };

export default async function SpinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { vehicle } = await requireVehicle(id);
  const spins = await listSpins(vehicle);
  const title = [vehicle.make, vehicle.model].filter(Boolean).join(" ");
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-6">
      <header>
        <Link href={`/vo/${vehicle.id}`} className="inline-flex min-h-12 items-center font-semibold underline">
          ← Fiche {title}
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold">Vue 360°</h1>
        <p className="mt-1 text-moss">Une courte vidéo suffit : ParcSignal la transforme en vue qu’on fait tourner au doigt sur votre site.</p>
      </header>
      <SpinCapture vehicleId={vehicle.id} title={title} spins={spins} />
    </main>
  );
}

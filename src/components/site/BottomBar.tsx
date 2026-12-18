import { TrackedLink } from "./Track";
import { CarIcon, MailIcon, MapIcon, PhoneIcon, WhatsAppIcon } from "./Icons";

/**
 * Barre du bas, toujours visible sur téléphone : les 4 gestes qui font venir un client au garage.
 * Le bouton de droite, en couleur du garage, est l'action principale de la page.
 */
export function BottomBar({
  garage,
  vehicle = null,
  tel,
  whatsapp,
  directions,
  main,
}: {
  garage: string;
  vehicle?: string | null;
  tel: string | null;
  whatsapp: string | null;
  directions: string;
  main: { href: string; label: string; icon: "car" | "mail" };
}) {
  const item = "flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold";
  return (
    <nav aria-label="Contacter le garage" className="site-bottombar fixed inset-x-0 bottom-0 z-40 flex border-t border-black/10 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(0,0,0,.08)] md:hidden">
      {tel && (
        <TrackedLink garage={garage} vehicle={vehicle} kind="CALL" href={tel} className={item}>
          <PhoneIcon />
          Appeler
        </TrackedLink>
      )}
      {whatsapp && (
        <TrackedLink garage={garage} vehicle={vehicle} kind="WHATSAPP" href={whatsapp} className={item}>
          <WhatsAppIcon />
          WhatsApp
        </TrackedLink>
      )}
      <TrackedLink garage={garage} vehicle={vehicle} kind="DIRECTIONS" href={directions} className={item}>
        <MapIcon />
        Itinéraire
      </TrackedLink>
      <a href={main.href} className={`${item} m-1.5 rounded-xl bg-[var(--site-primary)] text-[var(--site-on-primary)]`}>
        {main.icon === "car" ? <CarIcon /> : <MailIcon />}
        {main.label}
      </a>
    </nav>
  );
}

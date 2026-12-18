"use client";

type Kind = "CALL" | "WHATSAPP" | "DIRECTIONS";

/** Compte le clic (Appeler, WhatsApp, Itinéraire) sans retarder l'ouverture du lien. */
export function track(garage: string, vehicle: string | null, kind: Kind) {
  const body = JSON.stringify({ garage, vehicle, kind });
  try {
    if (!navigator.sendBeacon?.("/api/site/contact", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/site/contact", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
    }
  } catch {
    // Le suivi ne doit jamais empêcher le client de joindre le garage.
  }
}

export function TrackedLink({
  garage,
  vehicle = null,
  kind,
  href,
  className,
  children,
  label,
}: {
  garage: string;
  vehicle?: string | null;
  kind: Kind;
  href: string;
  className?: string;
  children: React.ReactNode;
  label?: string;
}) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      className={className}
      aria-label={label}
      onClick={() => track(garage, vehicle, kind)}
      {...(external ? { target: "_blank", rel: "noopener" } : {})}
    >
      {children}
    </a>
  );
}

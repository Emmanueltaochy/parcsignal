"use client";

import { usePathname } from "next/navigation";

/** Le bandeau « mode démo » et les éléments de l'appli ne s'affichent pas sur les sites des garages. */
export function HideOnPublicSite({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return path?.startsWith("/site/") ? null : <>{children}</>;
}

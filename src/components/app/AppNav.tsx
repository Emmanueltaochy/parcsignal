import { auth } from "@/auth";
import { currentMembership } from "@/lib/session";
import { hasPermission } from "@/domain/team/permissions";
import { BottomNav, type NavItem } from "./BottomNav";

/**
 * Barre de navigation fixe en bas de l'écran (téléphone et tablette), selon les autorisations.
 * Rien pour un visiteur non connecté ni sur les sites des garages.
 */
export async function AppNav() {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) return null;
  const { current } = await currentMembership().catch(() => ({ current: null }));
  if (!current) return null;
  const may = (p: Parameters<typeof hasPermission>[1]) => hasPermission(current, p);
  const items: NavItem[] = [
    { href: "/", label: "Accueil", icon: "home" },
    ...(may("stock") ? [{ href: "/stock", label: "Stock", icon: "stock" } as const] : []),
    ...(may("scan") ? [{ href: "/vo/nouveau", label: "Scanner", icon: "scan", main: true } as const] : []),
    ...(may("leads") ? [{ href: "/prospects", label: "Prospects", icon: "leads" } as const] : []),
    ...(current.role === "OWNER" ? [{ href: "/reglages", label: "Réglages", icon: "settings" } as const] : []),
  ];
  return <BottomNav items={items} />;
}

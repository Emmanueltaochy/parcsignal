"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Rafraîchit la page toutes les 2 s tant que des supports sont en préparation. */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [active, router]);
  return null;
}

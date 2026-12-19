import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DemoBanner } from "@/components/DemoBanner";
import { ServiceWorker } from "@/components/ServiceWorker";
import { HideOnPublicSite } from "@/components/HideOnPublicSite";
import { AppNav } from "@/components/app/AppNav";

export const metadata: Metadata = {
  title: "ParcSignal",
  description: "Le studio des marchands VO",
  appleWebApp: { capable: true, title: "ParcSignal", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#20252a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh antialiased">
        <HideOnPublicSite>
          <DemoBanner />
        </HideOnPublicSite>
        {children}
        <AppNav />
        <ServiceWorker />
      </body>
    </html>
  );
}

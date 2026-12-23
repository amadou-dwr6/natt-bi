import "@fontsource-variable/figtree";
import "@fontsource/caprasimo";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Avis } from "@/composants/formulaire";
import { BandeSimulation } from "@/composants/elements";

export const metadata: Metadata = {
  title: { default: "Calebasse, la tontine en confiance", template: "%s · Calebasse" },
  description:
    "Suivez votre tontine à plusieurs : cotisations, tours, versements et journal vérifiable. Paiements simulés, aucun argent réel.",
};
export const viewport: Viewport = { themeColor: "#2e1220", width: "device-width", initialScale: 1 };

export default function Racine({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh font-sans antialiased">
        <BandeSimulation />
        {children}
        <Avis />
      </body>
    </html>
  );
}

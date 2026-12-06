import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import SiteShell from "../components/site-shell";

export const metadata: Metadata = {
  title: { default: "GPSkill", template: "%s · GPSkill" },
  icons: { icon: "/gpskill-icon.svg", apple: "/logo.png" },
  description: "Reliez vos compétences à leurs preuves et aux attentes du marché.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fr">
      <body><SiteShell>{children}</SiteShell></body>
    </html>
  );
}

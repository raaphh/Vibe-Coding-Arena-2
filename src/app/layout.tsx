import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import SiteShell from "../components/site-shell";

export const metadata: Metadata = {
  title: { default: "SkillTrack", template: "%s · SkillTrack" },
  description: "Reliez vos compétences à leurs preuves et aux attentes du marché.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body><SiteShell>{children}</SiteShell></body>
    </html>
  );
}

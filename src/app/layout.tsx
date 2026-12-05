import type { Metadata } from "next";
import Link from "next/link";
import { ChartNoAxesColumnIncreasing } from "lucide-react";
import "@fontsource-variable/dm-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SkillTrack", template: "%s · SkillTrack" },
  description: "Reliez vos compétences à leurs preuves et aux attentes du marché.",
};

const navigation = [
  ["Profil", "/onboarding"],
  ["Tableau de bord", "/dashboard"],
  ["Marché", "/marche"],
  ["Opportunités", "/opportunites"],
  ["Coach", "/coach"],
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-5 sm:px-8">
            <Link href="/" className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <ChartNoAxesColumnIncreasing aria-hidden className="size-8 rounded-lg bg-primary p-1.5 text-white" />
              skilltrack.
            </Link>
            <nav aria-label="Navigation principale" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {navigation.map(([label, href]) => <Link key={href} href={href} className="hover:text-primary hover:underline">{label}</Link>)}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-16">{children}</main>
        <footer className="mx-auto max-w-6xl px-5 pb-8 text-sm text-muted-foreground sm:px-8">
          Démonstration · Profil, preuves et offres fictifs. Les scores indiquent la part des compétences demandées présentes dans le profil.
        </footer>
      </body>
    </html>
  );
}

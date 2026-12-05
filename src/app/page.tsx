import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getDemoMatches } from "@/server/demo";

export default function Home() {
  const [example] = getDemoMatches();
  return (
    <div className="grid items-center gap-10 py-8 md:grid-cols-[1.2fr_1fr] md:gap-16 md:py-16">
      <div>
        <Badge>Profil de démonstration</Badge>
        <h1 className="mt-5 max-w-xl text-5xl leading-[1.04] font-semibold tracking-tight sm:text-7xl">Du CV au prochain poste.</h1>
        <p className="my-7 max-w-md text-lg text-muted-foreground">Comparez les compétences issues d’un CV et de GitHub aux attentes d’une offre, puis choisissez quoi travailler.</p>
        <Link className="action" href="/onboarding">Explorer le profil <ArrowUpRight size={17} aria-hidden /></Link>
      </div>
      <section className="rounded-3xl bg-foreground p-8 text-white sm:p-10">
        <p className="mb-1 text-sm text-accent">Poste cible</p>
        <h2 className="text-2xl font-medium">{example.title}</h2>
        <div className="my-8 flex items-baseline gap-3"><strong className="text-6xl font-semibold">{example.matched.length}/{example.requiredSkills.length}</strong><span>compétences couvertes</span></div>
        <ul className="divide-y divide-white/20">{example.requiredSkills.map((skill) => (
          <li key={skill} className="flex justify-between gap-4 py-3 text-sm"><span>{skill}</span><span className="text-accent">{example.matched.includes(skill) ? "Présente" : "À travailler"}</span></li>
        ))}</ul>
      </section>
    </div>
  );
}

import { demoOffers, demoSkills } from "@/server/demo";
import { getLinkedInSettings } from "@/server/integrations/linkedin";
import CvImport from "./cv-import";
import GitHubImport from "./github-import";
import MarketFit from "./market-fit";

export const metadata = { title: "Profil" };

export default async function Onboarding({ searchParams }: PageProps<"/onboarding">) {
  const { account, github, linkedin } = await searchParams;

  return (
    <>
      <h1 className="page-heading">Préparer mon profil</h1>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <CvImport
          confirmation={typeof account === "string" ? account : undefined}
          linkedinEnabled={Boolean(getLinkedInSettings())}
          linkedinStatus={typeof linkedin === "string" ? linkedin : undefined}
        />
        <GitHubImport authorization={typeof github === "string" ? github : undefined} />
      </div>
      <MarketFit />
      <section className="panel mt-5 max-w-2xl">
        <h2 className="text-xl font-semibold">Profil de démonstration</h2>
        <p className="mt-2 text-muted-foreground">Le CV et les dépôts GitHub de cet exemple fournissent trois compétences. Choisissez un poste pour voir les écarts.</p>
        <ul className="my-5 divide-y divide-border">{demoSkills.map((skill) => (
          <li key={skill.name} className="flex justify-between py-3"><strong>{skill.name}</strong><span>{skill.source}</span></li>
        ))}</ul>
        <form action="/dashboard" className="grid gap-3">
          <label htmlFor="offer" className="font-semibold">Poste cible</label>
          <select id="offer" name="offre" className="rounded-lg border border-input bg-card p-3">{demoOffers.map((offer) => <option key={offer.id} value={offer.id}>{offer.title}</option>)}</select>
          <button className="action mt-2 justify-self-start">Voir mon tableau de bord</button>
        </form>
      </section>
    </>
  );
}

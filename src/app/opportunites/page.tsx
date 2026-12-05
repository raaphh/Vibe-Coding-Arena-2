import Link from "next/link";
import { getDemoMatches } from "@/server/demo";

export const metadata = { title: "Opportunités" };

export default function Opportunities() {
  const matches = getDemoMatches().sort((a, b) => (b.coverage ?? 0) - (a.coverage ?? 0));
  return (
    <>
      <h1 className="page-heading">Opportunités</h1>
      <p className="mb-6 text-muted-foreground">Offres classées selon les compétences du profil de démonstration.</p>
      <ol className="grid gap-4">{matches.map((offer) => (
        <li className="panel flex flex-wrap items-center justify-between gap-3" key={offer.id}>
          <div><h2 className="text-xl font-semibold"><Link className="hover:underline" href={`/dashboard?offre=${offer.id}`}>{offer.title}</Link></h2><p>{offer.company}</p></div>
          <p>{offer.coverage} % de couverture</p>
        </li>
      ))}</ol>
    </>
  );
}

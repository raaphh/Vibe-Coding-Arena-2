import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { demoOffers } from "@/server/demo";

export const metadata = { title: "Marché" };

export default function Market() {
  return (
    <>
      <h1 className="page-heading">Marché de l’emploi</h1>
      <div className="grid gap-5 md:grid-cols-2">{demoOffers.map((offer) => (
        <article className="panel" key={offer.id}>
          <p className="text-sm text-muted-foreground">{offer.company}</p>
          <h2 className="my-2 text-2xl font-semibold">{offer.title}</h2>
          <ul className="my-5 flex flex-wrap gap-2">{offer.requiredSkills.map((skill) => <li key={skill}><Badge>{skill}</Badge></li>)}</ul>
          <Link className="font-semibold text-primary underline" href={`/dashboard?offre=${offer.id}`}>Comparer au profil</Link>
        </article>
      ))}</div>
    </>
  );
}

import type { Goal } from "@/features/ai/projection";
import { demoCvs } from "@/server/demo-projection";
import { demoOffers } from "@/server/demo";

export function GoalForm({ goal, cvId }: { goal: Goal; cvId: string }) {
  const field = "mt-1 block w-full rounded-lg border border-input bg-card p-2";
  return (
    <form action="/coach" className="panel mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <input type="hidden" name="analyser" value="1" />
      <label>CV fictif<select className={field} name="cv" defaultValue={cvId}>
        {demoCvs.map(cv => <option key={cv.id} value={cv.id}>{cv.label}</option>)}
      </select></label>
      <label>Poste actuel<input className={field} required maxLength={120} name="currentRole" defaultValue={goal.currentRole} /></label>
      <label>Poste cible<select className={field} name="offre" defaultValue={goal.target}>
        {demoOffers.map(offer => <option key={offer.id} value={offer.id}>{offer.title}</option>)}
      </select></label>
      <label>Secteur cible<input className={field} required maxLength={120} name="sector" list="secteurs" defaultValue={goal.sector} /></label>
      <datalist id="secteurs"><option>Numérique</option><option>Services</option></datalist>
      <label>Horizon en mois<input className={field} type="number" min={1} max={36} required name="months" defaultValue={goal.months} /></label>
      <label>Localisation<input className={field} required maxLength={120} name="location" list="lieux" defaultValue={goal.location} /></label>
      <datalist id="lieux"><option>Bruxelles</option><option>Lille</option></datalist>
      <button className="action justify-self-start">Évaluer mon objectif</button>
    </form>
  );
}

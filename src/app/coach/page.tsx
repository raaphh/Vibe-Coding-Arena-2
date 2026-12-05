import { notFound } from "next/navigation";
import { demoProjection } from "@/server/demo-projection";
import { GoalForm } from "@/components/coach/goal-form";
import { CoachReport } from "@/components/coach/report";

export const metadata = { title: "Coach prédictif" };
export default async function Coach({ searchParams }: PageProps<"/coach">) {
  const query = await searchParams;
  const scenario = demoProjection(query);
  if (!scenario) notFound();
  const { goal, cv, queryString } = scenario;
  return <>
    <h1 className="page-heading">Coach prédictif</h1>
    <GoalForm goal={goal} cvId={cv.id} />
    <CoachReport key={queryString} queryString={queryString} generate={query.analyser === "1"} input={{ goal, cv }} />
  </>;
}

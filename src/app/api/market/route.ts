import { demoOffers } from "@/server/demo";

export function GET() {
  return Response.json({ source: "demo", offers: demoOffers });
}

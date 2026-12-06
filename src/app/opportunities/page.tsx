import { Target } from "lucide-react";
import AppSidebar from "@/components/app-sidebar";
import AgentGap from "./agent-gap";

export const metadata = { title: "Opportunités" };

export default function OpportunitiesPage() {
  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2 bg-[#f5f7fb] text-[#202c43]">
      <div className="flex min-h-screen">
        <AppSidebar />
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1500px] space-y-4 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
            <header className="flex items-start gap-4 rounded-2xl bg-[#243d78] p-5 text-white shadow-sm sm:p-6">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15" aria-hidden="true"><Target size={23} /></span>
              <div>
                <p className="text-xs font-bold tracking-widest text-[#c8d8f8]">OPPORTUNITÉS</p>
                <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Votre écart avec le poste visé</h1>
                <p className="mt-2 text-sm leading-6 text-[#e2eaff]">
                  Choisissez un poste et un niveau pour comparer votre profil à des annonces récentes en France.
                  Vos compétences sont reprises de l’analyse de votre CV, ou saisies à la main.
                </p>
              </div>
            </header>
            <AgentGap />
          </div>
        </main>
      </div>
    </div>
  );
}

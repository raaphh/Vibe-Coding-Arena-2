import AppSidebar from "@/components/app-sidebar";
import type { ReactNode } from "react";
import { Check, FileBadge2, LockKeyhole, Sparkles, Target } from "lucide-react";
import CvImport from "./cv-import";
import MarketFit from "./market-fit";

export const metadata = { title: "Profil" };

export default function Onboarding() {
  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2 bg-[#f5f7fb] text-[#202c43]">
      <div className="flex min-h-screen">
        <AppSidebar />

        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1500px] space-y-7 px-5 py-7 sm:px-8 lg:px-12 lg:py-9">
            <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#294783] via-[#315395] to-[#3e64a8] p-6 text-white shadow-[0_14px_35px_rgba(35,62,111,0.16)] sm:p-9">
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="max-w-3xl">
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold tracking-[0.14em] text-[#e2eaff]"><Sparkles size={14} /> VOTRE PASSEPORT PROFESSIONNEL</span>
                  <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Préparons votre profil</h1>
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-[#e0e8fa] sm:text-base">Importez votre CV, relisez le texte masqué, puis découvrez les compétences et métiers qui correspondent à votre parcours. Aucun compte n’est nécessaire.</p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-sm">
                  <p className="text-xs font-medium text-[#d5e0f6]">Votre parcours</p><p className="mt-1 text-2xl font-semibold">3 étapes</p>
                  <div className="mt-3 flex gap-1.5" aria-label="3 étapes"><i className="h-1.5 w-10 rounded-full bg-[#f4b17c]" /><i className="h-1.5 w-10 rounded-full bg-white/30" /><i className="h-1.5 w-10 rounded-full bg-white/30" /></div>
                </div>
              </div>
              <div className="mt-8 grid gap-3 border-t border-white/15 pt-5 sm:grid-cols-3">
                <Step number="01" title="Importez le CV" text="PDF, DOC ou DOCX" active />
                <Step number="02" title="Relisez le texte" text="Masquez vos données personnelles" />
                <Step number="03" title="Lancez l’analyse" text="Compétences et métiers cibles" />
              </div>
            </section>

            <div className="space-y-3">
              <SectionIntro number="01" icon={<FileBadge2 size={18} />} title="Votre parcours" text="Importez votre CV sans créer de compte. Vous pourrez télécharger le texte masqué." />
              <CvImport />
            </div>

            <div className="space-y-3">
              <SectionIntro number="02" icon={<Target size={18} />} title="Votre analyse de profil" text="L’analyse utilise le texte de CV présent dans cette session et ne nécessite aucune connexion externe." />
              <MarketFit />
            </div>

            <p className="flex items-center gap-2 pb-2 text-xs text-[#8992a1]"><LockKeyhole size={14} /> L’import et l’export fonctionnent sans compte ; effacez votre CV quand vous avez terminé.</p>
          </div>
        </main>
      </div>
    </div>
  );
}

function SectionIntro({ number, icon, title, text }: { number: string; icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#eaf0fc] text-[#34589e]">{icon}</span>
      <div className="min-w-0 flex-1"><p className="text-[10px] font-bold tracking-[0.12em] text-[#5871a5]">ÉTAPE {number}</p><h2 className="text-base font-semibold text-[#26344f]">{title}</h2><p className="text-xs leading-5 text-[#778195]">{text}</p></div>
    </div>
  );
}

function Step({ number, title, text, active = false }: { number: string; title: string; text: string; active?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold ${active ? "bg-[#f4b17c] text-[#293f6e]" : "bg-white/10 text-white"}`}>{active ? <Check size={16} /> : number}</span>
      <span><b className={`block text-sm ${active ? "text-white" : "text-[#e0e8fa]"}`}>{title}</b><small className="text-xs text-[#c8d5ef]">{text}</small></span>
    </div>
  );
}

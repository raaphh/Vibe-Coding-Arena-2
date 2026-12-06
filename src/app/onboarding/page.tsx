import AppSidebar from "@/components/app-sidebar";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check, FileBadge2, Target } from "lucide-react";
import CvImport from "./cv-import";
import MarketFit from "./market-fit";
import styles from "./page.module.css";

export const metadata = { title: "Profil" };

export default function Onboarding() {
  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2 bg-[#f5f7fb] text-[#202c43]">
      <div className="flex min-h-screen">
        <AppSidebar />

        <main className={`${styles.profile} min-w-0 flex-1`}>
          <div className="mx-auto max-w-[1500px] space-y-7 px-5 py-7 sm:px-8 lg:px-12 lg:py-9">
            <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#294783] via-[#315395] to-[#3e64a8] p-6 text-white shadow-[0_14px_35px_rgba(35,62,111,0.16)] sm:p-9">
              <div className="grid gap-8 lg:grid-cols-[1fr_320px] lg:items-center">
                <div className="max-w-2xl">
                  <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Préparons votre profil</h1>
                  <p className="mt-3 text-sm leading-6 text-[#e0e8fa] sm:text-base">Le CV de démonstration est déjà chargé et masqué. Lancez l’analyse pour découvrir les compétences et métiers qui correspondent au parcours.</p>
                </div>

                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <p className="mb-4 text-[10px] font-bold tracking-[0.12em] text-[#c8d5ef]">PARCOURS EN 3 ÉTAPES</p>
                  <ol className="space-y-5">
                    <Step number="01" title="CV prêt" text="Texte masqué prérempli" active />
                    <Step number="02" title="Lancez l’analyse" text="Compétences et métiers cibles" />
                    <Step number="03" title="Trouvez vos opportunités" text="Écarts et formations" last />
                  </ol>
                </div>
              </div>
            </section>

            <div className="space-y-3">
              <SectionIntro number="01" icon={<FileBadge2 size={18} />} title="Votre parcours" text="Vous pouvez aussi importer votre propre CV." />
              <CvImport />
            </div>

            <div className="space-y-3">
              <SectionIntro number="02" icon={<Target size={18} />} title="Votre analyse de profil" />
              <MarketFit />
              <Link href="/opportunities" className="action inline-flex items-center gap-2">
                Étape suivante : mes opportunités <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

/* SectionIntro et Step : inchangés */

function SectionIntro({ number, icon, title, text }: { number: string; icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#eaf0fc] text-[#34589e]">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold tracking-[0.12em] text-[#5871a5]">ÉTAPE {number}</p>
        <h2 className="text-base font-semibold text-[#26344f]">{title}</h2>
        {text && <p className="text-xs leading-5 text-[#778195]">{text}</p>}
      </div>
    </div>
  );
}

function Step({ number, title, text, active = false, last = false }: { number: string; title: string; text: string; active?: boolean; last?: boolean }) {
  return (
    <li className="relative flex items-center gap-4">
      {!last && <span aria-hidden className="absolute left-[17px] top-9 h-5 w-px bg-white/25" />}
      <span className={`relative grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold ring-4 ring-white/10 ${active ? "bg-[#f4b17c] text-[#293f6e]" : "bg-white/15 text-white"}`}>{active ? <Check size={16} /> : number}</span>
      <span className="min-w-0">
        <b className={`block text-sm ${active ? "text-white" : "text-[#e0e8fa]"}`}>{title}</b>
        <small className="text-xs text-[#c8d5ef]">{text}</small>
      </span>
    </li>
  );
}

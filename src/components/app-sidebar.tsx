"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BriefcaseBusiness,
  Code2,
  FileBadge2,
  House,
  LockKeyhole,
  Settings,
  Share2,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";

const items = [
  { label: "Tableau de bord", href: "/dashboard", icon: House },
  { label: "Profil", href: "/onboarding", icon: FileBadge2 },
  { label: "Marché", href: "/marche", icon: TrendingUp },
  { label: "Coach prédictif", href: "/coach", icon: Target },
  { label: "Opportunités", href: "/opportunites", icon: BriefcaseBusiness, count: "186" },
];

export default function AppSidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-[296px] shrink-0 flex-col bg-[#1e3264] px-4 py-7 text-white lg:flex">
      <Link href="/dashboard" className="mb-12 flex items-center gap-3 px-3 text-[25px] font-bold tracking-tight">
        <span className="grid size-10 place-items-center rounded-xl border-2 border-white/80 text-[#f4b17c]">◆</span>
        SkillTrack
      </Link>
      <p className="mb-4 px-4 text-xs font-extrabold tracking-[0.12em] text-[#aebcdd]">ESPACE CARRIÈRE</p>
      <nav aria-label="Espace carrière" className="space-y-1">
        {items.map(({ label, href, icon: Icon, count }) => {
          const active = pathname === (href.includes("#") ? href.split("#")[0] : href);
          return (
            <Link key={label} href={href} aria-current={active ? "page" : undefined}
              style={active ? { color: "#263e78" } : undefined}
              className={`flex min-h-12 items-center gap-4 rounded-xl px-4 text-[15px] transition ${active ? "bg-white font-semibold" : "text-[#d1d9ec] hover:bg-white/10 hover:text-white"}`}>
              <Icon size={19} aria-hidden="true" />
              <span className="flex-1">{label}</span>
              {count && <span className="rounded-full bg-[#e6a16f] px-2.5 py-1 text-xs font-bold text-white">{count}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto border-t border-white/15 pt-5">
        <p className="flex items-center gap-2 px-3 text-xs text-[#b8c5e1]"><LockKeyhole size={15} /> Vos données restent privées</p>
      </div>
    </aside>
  );
}

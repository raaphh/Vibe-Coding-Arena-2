"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BriefcaseBusiness, IdCard, LayoutGrid, LockKeyhole, LogOut, Target, TrendingUp } from "lucide-react";
import styles from "./app-shell.module.css";

export type ShellUser = { firstName: string; lastName: string; email: string };

const items = [
  { href: "/dashboard", label: "Tableau de bord", Icon: LayoutGrid },
  { href: "/marche", label: "Marché", Icon: TrendingUp },
  { href: "/passeport", label: "Passeport", Icon: IdCard },
  { href: "/coach", label: "Coach prédictif", Icon: Target },
  { href: "/opportunites", label: "Opportunités", Icon: BriefcaseBusiness },
];

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
}

export default function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const fullName = `${user.firstName} ${user.lastName}`;

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/");
    }
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link href="/" className={styles.brand} aria-label="SkillTrack, accueil">
          <svg width="34" height="34" viewBox="0 0 96 96" aria-hidden="true">
            <rect x="20" y="20" width="56" height="56" rx="15" transform="rotate(45 48 48)" fill="none" stroke="#fff" strokeWidth="6" />
            <circle cx="48" cy="48" r="11" fill="#F4B17C" />
          </svg>
          SkillTrack
        </Link>
        <p className={styles.section}>ESPACE CARRIÈRE</p>
        <nav aria-label="Navigation principale" className={styles.nav}>
          {items.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} className={active ? `${styles.link} ${styles.active}` : styles.link} aria-current={active ? "page" : undefined}>
                <Icon size={18} aria-hidden /> {label}
              </Link>
            );
          })}
        </nav>
        <p className={styles.privacy}><LockKeyhole size={14} aria-hidden /> Vos données restent privées</p>
      </aside>
      <div className={styles.content}>
        <header className={styles.topbar}>
          <div className={styles.who}>
            <span className={styles.avatar}>{initials(fullName)}</span>
            <span>
              <small>VOTRE PROFIL</small>
              <b>{fullName}</b>
            </span>
          </div>
          <button type="button" className={styles.logout} onClick={logout} disabled={busy}>
            <LogOut size={16} aria-hidden /> {busy ? "Déconnexion…" : "Se déconnecter"}
          </button>
        </header>
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}

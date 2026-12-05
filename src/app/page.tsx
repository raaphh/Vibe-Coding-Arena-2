"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  Check,
  FileCheck2,
  LockKeyhole,
  Menu,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import styles from "./page.module.css";

function Brand() {
  return (
    <a className={styles.brand} href="#accueil" aria-label="SkillTrack, accueil">
      <svg className={styles.brandMark} viewBox="0 0 42 42" fill="none" aria-hidden="true">
        <rect x="7.2" y="7.2" width="27.6" height="27.6" rx="8" transform="rotate(45 21 21)" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="21" cy="21" r="4.3" fill="#F4B17C" />
      </svg>
      <span>SkillTrack</span>
    </a>
  );
}

function DashboardPreview() {
  return (
    <div className={styles.previewShell} aria-label="Aperçu de l’espace SkillTrack">
      <div className={styles.previewWindow}>
        <aside className={styles.previewSidebar}>
          <div className={styles.previewBrand}><span className={styles.miniMark}><i /></span><b>SkillTrack</b></div>
          <small>ESPACE CARRIÈRE</small>
          <div className={`${styles.previewNav} ${styles.previewActive}`}><BarChart3 size={15} /> Vue d’ensemble</div>
          <div className={styles.previewNav}><TrendingUp size={15} /> Marché</div>
          <div className={styles.previewNav}><BriefcaseBusiness size={15} /> Opportunités</div>
          <div className={styles.previewNav}><Target size={15} /> Coach prédictif</div>
          <div className={styles.sidebarProfile}><span className={styles.avatar}>CM</span><span><b>Camille Martin</b><small>Développeuse web</small></span></div>
        </aside>
        <div className={styles.previewMain}>
          <header className={styles.previewTopbar}><div><span className={`${styles.avatar} ${styles.avatarSmall}`}>CM</span><span><small>VOTRE PROFIL</small><b>Camille Martin</b></span></div><span className={styles.privateTag}><LockKeyhole size={12} /> Privé</span></header>
          <div className={styles.previewContent}>
            <div className={styles.previewTitle}><div><span className={styles.eyebrow}>VUE D’ENSEMBLE</span><h3>Votre expérience fait la différence</h3></div><span className={styles.verified}><Check size={12} /> Profil analysé</span></div>
            <div className={styles.metrics}>
              <article><span>Score de préparation</span><b>72<small>/100</small></b><i className={styles.meter}><i /></i><small>Exemple de données</small></article>
              <article><span>Compétences</span><b>24</b><small><strong>8 vérifiées</strong> par une source</small></article>
              <article><span>Offres compatibles</span><b>18</b><small>Selon votre profil et votre objectif</small></article>
            </div>
            <div className={styles.previewPanels}>
              <article className={styles.chartCard}><span className={styles.eyebrow}>PROJECTION À 12 MOIS</span><h4>Votre trajectoire</h4><div className={styles.chart}><div className={styles.chartScale}><span>55 k€</span><span>50 k€</span><span>45 k€</span><span>40 k€</span></div><svg viewBox="0 0 430 150" preserveAspectRatio="none" aria-label="Exemple de projection"><path d="M8 126 C85 125 96 114 146 99 S225 78 258 62 S333 30 420 12" fill="none" stroke="#3B60B5" strokeWidth="4"/><path d="M8 126 C85 127 120 130 170 132 S260 137 420 140" fill="none" stroke="#CD7945" strokeWidth="3" strokeDasharray="7 7"/><path d="M8 126H420 M8 82H420 M8 44H420" fill="none" stroke="#E3E8F0" strokeWidth="1"/></svg></div><div className={styles.legend}><span><i /> Si vous agissez</span><span><i /> Si vous ne changez rien</span></div></article>
              <article className={styles.skillsCard}><span className={styles.eyebrow}>COMPÉTENCES CLÉS</span><h4>Votre socle aujourd’hui</h4><SkillBar label="JavaScript" value={86} /><SkillBar label="React" value={74} /><SkillBar label="Node.js" value={58} /><div className={styles.skillNote}><Sparkles size={14} /> Vos compétences transférables comptent aussi.</div></article>
            </div>
            <small className={styles.previewDisclaimer}>Illustration de démonstration · Les projections dépendent des données disponibles.</small>
          </div>
        </div>
      </div>
      <div className={styles.floatingProof}><span><ShieldCheck size={18} /></span><div><b>Vos preuves, votre choix</b><small>Vous décidez ce que vous partagez</small></div><Check size={16} /></div>
    </div>
  );
}

function SkillBar({ label, value }: { label: string; value: number }) {
  return <div className={styles.skillBar}><div><span>{label}</span><b>{value} %</b></div><i><i style={{ width: `${value}%` }} /></i></div>;
}

export default function Page() {
  const [menuOpen, setMenuOpen] = useState(false);
  const goToDashboard = () => {
    setMenuOpen(false);
    window.location.assign("/dashboard");
  };
  const goToOnboarding = () => {
    setMenuOpen(false);
    window.location.assign("/onboarding");
  };

  return (
    <div className={styles.page} id="accueil">
      <header className={styles.header}>
        <div className={styles.container + " " + styles.navWrap}>
          <Brand />
          <nav className={`${styles.nav} ${menuOpen ? styles.navOpen : ""}`} aria-label="Navigation principale">
            <a href="#fonctionnement" onClick={() => setMenuOpen(false)}>Comment ça marche</a>
            <a href="#bilan" onClick={() => setMenuOpen(false)}>Votre bilan</a>
            <a href="#confidentialite" onClick={() => setMenuOpen(false)}>Confidentialité</a>
            <div className={styles.mobileActions}><button type="button" onClick={goToDashboard}>Tableau de bord</button><button type="button" onClick={goToOnboarding}>Commencer sans compte <ArrowRight size={16} /></button></div>
          </nav>
          <div className={styles.headerActions}><button className={styles.loginButton} type="button" onClick={goToDashboard}>Tableau de bord</button><button className={styles.primaryButton} type="button" onClick={goToOnboarding}>Commencer sans compte <ArrowRight size={16} /></button></div>
          <button className={styles.menuButton} type="button" aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.container + " " + styles.heroGrid}>
            <div className={styles.heroCopy}><span className={styles.kicker}><i /> VOTRE ESPACE CARRIÈRE IT</span><h1>Votre expérience<br /><span>fait la différence.</span></h1><p>Comprenez la valeur de vos compétences, voyez ce que recherche le marché et découvrez votre prochaine étape.</p><div className={styles.heroActions}><button className={styles.primaryButton} type="button" onClick={goToOnboarding}>Faire mon bilan <ArrowRight size={18} /></button><a className={styles.secondaryButton} href="#fonctionnement">Découvrir SkillTrack <span>↓</span></a></div><div className={styles.assurances}><span><Check size={15} /> Un profil appuyé sur des preuves</span><span><LockKeyhole size={14} /> Vos données restent privées</span></div></div>
            <div className={styles.heroVisual}><div className={styles.orb} /><DashboardPreview /></div>
          </div>
          <div className={styles.container + " " + styles.heroFootnote}><b>UN BILAN CLAIR, DES PREUVES VÉRIFIABLES, UNE TRAJECTOIRE SOURCÉE.</b><span>Pour les professionnels de l’IT et celles et ceux qui y évoluent.</span></div>
        </section>

        <section className={styles.proofStrip}><div className={styles.container + " " + styles.proofGrid}><div className={styles.proofIntro}>Votre carrière mérite<br />une lecture plus claire.</div><Proof icon={<FileCheck2 size={19} />} title="Des preuves" text="Vos compétences reliées à des sources" /><Proof icon={<BarChart3 size={19} />} title="Des repères marché" text="Tendances, offres et métiers" /><Proof icon={<Target size={19} />} title="Une prochaine étape" text="Un plan adapté à votre objectif" /></div></section>

        <section className={styles.section} id="bilan"><div className={styles.container}><div className={styles.sectionHeading}><div><span className={styles.eyebrow}>UN PROFIL QUI VOUS RESSEMBLE</span><h2>Faites le point.<br /><span>Avancez avec confiance.</span></h2></div><p>Votre CV raconte une partie de votre parcours. SkillTrack rassemble vos expériences, projets et certifications pour vous aider à mieux comprendre ce que vous savez déjà faire.</p></div><div className={styles.benefitGrid}><Benefit icon={<Sparkles size={22} />} number="01" eyebrow="VOTRE PASSEPORT" title="Vos compétences, avec leurs preuves" text="Reliez votre expérience à des projets, certifications et sources vérifiables. Vous gardez la main sur ce que vous partagez." detail={<div className={styles.evidence}><span><Check size={13} /></span><div><b>Projet React</b><small>CV · texte masqué</small></div><strong>Vérifiée</strong></div>} /><Benefit icon={<TrendingUp size={22} />} number="02" eyebrow="LE MARCHÉ" title="Des tendances sourcées et datées" text="Explorez les métiers, compétences et technologies recherchés. Chaque indicateur doit vous aider à comprendre une évolution." detail={<div className={styles.marketMini}><span>React</span><i><b /></i><strong>En hausse</strong><small>Exemple d’indicateurs · Données à connecter</small></div>} /><Benefit icon={<Target size={22} />} number="03" eyebrow="VOTRE TRAJECTOIRE" title="Un plan qui part de votre objectif" text="Choisissez un poste, un secteur et un horizon. Identifiez les compétences à renforcer et les prochaines actions possibles." detail={<div className={styles.nextStep}><b>01</b><span><strong>Renforcer SQL</strong><small>Priorité pour votre objectif</small></span><ArrowRight size={17} /></div>} /></div></div></section>

        <section className={styles.process} id="fonctionnement"><div className={styles.container + " " + styles.processGrid}><div><span className={styles.eyebrow}>SIMPLE, À VOTRE RYTHME</span><h2>De votre parcours<br />à votre prochaine étape.</h2><p>Rassemblez les informations utiles pour prendre une décision éclairée sur la suite de votre carrière.</p><button className={styles.primaryButton} type="button" onClick={goToOnboarding}>Commencer mon bilan <ArrowRight size={17} /></button></div><div className={styles.steps}><Step number="01" icon={<FileCheck2 size={19} />} title="Importez votre parcours" text="Importez votre CV sans créer de compte." /><Step number="02" icon={<Sparkles size={19} />} title="Découvrez votre profil" text="Visualisez vos compétences, leur niveau et les éléments qui les appuient." /><Step number="03" icon={<Target size={19} />} title="Choisissez votre prochaine étape" text="Comparez votre profil au marché et construisez une trajectoire réaliste." /></div></div></section>

        <section className={styles.privacySection} id="confidentialite"><div className={styles.container + " " + styles.privacyCard}><span className={styles.privacyIcon}><ShieldCheck size={25} /></span><div><span className={styles.eyebrow}>VOUS GARDEZ LE CONTRÔLE</span><h2>Vos données professionnelles vous appartiennent.</h2><p>Choisissez les informations professionnelles que vous souhaitez conserver dans votre profil. Les indicateurs affichent leur source et leur date.</p></div><div className={styles.privacyPoints}><span><Check size={14} /> Partage à votre initiative</span><span><Check size={14} /> Sources visibles</span><span><Check size={14} /> Effacement du texte à tout moment</span></div></div></section>

        <section className={styles.ctaSection}><div className={styles.container + " " + styles.cta}><div><span className={styles.eyebrow}>VOTRE EXPÉRIENCE FAIT LA DIFFÉRENCE</span><h2>Prêt à voir votre parcours autrement ?</h2><p>Commencez par faire le point sur ce que vous savez déjà faire.</p></div><button className={styles.lightButton} type="button" onClick={goToOnboarding}>Commencer sans compte <ArrowRight size={18} /></button><div className={styles.ctaBars}><i /><i /><i /><i /></div></div></section>
      </main>

      <footer className={styles.footer}><div className={styles.container + " " + styles.footerTop}><div><Brand /><p>Un bilan clair, des preuves vérifiables,<br />une trajectoire sourcée.</p></div><nav><a href="#fonctionnement">Comment ça marche</a><a href="#bilan">Votre bilan</a><a href="#confidentialite">Confidentialité</a></nav><span><LockKeyhole size={14} /> Vos données restent privées</span></div><div className={styles.container + " " + styles.footerBottom}><span>© {new Date().getFullYear()} SkillTrack</span><span>Les indicateurs présentés en exemple ne constituent pas une estimation réelle.</span><a href="#accueil">Retour en haut ↑</a></div></footer>
      
    </div>
  );
}

function Proof({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className={styles.proofItem}><span>{icon}</span><div><b>{title}</b><small>{text}</small></div></div>;
}

function Benefit({ icon, number, eyebrow, title, text, detail }: { icon: ReactNode; number: string; eyebrow: string; title: string; text: string; detail: ReactNode }) {
  return <article className={styles.benefitCard}><span className={styles.benefitIcon}>{icon}</span><span className={styles.eyebrow}>{number} · {eyebrow}</span><h3>{title}</h3><p>{text}</p>{detail}</article>;
}

function Step({ number, icon, title, text }: { number: string; icon: ReactNode; title: string; text: string }) {
  return <div className={styles.step}><span className={styles.stepIcon}>{icon}</span><div><b>{title}</b><p>{text}</p></div><span className={styles.stepNumber}>{number}</span></div>;
}

import Image from "next/image";
import styles from "./brand-logo.module.css";

export default function BrandLogo({ compact = false, onDark = false }: { compact?: boolean; onDark?: boolean }) {
  return (
    <Image
      src="/gpskill-logo.svg"
      alt="GPSkill - Votre boussole carrière IT"
      width={460}
      height={140}
      unoptimized
      className={[styles.logo, compact ? styles.compact : "", onDark ? styles.onDark : ""].filter(Boolean).join(" ")}
    />
  );
}

import { requireUser } from "@/server/auth";
import { getProfileSkills } from "@/server/profile";
import styles from "../pages.module.css";

export const metadata = { title: "Passeport" };

const LEVELS: Record<string, number> = { "Débutant": 35, "Intermédiaire": 65, "Avancé": 85, "Expert": 95 };

export default async function Passport() {
  const user = await requireUser();
  const { skills } = getProfileSkills();
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
  const since = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(user.createdAt);

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>Passeport</h1>
        <p>Vos compétences et les preuves qui les appuient. Vous gardez la maîtrise de ce qui est visible.</p>
      </header>
      <section className={styles.identity}>
        <span className={styles.avatar} aria-hidden>{initials}</span>
        <div>
          <h2>{user.firstName} {user.lastName}</h2>
          <p>{user.email} · Membre depuis le {since}</p>
        </div>
      </section>
      <section className={styles.card}>
        <p className={styles.eyebrow}>COMPÉTENCES</p>
        <h2>Niveau actuel et preuves</h2>
        <ul className={styles.list}>
          {skills.map((skill) => (
            <li className={styles.row} key={skill.name} style={{ alignItems: "stretch", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <h3>{skill.name}</h3>
                <span className={styles.muted}>{skill.level}</span>
              </div>
              <i className={styles.bar} role="presentation"><i style={{ width: `${LEVELS[skill.level] ?? 50}%` }} /></i>
              <span className={styles.muted}>{skill.source} · {skill.evidence}</span>
            </li>
          ))}
        </ul>
      </section>
      <p className={styles.note}>Compétences de démonstration : l’import de votre CV et de vos dépôts les remplacera.</p>
    </div>
  );
}

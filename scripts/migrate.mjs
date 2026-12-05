// Applique db/schema.sql sur la base indiquée par DATABASE_URL.
// Usage : DATABASE_URL="postgres://..." npm run db:migrate
import { readFileSync } from "node:fs";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL est manquante. Exemple : DATABASE_URL=postgres://user:mdp@hote/base npm run db:migrate");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("Schéma appliqué : tables users et sessions prêtes.");
} finally {
  await client.end();
}

# SkillTrack

SkillTrack compare les compétences d’un profil aux exigences d’un poste. Les pages React et les routes API partagent une seule application Next.js en TypeScript. [PDF d’architecture](./SkillTrack_Architecture.pdf)

## Démarrer en local

Avec **Node.js 24** et npm, depuis la racine du dépôt :

```sh
npm ci
npm run dev
```

Ouvrir [localhost:3000](http://localhost:3000), choisir **Explorer le profil**, puis un poste cible pour voir les compétences couvertes et manquantes. La démo utilise un profil et des offres fictifs. Aucune clé API n’est nécessaire.

## Où travailler

| Module | Emplacement |
| --- | --- |
| Interface React, Tailwind et shadcn/ui | Pages dans `src/app/`, composants partagés dans `src/components/ui/` |
| Backend et matching | Routes dans `src/app/api/`, validation Zod et calcul de couverture dans `src/features/matching/` |
| Données | Exemples JSON dans `src/data/demo/`, schéma des profils dans `supabase/migrations/` |
| IA et services externes | Clients OpenAI, GitHub et Supabase dans `src/server/integrations/` |

**API disponible.** `GET /api/market` liste les offres. `POST /api/matching` accepte par exemple `{"offerId":"frontend","skills":["React","TypeScript"]}` et renvoie les compétences présentes, les écarts et le pourcentage de couverture.

**Coach Vercel AI Gateway.** Utiliser une équipe AI Gateway en Free Tier, avec recharge automatique désactivée et sans achat de crédits. Créer une clé AI Gateway et ajouter `AI_GATEWAY_API_KEY` à `.env.local` pour le développement ou aux variables serveur du projet Vercel pour le déploiement. Redémarrer ou redéployer après configuration. Dans `/coach`, le bouton de génération envoie le poste et les compétences au modèle `nvidia/nemotron-3.5-lightning-free`. Un exercice de démonstration reste accessible si la génération est indisponible. [Tarification Vercel](https://vercel.com/docs/ai-gateway/pricing)

**Autres intégrations.** L’extraction de compétences utilise OpenAI. GitHub utilise le jeton OAuth de l’utilisateur. Appliquer la migration SQL avant de sauvegarder les profils dans Supabase.

**Vérifier ses changements.** Exécuter `npm run lint`, `npm run typecheck` et `npm run build`. Pour Vercel, utiliser la racine du dépôt et le préréglage Next.js avec Node.js 24.

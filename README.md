# SkillTrack

SkillTrack compare les compétences d’un profil aux exigences d’un poste. Les pages React et les routes API partagent une seule application Next.js en TypeScript. [PDF d’architecture](./SkillTrack_Architecture.pdf)

## Démarrer en local

Avec **Node.js 24** et npm, depuis la racine du dépôt :

```sh
npm ci
npm run dev
```

Ouvrir [localhost:3000](http://localhost:3000), choisir **Explorer le profil**, puis un poste cible pour voir les compétences couvertes et manquantes. La démo utilise un profil et des offres fictifs. Le coach sourcé nécessite une clé Vercel AI Gateway.

## Où travailler

| Module | Emplacement |
| --- | --- |
| Interface React, Tailwind et shadcn/ui | Pages dans `src/app/`, composants partagés dans `src/components/ui/` |
| Backend et matching | Routes dans `src/app/api/`, validation Zod et calcul de couverture dans `src/features/matching/` |
| Données | Exemples JSON dans `src/data/demo/`, schéma des profils dans `supabase/migrations/` |
| IA et services externes | Clients OpenAI, GitHub et Supabase dans `src/server/integrations/` |

**API disponible.** `GET /api/market` liste les offres. `POST /api/matching` accepte par exemple `{"offerId":"frontend","skills":["React","TypeScript"]}` et renvoie les compétences présentes, les écarts et le pourcentage de couverture.

**Coach Vercel AI Gateway.** Utiliser une équipe AI Gateway en Free Tier, avec recharge automatique désactivée et sans achat de crédits. Créer une clé AI Gateway et ajouter `AI_GATEWAY_API_KEY` à `.env.local` pour le développement ou aux variables serveur du projet Vercel pour le déploiement. Redémarrer ou redéployer après configuration. Dans `/coach`, le bouton de génération envoie le poste et les compétences au modèle `nvidia/nemotron-3.5-lightning-free`. Le coach signale les erreurs de configuration ou de quota. [Tarification Vercel](https://vercel.com/docs/ai-gateway/pricing)

**Autres intégrations.** L’extraction de compétences utilise OpenAI. GitHub utilise le jeton OAuth de l’utilisateur. Appliquer la migration SQL avant de sauvegarder les profils dans Supabase.

**Vérifier ses changements.** Exécuter `npm run lint`, `npm run typecheck` et `npm run build`. Pour Vercel, utiliser la racine du dépôt et le préréglage Next.js avec Node.js 24.

## Coach prédictif

Sur `/coach`, choisir un des trois CV fictifs, renseigner l’objectif et cliquer sur **Évaluer mon objectif**. Le lien vers le tableau de bord conserve le scénario. Le navigateur conserve le rapport pendant six heures dans la session pour retrouver le même résultat au tableau de bord.

Le module d’import peut appeler `POST /api/coach/projection` avec le CV déjà extrait et le formulaire. Exemple de corps JSON :

```json
{
  "cv": { "skills": [{ "name": "SQL" }] },
  "goal": {
    "currentRole": "Assistant administratif",
    "target": "data",
    "sector": "Numérique",
    "months": 6,
    "location": "Bruxelles"
  }
}
```

Pour `data` et `frontend`, le serveur lit la fiche métier ESCO et recherche des formations francophones dans Microsoft Learn. L’IA compare les compétences essentielles avec le CV, classe les priorités, estime qualitativement la faisabilité et relie les formations aux écarts. La couverture d’une formation est la part des compétences manquantes auxquelles le modèle la rattache. Les identifiants sont vérifiés avant affichage ; les titres et les liens viennent des sources.

Pour le numérique en Belgique et en France, Eurostat fournit les postes vacants et occupés au niveau national (NACE J). Les variations comparent le dernier trimestre disponible au même trimestre de l’année précédente. Les volumes locaux d’annonces restent indisponibles. L’absence de source métier ou de réponse IA valide empêche la production du rapport ; les autres sources peuvent être partiellement indisponibles.

Les tests du contrat et des références utilisent des CV et des réponses contrôlés : `node --test tests/predictive-coach.test.mjs`.

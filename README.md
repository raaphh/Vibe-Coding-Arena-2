# SkillTrack

SkillTrack compare les compétences d’un profil aux exigences d’un poste. Les pages React et les routes API partagent une seule application Next.js en TypeScript. [PDF d’architecture](./SkillTrack_Architecture.pdf)

## Démarrer en local

Avec **Node.js 24** et npm, depuis la racine du dépôt :

```sh
npm ci
npm run dev
```

Ouvrir [127.0.0.1:3000](http://127.0.0.1:3000), choisir **Explorer le profil**, puis un poste cible pour voir les compétences couvertes et manquantes. La démo utilise un profil et des offres fictifs. Aucune clé API n’est nécessaire.

## Importer un CV et des preuves GitHub

Dans **Profil**, connectez-vous et importez un PDF contenant du texte. Le texte extrait de toutes les pages, le nom du fichier et le nombre de pages sont enregistrés dans le compte. Le dernier CV importé est disponible après reconnexion et peut être copié, remplacé ou supprimé. L’import accepte des fichiers de 4 Mio et de 25 pages au maximum. Pour un CV scanné, utilisez une version PDF dont le texte peut être sélectionné.

### Activer les comptes et la mémoire du CV

1. Renseignez `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans `.env.local`.
2. Appliquez les migrations du dossier `supabase/migrations` au projet Supabase.
3. Dans Supabase Auth, activez la connexion par e-mail et mot de passe. Pour la confirmation par e-mail, définissez la **Site URL** sur l’origine de SkillTrack et ajoutez l’URL complète `http://127.0.0.1:3000/api/account/confirm` à la liste des redirections autorisées en local. Ouvrez le lien reçu dans le navigateur utilisé pour créer le compte.
4. Redémarrez SkillTrack. Dans **Profil**, créez un compte ou connectez-vous pour enregistrer un CV.

Sans configuration Supabase, le mode démo permet d’extraire et de copier le texte sur la page.

### Ajouter des dépôts GitHub

Pour activer **Autoriser GitHub** en local, [enregistrez une application OAuth dédiée](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app) avec l’URL d’accueil `http://127.0.0.1:3000` et l’URL de rappel `http://127.0.0.1:3000/api/github/callback`. Renseignez les identifiants de cette application dans `.env.local` en utilisant les variables suivantes.

```dotenv
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_REDIRECT_URI=http://127.0.0.1:3000/api/github/callback
```

Redémarrez SkillTrack et ouvrez [la page Profil sur 127.0.0.1](http://127.0.0.1:3000/onboarding). Après autorisation, cochez les dépôts publics à ajouter puis choisissez **Enregistrer la sélection**. Chaque dépôt retenu apparaît avec son nom et son lien. La sélection est conservée pendant la session de l’onglet. Sur un site déployé, configurez l’URL de rappel HTTPS de ce site dans GitHub et dans les variables du serveur.

## Où travailler

| Module | Emplacement |
| --- | --- |
| Interface React, Tailwind et shadcn/ui | Pages dans `src/app/`, composants partagés dans `src/components/ui/` |
| Backend et matching | Routes dans `src/app/api/`, validation Zod et calcul de couverture dans `src/features/matching/` |
| Données | Exemples JSON dans `src/data/demo/`, schéma des profils dans `supabase/migrations/` |
| IA et services externes | Clients OpenAI, GitHub et Supabase dans `src/server/integrations/` |

**API disponible.** `GET /api/market` liste les offres. `POST /api/matching` accepte par exemple `{"offerId":"frontend","skills":["React","TypeScript"]}` et renvoie les compétences présentes, les écarts et le pourcentage de couverture.

**À raccorder.** Les clients serveur sont prêts pour l’analyse du CV, le coaching OpenAI et la sauvegarde Supabase. Pour travailler sur ces intégrations, utiliser les variables de [.env.example](./.env.example) dans `.env.local`. Appliquer la migration SQL avant de sauvegarder les profils dans Supabase.

**Vérifier ses changements.** Exécuter `npm run lint`, `npm run typecheck` et `npm run build`. Pour Vercel, utiliser la racine du dépôt et le préréglage Next.js avec Node.js 24.

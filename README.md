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

Dans **Profil**, choisissez un CV PDF, DOC, DOCX, PNG ou JPEG de 10 Mo maximum, puis **Extraire et masquer le texte**. SkillTrack masque les données détectées, dont le nom, le prénom, les coordonnées, l’âge, la date de naissance et les mentions explicites de genre ou de religion. Relisez l’aperçu modifiable. Les PDF sont limités à 25 pages.

Les images (photo, capture, scan) et les pages PDF sans texte lisible sont lues par reconnaissance optique de caractères (OCR). Cela couvre les PDF scannés, le texte vectorisé et les polices dont le copier-coller donne des caractères illisibles. L’OCR utilise [Tesseract](https://github.com/naptha/tesseract.js) avec les modèles français et anglais installés par `npm install` : l’image reste sur le serveur SkillTrack, sans appel externe. Un PDF peut avoir 5 pages lues par OCR au maximum. L’aperçu indique la confiance moyenne de la lecture : corrigez les erreurs avant d’enregistrer. Le rendu des pages PDF utilise `@napi-rs/canvas`, installé avec les dépendances.

Une fois connecté, choisissez **Enregistrer le texte relu** pour conserver le texte masqué dans votre compte. Le texte peut être retrouvé après reconnexion, corrigé, remplacé ou supprimé. Les CV enregistrés avant l’ajout du masquage s’ouvrent dans un aperçu à relire avant leur remplacement. Le document source est traité en mémoire et son nom d’origine reste dans le navigateur.

Sur Vercel, la limite habituelle d’une requête est de 4,5 Mo. Pour accepter jusqu’à 10 Mo sur cet hébergement, configurez l’option bêta `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` avec Fluid Compute et le réglage de mémoire Performance de 4 Go. [Documentation Vercel](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib)

### Activer les comptes et la mémoire du CV

1. Renseignez `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans `.env.local`.
2. Appliquez les migrations du dossier `supabase/migrations` au projet Supabase.
3. Dans Supabase Auth, activez la connexion par e-mail et mot de passe. Pour la confirmation par e-mail, définissez la **Site URL** sur l’origine de SkillTrack et ajoutez l’URL complète `http://127.0.0.1:3000/api/account/confirm` à la liste des redirections autorisées en local. Ouvrez le lien reçu dans le navigateur utilisé pour créer le compte.
4. Redémarrez SkillTrack. Dans **Profil**, créez un compte ou connectez-vous pour enregistrer un CV.

Sans configuration Supabase, le mode démo permet d’extraire et de masquer le texte sur la page.

### Importer depuis LinkedIn sans CV

Un utilisateur connecté à SkillTrack qui n’a pas encore de CV peut choisir **Expériences**, **Formations** et **Compétences**, puis autoriser LinkedIn. Ces rubriques peuvent inclure des éléments masqués sur son profil public. Au retour, il coche les éléments à reprendre, relit le texte masqué et confirme sa sauvegarde. Il peut ensuite supprimer ce texte depuis son compte.

LinkedIn doit approuver l’application pour le produit **Member Data Portability API (3rd Party)** et la permission `r_dma_portability_3rd_party`. L’accès dépend de l’éligibilité du compte LinkedIn. Enregistrez une URL de rappel HTTPS se terminant par `/api/linkedin/callback` dans le portail LinkedIn, puis configurez les variables serveur `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` et `LINKEDIN_REDIRECT_URI`. [Portabilité LinkedIn pour les applications tierces](https://learn.microsoft.com/en-us/linkedin/dma/member-data-portability/member-data-portability-3rd-party/) · [Autorisation OAuth LinkedIn](https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow)

Si l’API est indisponible sur l’installation, l’utilisateur peut importer un PDF de son propre profil LinkedIn lorsque l’option d’export lui est proposée. [Aide LinkedIn sur l’export PDF](https://www.linkedin.com/help/linkedin/answer/a541960/)

### Protection des données et usage prévu

Le masquage suit des règles de texte et s’exécute dans SkillTrack, sans transmettre le CV à un fournisseur d’IA. Certaines mentions peuvent rester dans l’aperçu, d’où la relecture. Le texte sauvegardé reste une donnée personnelle car il est lié au compte. Le traitement du PDF, même temporaire, doit avoir une base juridique. La mise en service doit aussi prévoir l’information des personnes, une durée de conservation et l’exercice de leurs droits. Si des convictions religieuses sont traitées, vérifiez les conditions de l’article 9 du RGPD. [RGPD, articles 5, 6, 9 et 25](https://eur-lex.europa.eu/eli/reg/2016/679/fra) · [Anonymisation des données personnelles, CNIL](https://www.cnil.fr/fr/technologies/lanonymisation-de-donnees-personnelles)

SkillTrack est destiné à aider une personne à préparer son propre profil. Avant tout usage d’IA par un employeur pour analyser, filtrer ou classer des candidatures, réévaluez la qualification du système et les obligations applicables à cet usage. [AI Act, article 6 et annexe III, point 4 a)](https://eur-lex.europa.eu/eli/reg/2024/1689/2026-07-27/fra)

### Ajouter des dépôts GitHub

Pour activer **Autoriser GitHub** en local, [enregistrez une application OAuth dédiée](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app) avec l’URL d’accueil `http://127.0.0.1:3000` et l’URL de rappel `http://127.0.0.1:3000/api/github/callback`. Renseignez les identifiants de cette application dans `.env.local` en utilisant les variables suivantes.

```dotenv
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_REDIRECT_URI=http://127.0.0.1:3000/api/github/callback
```

Redémarrez SkillTrack et ouvrez [la page Profil sur 127.0.0.1](http://127.0.0.1:3000/onboarding). Après autorisation, cochez les dépôts publics à ajouter puis choisissez **Enregistrer la sélection**. Chaque dépôt retenu apparaît avec son nom, son lien, son langage principal et ses sujets. Ces indices servent de preuves dans l’analyse du profil. La sélection est conservée pendant la session de l’onglet. Sur un site déployé, configurez l’URL de rappel HTTPS de ce site dans GitHub et dans les variables du serveur.

### Analyser le profil : compétences, métiers et marché

Après l’import du CV ou du profil LinkedIn, et le choix éventuel de dépôts GitHub, choisissez **Analyser mon profil** dans le bloc [Analyse du profil](http://127.0.0.1:3000/onboarding#analyse). L’analyse présente, dans l’ordre :

1. **Les compétences normalisées.** SkillTrack repère les compétences clés de 9 métiers du numérique dans le texte et dans les dépôts retenus, puis les rattache au référentiel européen [ESCO](https://esco.ec.europa.eu/fr). Chaque compétence indique sa source (CV, LinkedIn ou GitHub) et son concept ESCO, ou la mention « hors référentiel ESCO ».
2. **Les preuves GitHub.** Un dépôt public prouve les compétences tirées de son langage principal, de ses sujets et de sa description. Chaque preuve renvoie au dépôt.
3. **Les métiers cibles et les écarts.** Le diagramme de Kiviat compare le profil aux attendus du métier choisi (codes ROME 4.0). Les trois écarts principaux s’affichent avec des pistes de compétences à acquérir.
4. **Les offres en France, classées par compatibilité.** Chaque métier indique les offres diffusées sur 12 mois, leur évolution sur un an, les offres par demandeur d’emploi et la difficulté de recrutement. Le lien **Voir les offres** ouvre les offres en cours sur francetravail.fr, en France entière ou dans le département choisi.

La compatibilité multiplie l’adéquation par un coefficient de marché compris entre 0,6 et 1. Un métier très demandé mais éloigné du profil ne passe donc pas devant un métier proche.

Aucune connexion n’est nécessaire. Les chiffres de marché viennent d’un relevé de [Data Emploi](https://dataemploi.francetravail.fr) (France Travail) daté du 5 décembre 2026. Chaque métier du tableau renvoie à sa page source. La tendance compare les offres diffusées sur 12 mois au 2e trimestre 2026 et au 2e trimestre 2025. Les liens vers les offres utilisent la recherche publique de francetravail.fr. L’API Offres d’emploi, qui exige une application authentifiée, n’est pas utilisée. Les correspondances ESCO sont intégrées au code, sans appel externe pendant l’analyse. La base JOCAS de la DARES n’a pas d’API publique et n’est pas branchée.

Pour obtenir les derniers chiffres en direct, l’[API Marché du travail de France Travail](https://francetravail.io/produits-partages/catalogue/marche-travail) peut être activée. Elle demande une application francetravail.io abonnée à cette API, avec les portées `api_stats-offres-demandes-emploiv1` et `offresetdemandesemploi`. Renseignez ses identifiants dans `.env.local`, puis redémarrez SkillTrack. Sans identifiants, ou si l’API ne répond pas, le relevé intégré est utilisé.

```dotenv
FRANCE_TRAVAIL_CLIENT_ID=
FRANCE_TRAVAIL_CLIENT_SECRET=
```

Le texte du profil reste sur le serveur SkillTrack : seuls des codes ROME sont envoyés à France Travail. Les règles de repérage, la normalisation ESCO et la lecture des réponses de l’API sont testées par `node --test src/features/market/market.test.mjs`.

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

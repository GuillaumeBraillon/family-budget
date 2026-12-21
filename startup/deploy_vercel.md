# Déploiement Vercel

Guide complet pour déployer l'application React sur Vercel avec connexion à Supabase.

## Prérequis

- Un compte Vercel (gratuit) : [vercel.com](https://vercel.com)
- Un repository GitHub avec le projet
- Les identifiants Supabase et le premier administrateur créés (voir [deploy_supabase.md](./deploy_supabase.md))

## Étape 1 : Préparer le repository GitHub

1. **Créer un repository**

   ```bash
   # Si pas encore fait
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/votre-username/family-budget.git
   git push -u origin main
   ```

2. **Vérifier les fichiers ignorés**
   - Le `.env` ne doit PAS être commit (déjà dans `.gitignore`)
   - Les `node_modules/` doivent être ignorés
   - Le dossier `dist/` de build doit être ignoré
   - Ne commitez pas de captures d'écran contenant des données réelles : si le repository est public, elles le sont aussi

## Étape 2 : Créer le projet Vercel

1. **Connexion**
   - Allez sur [vercel.com/new](https://vercel.com/new)
   - Connectez-vous avec GitHub

2. **Import du projet**
   - Sélectionnez votre repository `family-budget`
   - Cliquez sur "Import"

3. **Configuration Build**
   Vercel détecte automatiquement Vite. Vérifiez les paramètres :

   ```
   Framework Preset: Vite
   Build Command: npm run build
   Output Directory: dist
   Install Command: npm ci
   ```

   Depuis 2.19.0, `--legacy-peer-deps` n'est plus nécessaire : les conflits de peer dependencies des plugins ESLint (`eslint-plugin-react`, `eslint-plugin-jsx-a11y`, qui ne déclarent pas encore ESLint 10) sont résolus par la section `overrides` de `package.json`. La commande d'installation par défaut de Vercel (`npm install`) fonctionne aussi ; `npm ci` installe exactement le `package-lock.json`.

4. **Version de Node.js**
   - Dans "Settings" > "General" > "Node.js Version", choisissez **22.x**
   - Vite 8 exige Node 20.19 ou plus récent

## Étape 3 : Configurer les variables d'environnement

1. **Dans l'interface Vercel**
   - Avant de déployer, ouvrez "Environment Variables"
   - Ajoutez les 2 variables obligatoires :

   ```env
   VITE_SUPABASE_PROJECT_ID=abcdefghijklmnop
   VITE_SUPABASE_ANON_KEY=votre_anon_key
   ```

   - Optionnel : `VITE_ENABLE_DEBUG_LOGS=true` active les logs de debug en production (à désactiver ensuite)

   > ⚠️ **Important** : Les variables Vite doivent commencer par `VITE_`. Elles sont intégrées au code JavaScript au moment du build : n'y mettez jamais de secret (pas de clé `service_role`). Après modification d'une variable, redéployez pour qu'elle soit prise en compte.

2. **Environnements**
   - Production : ✅
   - Preview : ✅
   - Development : ✅ (optionnel)

## Étape 4 : Déployer

1. **Premier déploiement**
   - Cliquez sur "Deploy"
   - ⏳ Attendre 2-3 minutes

2. **Vérification**
   - Une fois terminé, cliquez sur "Visit"
   - L'application devrait s'ouvrir sur l'écran de connexion
   - Testez la connexion Google après l'Étape 6

## Étape 5 : Configurer le domaine (optionnel)

1. **Domaine Vercel gratuit**
   - URL par défaut : `family-budget-xxx.vercel.app`
   - Personnalisez dans "Settings" > "Domains"

2. **Domaine personnalisé**
   - Allez dans "Settings" > "Domains"
   - Cliquez sur "Add"
   - Entrez votre domaine (ex: `budget.monsite.com`)
   - Suivez les instructions DNS
   - Ajoutez ce domaine aux URLs Supabase (Étape 6)

## Étape 6 : Configurer les URLs dans Supabase

1. **Retour sur Supabase**
   - Allez dans "Authentication" > "URL Configuration"
   - **Site URL** : votre URL Vercel de production
     ```
     https://family-budget-xxx.vercel.app
     ```

2. **Redirect URLs**
   - Ajoutez l'origine de chaque environnement qui doit permettre la connexion :
     ```
     https://family-budget-xxx.vercel.app
     http://localhost:3000
     ```
   - L'application redirige vers sa propre origine après connexion : il n'y a pas de route `/auth/callback`
   - Pour autoriser les déploiements de preview, ajoutez leur motif (par exemple `https://family-budget-*-votre-equipe.vercel.app`), en sachant que tout déploiement correspondant pourra alors recevoir une session

## Déploiement automatique

Vercel déploie automatiquement à chaque push sur `main` :

```bash
# Faire des modifications
git add .
git commit -m "feat: nouvelle fonctionnalité"
git push

# Vercel détecte le push et redéploie automatiquement
```

Faites attendre la CI GitHub Actions par Vercel : dans le projet Vercel, Settings → Deployment Checks, ajoutez le check « Format, types, lint, tests, build ». Le déploiement est construit dès le push, mais ne passe en production qu'une fois la CI réussie. Vérifiez quand même localement avant de pousser, pour ne pas attendre une CI rouge :

```bash
npm run format:check && npm run tsc && npm run lint && npx vitest run && npm run build
```

## Preview Deployments

Chaque Pull Request crée un déploiement de preview :

1. **Créer une branche**

   ```bash
   git checkout -b feature/nouvelle-fonction
   git push -u origin feature/nouvelle-fonction
   ```

2. **Ouvrir une PR sur GitHub**
   - Vercel crée automatiquement un déploiement de test
   - URL unique : `family-budget-git-feature-xxx.vercel.app`
   - Les previews utilisent la même base Supabase que la production si les mêmes variables sont configurées pour l'environnement Preview

3. **Tester avant de merger**
   - Vérifiez le déploiement de preview
   - Mergez si OK → déploiement en production

## En-têtes HTTP et cache (`vercel.json`)

Depuis 2.19.0, le dépôt contient un `vercel.json` qui ne fait qu'ajouter des en-têtes (aucune réécriture, aucune fonction serverless) :

- **`Content-Security-Policy`** : scripts, styles, polices, manifeste et service worker servis par l'application elle-même ; connexions vers `https://*.supabase.co` (API et Auth) ; images aussi depuis `https://*.googleusercontent.com` (avatars Google) ; `frame-ancestors 'none'` (l'application ne peut pas être affichée dans une iframe, protection contre le clickjacking) ; `upgrade-insecure-requests`. `style-src` autorise `'unsafe-inline'` pour les attributs `style` de React (barres des graphiques).
- **`X-Frame-Options: DENY`**, **`X-Content-Type-Options: nosniff`**, **`Referrer-Policy: strict-origin-when-cross-origin`**, **`Permissions-Policy`** (caméra, micro, géolocalisation, paiement et USB désactivés).
- **Cache** : `public, max-age=31536000, immutable` seulement sur `/assets/` (noms de fichiers avec hash) ; `no-cache` sur `/sw.js`.

`index.html` ne contient plus aucun script ni style inline (le service worker est enregistré dans `index.tsx`) : ne pas en réintroduire, la CSP les bloquerait.

Après un déploiement qui touche ces en-têtes, ouvrez l'application connectée et vérifiez la console du navigateur : une ressource bloquée y apparaît comme « violates the following Content Security Policy directive ». Si vous ajoutez un service externe (autre domaine d'API, CDN, analytics), ajoutez son domaine à la directive concernée.

- ⚠️ Ne mettez **jamais** de cache long ni `immutable` sur `/(.*)` : `index.html` et `sw.js` seraient conservés un an par les navigateurs, et plus aucune mise à jour (y compris de sécurité) n'atteindrait les utilisateurs.

### Analytics

- Allez dans "Analytics" (onglet du projet)
- Activez "Web Analytics"
- Suivez les performances et le trafic

## Monitoring et Logs

### Voir les logs

1. **Logs de build**
   - Allez dans "Deployments"
   - Cliquez sur un déploiement
   - Onglet "Build Logs"

2. **Erreurs côté navigateur**
   - L'application est entièrement statique (pas de serverless functions)
   - Les erreurs d'accès aux données apparaissent dans la console du navigateur et dans Supabase > "Logs" > "API"

### Alertes

- Allez dans "Settings" > "Notifications"
- Activez au minimum "Deployment Failed"

## Dépannage

### ❌ Build Failed: `ERESOLVE unable to resolve dependency tree`

**Cause** : Conflits de peer dependencies (une dépendance ajoutée déclare une version de React ou d'ESLint incompatible)  
**Solution** : ajoutez une entrée dans `overrides` de `package.json` (voir celles d'`eslint-plugin-react` et `eslint-plugin-jsx-a11y`), relancez `npm install` et commitez le `package-lock.json`. N'utilisez pas `--legacy-peer-deps` dans l'Install Command : la CI (`npm ci`) ne l'utilise plus.

### ❌ Build Failed: "Cannot find module"

**Cause** : Dépendance manquante dans `package.json`  
**Solution** :

```bash
npm install
git add package.json package-lock.json
git commit -m "fix: update dependencies"
git push
```

### ❌ Build Failed: version de Node

**Cause** : Node.js antérieur à 20.19  
**Solution** : Choisissez Node 22.x dans "Settings" > "General"

### ❌ L'application affiche un écran de configuration Supabase

**Cause** : `VITE_SUPABASE_PROJECT_ID` ou `VITE_SUPABASE_ANON_KEY` absente au moment du build  
**Solution** : Vérifiez "Settings" > "Environment Variables", puis redéployez

### ❌ Retour sur la page de connexion après Google, ou erreur de redirection

**Cause** : L'URL du déploiement n'est pas dans les Redirect URLs Supabase  
**Solution** : Ajoutez l'origine exacte (Étape 6)

### ❌ "Accès refusé" ou données vides après connexion

**Cause** : L'utilisateur n'est pas approuvé dans `authorized_users`  
**Solution** : Voir [deploy_supabase.md](./deploy_supabase.md), Étapes 5 et 8

### ❌ 404 sur une URL autre que `/`

**Cause** : L'application n'a pas de routeur : toutes les vues sont servies par `/`  
**Solution** : Utilisez l'URL racine. Aucune règle de réécriture n'est nécessaire.

## Rollback en cas de problème

Si un déploiement cause des problèmes :

1. **Rollback instantané**
   - Allez dans "Deployments"
   - Trouvez le dernier déploiement fonctionnel
   - Cliquez sur "⋯" > "Promote to Production"

2. **Revert Git**
   ```bash
   git revert HEAD
   git push
   ```

Un rollback Vercel ne revient pas en arrière sur la base de données : une migration SQL appliquée reste en place.

## Limites du plan gratuit

Les limites du plan Hobby (bande passante, minutes de build…) évoluent : consultez [vercel.com/pricing](https://vercel.com/pricing). Pour un usage familial, le plan gratuit suffit largement.

## Ressources

- [Documentation Vercel](https://vercel.com/docs)
- [Vite Deployment Guide](https://vite.dev/guide/static-deploy.html#vercel)
- [Environment Variables](https://vercel.com/docs/environment-variables)

---

**Déploiement terminé** ✅  
Votre application est maintenant accessible publiquement !

# 📦 Gestion de Version et Changelog

## 🎯 Bonnes Pratiques Appliquées

### 1. **Source Unique de Vérité**

**Changelog** : Fichier `CHANGELOG.md` au format [Keep a Changelog](https://keepachangelog.com/), rédigé en français avec des titres de section à emoji. C'est la première entrée `## [X.Y.Z] - AAAA-MM-JJ` qui fixe la version.

```markdown
## [2.15.0] - 2026-12-08

### 🔒 Sécurité

- **Whitelist appliquée en base (RLS)** : ...

### 🐛 Corrections

- ...
```

**Version** : Recopiée dans `package.json` (champ `version`) par le hook `pre-commit` local, puis lue par l'application et par la CI.

```json
{
  "name": "budget-familiale",
  "version": "2.15.0"
}
```

### 2. **Architecture Technique**

#### Import Direct de package.json

```typescript
import packageJson from "../../../../../package.json";

// Accès à la version
const version = packageJson.version; // "2.15.0"
```

#### Parser du CHANGELOG

- **Fichier** : `services/changelogParser.ts`
- **Fonctionnement** : importe `CHANGELOG.md` au moment du build (`import changelogRaw from "../CHANGELOG.md?raw"`, réduit à la version la plus récente par le plugin `latestChangelogOnly` de `vite.config.ts`) et en extrait les notes de la version la plus récente (`getLatestVersionNotes`)

#### Composant Dédié

- **Fichier** : `components/features/Configuration/components/molecules/VersionInfoCard.tsx`
- **Responsabilité** : Affichage version + accès changelog
- **Placement** : Réglages > onglet **Système** (`components/features/Configuration/components/organisms/SystemSettings.tsx`), avec `LocalStorageManager` et `DatabaseConnectionCard`

### 3. **Affichage UI**

#### Badge Version

```tsx
<div className="text-4xl font-black text-indigo-600">v{packageJson.version}</div>
```

#### Boutons d'Action

- **"Quoi de neuf ?"** : Modale avec les notes de la dernière version, extraites de `CHANGELOG.md` par `changelogParser`
- **"Changelog complet"** : Lien externe vers `CHANGELOG.md` sur GitHub
- **Releases** : Lien vers la page des releases GitHub (depuis la modale)

### 4. **Workflow de Release**

Le workflow combine un hook Git local et un workflow GitHub Actions.

1. **Mettre à jour `CHANGELOG.md`** :
   Ajouter la nouvelle version en haut du fichier, en français :

   ```markdown
   ## [2.16.0] - 2027-01-15
   ```

   Choisir le numéro selon [SemVer](https://semver.org/) : correctif → PATCH, fonctionnalité ou changement de comportement compatible → MINOR, rupture → MAJOR. Si la version contient une migration SQL, la mentionner dans l'entrée.

2. **Commit** :

   ```bash
   git add .
   git commit -m "feat: ma nouvelle fonctionnalité"
   ```

   Le hook **pre-commit** (`.git/hooks/pre-commit`, local et non versionné) lit la première version du `CHANGELOG.md` et met à jour `package.json` si elle diffère, puis l'ajoute au commit. Il ne lance ni lint ni tests. Il n'existe **pas** de hook post-commit.

3. **Push sur `main`** :

   ```bash
   git push origin main
   ```

   - `.github/workflows/release.yml` lit la version de `package.json`. Si le tag `vX.Y.Z` n'existe pas encore, il extrait la section correspondante du `CHANGELOG.md`, crée le tag, le pousse et publie la release GitHub.
   - `.github/workflows/ci.yml` vérifie formatage, types, lint, tests et build (Node 22). Depuis 2.16.1, `release.yml` se déclenche **après** la CI (`workflow_run`) et ne publie que si elle a réussi, sur le commit exact qu'elle a validé. Si la CI échoue, aucune release n'est créée : corrigez et poussez à nouveau, la release suivra.
   - Vercel lance le build en parallèle, mais ne met la version en production que si la CI réussit (Deployment Checks).

4. **Ne pas créer les tags à la main** : si le tag `vX.Y.Z` existe déjà quand `release.yml` s'exécute, le workflow considère la version comme publiée et **ne crée pas la release**. N'utilisez donc pas `git push --tags` pour une nouvelle version.

_Note : Si le hook n'est pas présent sur votre machine (nouveau clone), mettez à jour `package.json` à la main avec la même version que le `CHANGELOG.md`, ou recréez le script dans `.git/hooks/pre-commit` et rendez-le exécutable._

### 5. **Fonctionnalités Optionnelles**

#### Badge "Nouveau" (non implémenté)

```typescript
// Stocker dernière version vue dans localStorage
const lastSeenVersion = localStorage.getItem('lastSeenVersion');
const showNewBadge = lastSeenVersion !== packageJson.version;

// Afficher badge si nouvelle version
{showNewBadge && (
  <span className="bg-indigo-600 text-white px-2 py-1 rounded-full text-xs">
    Nouveau
  </span>
)}
```

#### Modale Auto au Premier Lancement (non implémenté)

```typescript
useEffect(() => {
  const lastVersion = localStorage.getItem("appVersion");
  if (lastVersion !== packageJson.version) {
    setShowChangelog(true);
    localStorage.setItem("appVersion", packageJson.version);
  }
}, []);
```

### 6. **Avantages de l'Architecture Actuelle**

✅ **DRY** : Version définie une seule fois (CHANGELOG.md, recopiée dans package.json)  
✅ **Maintenable** : Changelog externe, facile à mettre à jour  
✅ **User-Friendly** : Notes de version visibles dans l'application  
✅ **Automatisé** : Tag et release GitHub créés par la CI  
✅ **Standard** : Suit les conventions npm/SemVer

### 7. **Limites connues**

- Le hook `pre-commit` n'est pas versionné : il faut le recréer sur chaque nouveau clone.
- Le hook `pre-commit` ne met à jour que `package.json` : la version racine de `package-lock.json` peut rester en retard. Sans conséquence pour `npm ci`, qui ne vérifie que les dépendances.

Les points P1-1 et P3-15 de l'audit du 2026-12-08 (`git show c733190:AUDIT_2026-12-08.md`) (release publiée malgré une CI rouge, extraction des notes fragile) sont corrigés depuis 2.16.1.

### 8. **Références**

- [Semantic Versioning](https://semver.org/) : Format de version MAJOR.MINOR.PATCH
- [Keep a Changelog](https://keepachangelog.com/) : Format de changelog standard
- [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github) : Publication de versions

---

## 🛠️ Fichiers Concernés

- `/CHANGELOG.md` : Historique des modifications, source de la version
- `/package.json` : Version utilisée par l'application et par `release.yml`
- `/services/changelogParser.ts` : Extraction des notes de version
- `/components/features/Configuration/components/molecules/VersionInfoCard.tsx` : Composant UI
- `/components/features/Configuration/components/organisms/SystemSettings.tsx` : Intégration (onglet Système)
- `/.github/workflows/release.yml` : Tag et release GitHub
- `/.git/hooks/pre-commit` : Synchronisation locale de la version (non versionné)

## 📸 Capture UI

```
┌─────────────────────────────────────────────┐
│ 🔵 Version de l'application            ⓘ   │
│                                              │
│ ┌──────────────────────────────────────┐   │
│ │  v2.15.0  Version actuelle           │   │
│ │  Budget Familial                     │   │
│ │                                       │   │
│ │  [📄 Quoi de neuf ?]  [🔗 Changelog] │   │
│ └──────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
```

---

**Note** : La rédaction du changelog reste manuelle pour garder un bon contrôle éditorial ; la synchronisation de la version, le tag et la release sont automatisés.

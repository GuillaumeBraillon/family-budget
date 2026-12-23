# Guide de Déploiement - Budget Familial

Documentation complète pour déployer l'application de A à Z.

## Vue d'ensemble

Cette application nécessite deux composants :

1. **Base de données PostgreSQL + authentification** : Hébergées sur Supabase (gratuit)
2. **Application React** : Hébergée sur Vercel (gratuit)

**Durée totale** : ~30 minutes  
**Coût** : Gratuit avec les plans de base

L'application est **mono-foyer** : un projet Supabase contient les données d'un seul foyer.

## Architecture de déploiement

```
┌─────────────────┐
│   Utilisateur   │
└────────┬────────┘
         │ HTTPS
         ▼
┌─────────────────┐
│  Vercel (CDN)   │  ← Application React (Frontend statique)
│  family-budget  │
└────────┬────────┘
         │ API REST + Auth (clé anon + jeton utilisateur)
         ▼
┌─────────────────┐
│    Supabase     │  ← PostgreSQL + Auth (Google) + RLS
│  (PostgreSQL)   │
└─────────────────┘
```

Supabase Storage n'est pas utilisé.

## Ordre de déploiement

### 1️⃣ Base de données (Supabase)

**Fichier guide** : [deploy_supabase.md](./deploy_supabase.md)

**Étapes clés** :

- Créer un projet Supabase
- Exécuter `startup/database_complete.sql`
- Configurer l'authentification Google (et désactiver le provider Email)
- Récupérer Project ID et Anon Key
- Créer le premier administrateur

**Résultat attendu** :

- ✅ 14 tables créées, RLS activée
- ✅ Authentification Google activée
- ✅ Un compte administrateur dans `authorized_users`
- ✅ Identifiants notés

> ℹ️ Depuis la version 2.18.0, `database_complete.sql` reproduit le schéma de production et peut être réexécuté sans erreur.

### 2️⃣ Application (Vercel)

**Fichier guide** : [deploy_vercel.md](./deploy_vercel.md)

**Étapes clés** :

- Pusher le code sur GitHub
- Connecter Vercel au repository (Install Command par défaut ou `npm ci`, Node 22.x ; `vercel.json` ajoute la CSP et les en-têtes de sécurité)
- Configurer les variables d'environnement
- Déployer automatiquement

**Résultat attendu** :

- ✅ Application accessible publiquement
- ✅ Connexion Google fonctionnelle
- ✅ Données Supabase accessibles aux utilisateurs approuvés

## Prérequis techniques

### Comptes requis (gratuits)

- [x] Compte GitHub : [github.com](https://github.com/signup)
- [x] Compte Vercel : [vercel.com/signup](https://vercel.com/signup)
- [x] Compte Supabase : [supabase.com/dashboard](https://supabase.com/dashboard)
- [x] Compte Google Cloud (pour OAuth) : [console.cloud.google.com](https://console.cloud.google.com)

### Outils locaux

```bash
# Node.js 22.22.2+ (ou 24.15+) : jsdom 31 et Vitest 5 l'exigent pour les tests (le build seul, avec Vite 8, fonctionne dès Node 20.19)
node --version  # v22.22.2 ou supérieur

# Git
git --version  # Toute version récente

# NPM
npm --version  # fourni avec Node

# Installation des dépendances
npm install

# Optionnel : CLI Supabase, installée globalement, pour les scripts npm run supabase:*
supabase --version
```

## Variables d'environnement

### Développement local (`.env`)

Copiez `default.env.txt` en `.env` et renseignez :

```env
VITE_SUPABASE_PROJECT_ID=votre_project_id
VITE_SUPABASE_ANON_KEY=votre_anon_key
# Optionnel : logs de debug en production
# VITE_ENABLE_DEBUG_LOGS=false
```

### Production (Vercel)

Les mêmes variables, configurées dans l'interface Vercel. Ce sont des valeurs publiques (intégrées au JavaScript) : n'ajoutez jamais la clé `service_role`.

## Checklist de déploiement

### Avant de commencer

- [ ] J'ai créé un compte Supabase
- [ ] J'ai créé un compte Vercel
- [ ] Mon code est sur GitHub
- [ ] J'ai Node.js 22.22.2+ installé

### Déploiement Supabase

- [ ] Projet créé
- [ ] Script SQL exécuté sans erreur
- [ ] 14 tables visibles dans Table Editor
- [ ] Auth Google activée, provider Email désactivé
- [ ] Site URL et Redirect URLs configurées
- [ ] Project ID noté
- [ ] Anon Key notée
- [ ] Premier administrateur créé (`is_allowed = true`, `is_admin = true`)
- [ ] Données initiales insérées

### Déploiement Vercel

- [ ] Repository GitHub connecté
- [ ] Install Command par défaut ou `npm ci` (sans `--legacy-peer-deps`), Node 22.x
- [ ] Variables d'environnement configurées
- [ ] Build réussi
- [ ] Application accessible
- [ ] Connexion Google fonctionnelle

### Tests post-déploiement

- [ ] Se connecter avec Google (compte administrateur)
- [ ] Créer un membre (People)
- [ ] Créer un compte bancaire
- [ ] Créer une catégorie
- [ ] Ajouter une opération récurrente
- [ ] Pointer une opération
- [ ] Vérifier les soldes
- [ ] Se connecter avec un autre compte Google : l'écran "Accès refusé" s'affiche et aucune donnée n'est visible

## Environnements

### Local Development

```bash
npm run dev
# Application : http://localhost:3000
# API : Supabase project URL
```

### Preview (Pull Requests)

```
https://family-budget-git-feature-xxx.vercel.app
```

### Production

```
https://family-budget.vercel.app
```

## Mises à jour

### Déploiement automatique

Chaque push sur `main` déclenche un build Vercel et la CI GitHub Actions (`ci.yml` : formatage, types, lint, tests et build). Si les Deployment Checks sont activés dans le projet Vercel, avec le contrôle GitHub `Format, types, lint, tests, build`, la mise en production attend que la CI réussisse. Sur un nouveau projet Vercel, ce réglage est à activer : sans lui, Vercel n'attend pas la CI. Quand la version du `CHANGELOG.md` change et que la CI a réussi, `release.yml` crée le tag et la release GitHub.

```bash
git add .
git commit -m "feat: nouvelle fonctionnalité"
git push
# ⏳ Vercel déploie automatiquement (après la CI si les Deployment Checks sont activés)
```

### Mise à jour du schéma SQL

Si vous modifiez la structure de la base :

1. **Créer une migration horodatée** dans `supabase/migrations/` (ex : `supabase migration new add_new_table`, qui produit `20261208120000_add_new_table.sql`)
2. **Tester** sur un projet Supabase de développement
3. **Appliquer en production** : `npm run supabase:push:dry` pour voir les migrations en attente, puis `npm run supabase:push` (ou via le SQL Editor). Avec la CLI 3.x, `supabase db push` sans `--remote` cible la base **locale**
4. **Mettre à jour `database_complete.sql`** pour les nouvelles installations
5. **Mentionner la migration** dans l'entrée du `CHANGELOG.md`

## Sécurité

### Variables d'environnement

- ⚠️ **NE JAMAIS** commit le fichier `.env`
- ✅ Utiliser les variables d'environnement Vercel
- ✅ La clé `anon` est publique par nature ; la clé `service_role` ne doit jamais quitter le dashboard Supabase
- ✅ Régénérer les clés si une clé secrète a été exposée

### Row Level Security

- ✅ RLS activée sur les 14 tables
- ✅ Lecture réservée aux utilisateurs approuvés (`authorized_users.is_allowed`)
- ✅ Écriture réservée aux administrateurs approuvés (`is_admin`)
- ✅ Aucun accès pour les visiteurs non connectés (rôle `anon`)
- ⚠️ Toute nouvelle table doit recevoir les mêmes politiques (voir [deploy_supabase.md](./deploy_supabase.md), Étape 7)

### Whitelist des utilisateurs

L'application inclut un système de whitelist, appliqué à la fois dans l'interface et dans la base :

- Les nouveaux utilisateurs apparaissent en "attente" et ne voient aucune donnée
- Un administrateur doit les autoriser manuellement dans "Réglages" > "Utilisateurs"
- Un utilisateur approuvé non administrateur consulte les données sans pouvoir les modifier
- Le rôle administrateur se donne en SQL (`is_admin = true`)

## Support et debugging

### Logs Vercel

```bash
# Via CLI Vercel
vercel logs
```

### Logs Supabase

- Allez dans "Logs" > "API"
- Filtrez par status code, table, etc.
- "Advisors" > "Security Advisor" signale les tables sans RLS

### Database Backup

```bash
# Via la CLI Supabase
supabase db dump -f backup.sql
```

## Coûts et limites

Les quotas des plans gratuits Supabase (taille de base, utilisateurs Auth…) et Vercel (bande passante, builds…) évoluent : consultez [supabase.com/pricing](https://supabase.com/pricing) et [vercel.com/pricing](https://vercel.com/pricing).

**Pour la plupart des usages personnels, les plans gratuits suffisent.** Attention : sur le plan gratuit Supabase, un projet inactif peut être mis en pause.

## Alternatives

### Base de données

- **Neon** : PostgreSQL serverless gratuit (nécessite de remplacer Supabase Auth et l'API REST)
- **Railway** : PostgreSQL + Redis

### Hosting Frontend

- **Netlify** : Alternative à Vercel
- **Cloudflare Pages** : Edge network global
- **GitHub Pages** : Possible, l'application étant entièrement statique

## Ressources

- [Supabase Documentation](https://supabase.com/docs)
- [Supabase Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [Vercel Documentation](https://vercel.com/docs)
- [React + Vite Guide](https://vite.dev/guide/)

---

**Prochaines étapes** :

1. [Configurer Supabase →](./deploy_supabase.md)
2. [Déployer sur Vercel →](./deploy_vercel.md)

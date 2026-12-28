# GazBoutique Pro v2 (Next.js 15 + Prisma + MySQL / TiDB Cloud)

Refonte moderne et 100 % serverless de la plateforme de gestion multi-boutiques de gaz domestique, prête pour un hébergement gratuit (**0 €/mois**) sur **Vercel (Hobby)** + **TiDB Cloud Serverless**.

## Stack technique

- **Framework** : Next.js 15 (App Router) + React 19 + TypeScript
- **UI** : Tailwind CSS v4 + Lucide React (mobile-first & desktop)
- **Base de données** : Prisma ORM + MySQL (`provider = "mysql"`), compatible WAMP/XAMPP et TiDB Cloud Serverless
- **Sécurité** : Validation Zod côté serveur, JWT (`jose`) en cookie `HttpOnly`, hachage `bcryptjs`, RBAC strict (`ADMIN` / `MANAGER`)
- **Exports** : PDF (`jspdf` + `jspdf-autotable`) et CSV (UTF-8 BOM `;`) côté navigateur

## Démarrage local (WAMP / XAMPP)

1. Créer une base MySQL vide (ex. `gaz_boutique`) dans phpMyAdmin.
2. Copier `.env.example` vers `.env` et renseigner `DATABASE_URL` et `JWT_SECRET`.
3. Installer les dépendances, pousser le schéma et injecter les données de démo :

```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Ouvrir `http://localhost:3000`.

### Comptes de démonstration (mot de passe : `password`)

- **Administrateur** : `admin@gazboutique.com`
- **Gérant Cotonou Centre** : `koffi@gazboutique.com`
- **Gérant Calavi** : `ama@gazboutique.com`
- **Gérant Porto-Novo** : `dossou@gazboutique.com`

## Déploiement gratuit (0 €/mois) : TiDB Cloud + GitHub + Vercel

1. **TiDB Cloud Serverless** : créer un cluster gratuit (Serverless), récupérer la chaîne de connexion Prisma (`mysql://USER:PASS@gateway01...tidbcloud.com:4000/DB?sslaccept=strict`).
2. **Initialiser la base TiDB depuis votre poste** : mettre cette `DATABASE_URL` temporairement dans `.env` puis exécuter :
   ```bash
   npx prisma db push
   npm run db:seed
   ```
3. **GitHub** : pousser le dépôt sur GitHub (`.env`, `node_modules` et `.next` sont exclus par `.gitignore`).
4. **Vercel (Hobby)** :
   - Importer le dépôt GitHub, définir **Root Directory** sur `v2-nextjs`.
   - Ajouter les variables d'environnement `DATABASE_URL` (chaîne TiDB Cloud) et `JWT_SECRET` (chaîne aléatoire >= 32 caractères).
   - Cliquer sur **Deploy** (`postinstall` et `build` exécutent automatiquement `prisma generate` et `next build`).

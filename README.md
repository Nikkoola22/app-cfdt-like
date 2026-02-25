# CFDT Gennevilliers App

Application web mobile-first pour la CFDT Gennevilliers.  
Backend Express.js (RH-cfdt) + Frontend Stitch (3 pages HTML).

## Stack

| Couche | Technologie |
|--------|-------------|
| Serveur | Node.js + Express |
| Styles | Tailwind CSS (CDN) |
| IA | Perplexity API (`sonar`) |
| Actualités | France Info RSS |

## Pages

| URL | Description |
|-----|-------------|
| `/` | Accueil – hero, news RSS, actualités, droits |
| `/espace-adherents.html` | Espace adhérents (connexion) |
| `/outils.html` | Simulateur de salaire + FAQ |

## Fonctionnalités

- **Chat IA** (bouton flottant sur toutes les pages) : répond aux questions sur les droits des agents, congés, RIFSEEP, grève, télétravail — via l'API Perplexity.
- **Bandeau RSS** (page accueil) : articles France Info Politique en temps réel, rafraîchis toutes les 5 min.
- **Simulateur de salaire** : calcule le net à partir du brut pour titulaires et contractuels FPT, avec prime de service et 13ème mois lissé.

## Installation

```bash
cd /Users/nikkoolagarnier/Documents/cfdt-app
npm install
```

## Configuration

Copiez / modifiez `.env.local` :

```
PERPLEXITY_API_KEY=pplx-votre-clé-ici
```

> La clé API est disponible sur https://www.perplexity.ai/settings/api

## Démarrage

```bash
npm start          # production
npm run dev        # développement (rechargement auto)
```

L'application sera accessible sur **http://localhost:3001**

## Architecture

```
cfdt-app/
├── server.js          ← Express : /api/completions + /api/rss + static
├── package.json
├── .env.local         ← Variables d'environnement (non versionné)
└── public/
    ├── index.html             ← Accueil
    ├── espace-adherents.html  ← Espace adhérents
    ├── outils.html            ← Outils & simulateurs
    └── shared.js              ← RSS ticker + Chat IA (commun)
```

## API Routes

| Méthode | Route | Description |
|---------|-------|-------------|
| `POST` | `/api/completions` | Proxy Perplexity AI (rate-limited 150 req/min) |
| `GET` | `/api/rss` | Flux RSS France Info politique (cache 5 min) |

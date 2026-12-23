# GameCard AI

A React + Vite PC compatibility checker. It compares a selected GPU, CPU, RAM amount, and resolution with published game requirements.

## Data sources and storage

- Games and requirement discovery: Steam store data, supplemented field by field with PCGamingWiki Windows requirements.
- GPU specifications and relative gaming performance: TechPowerUp's free non-commercial API.
- CPU specifications: TechPowerUp. New CPUs without a supplied gaming benchmark get a marked estimate from core and clock specifications; existing checker scores are preserved.
- Firestore is the live catalog database. The Express API reads the catalog from Firestore, and the frontend loads it from `/api/catalog`.

The GitHub Actions workflow refreshes the catalogs every Monday at 03:17 UTC, publishes them to Firestore, commits JSON snapshots, builds the frontend, and deploys Firebase Hosting. It uses the `FIREBASE_SERVICE_ACCOUNT_GAMECARD_F0DC9` repository secret for Firestore and Hosting access. The Render web service hosts the Express API and needs `FIREBASE_SERVICE_ACCOUNT` plus `FRONTEND_ORIGIN` configured.

## Local development

```sh
npm install
npm run dev
```

Run the API separately with `npm run server`. Configure `.env` from `.env.example` and provide a Firebase service account file before running the API or publishing data.

To refresh and publish manually:

```sh
npm run update
npm run publish:firestore
```

The source snapshots live in `site/data`. Firestore client rules deny direct reads and writes; catalog requests go through the server API using Firebase Admin credentials.

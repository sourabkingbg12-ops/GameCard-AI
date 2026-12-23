# Can My PC Run It

Pick your GPU, CPU, RAM and resolution → see every game as **Runs great / Runs well / Playable / Won't run well**,
with per-component headroom bars, the bottleneck, and an upgrade hint. "Detect my PC" pre-fills the GPU from your browser.

## Buying
Every card has a **Buy on Steam** button (direct store page; a Steam search if the game has no app id). It opens in a new tab.

## Run locally
    npm run serve      # http://localhost:8080
    npm test

## How it stays up to date
`.github/workflows/update.yml` runs **daily** (and on demand) on GitHub Actions, then redeploys to GitHub Pages:

| What | Source | Automatic? |
|---|---|---|
| New / top-selling games | Steam store search + `appdetails` — requirements text is parsed and mapped to the component database | Yes |
| Seed games upgraded to live Steam specs | same | Yes (15 per run) |
| New hardware (GPUs/CPUs) | `COMPONENT_FEED_URL` JSON feed (repo variable) and/or `site/data/components.extra.json` | Yes if a feed is configured; otherwise a PR/edit |
| Specs the parser couldn't map | written to `site/data/unmatched.json` for review | — |

New hardware needs a benchmark source, and there is no free official API. Point `COMPONENT_FEED_URL` at any JSON of the form
`{"gpus":[{"id":"rtx-5050","name":"GeForce RTX 5050","score":15000,"vram":8,"vendor":"NVIDIA"}],"cpus":[…]}`.
`id` must follow the naming in `site/lib/match.js` (e.g. `rtx-4070-ti-super`, `rx-7900-xtx`, `i5-12600k`, `ryzen-7-5800x3d`),
which is how Steam's "GTX 1060 or RX 580"-style text gets matched. Scores are a relative index (RTX 4090 ≈ 38 800).

## Deploy
Push to GitHub, enable **Settings → Pages → Source: GitHub Actions**. That's it.

## Caveats
Scores in the seed data are approximate. Verdicts compare your parts to published specs, not real benchmarks.
Laptop GPUs vary by power limit; CPU model can't be read by browsers, so it's chosen manually.
# GameCard AI

React + Vite compatibility checker with a shared deterministic rule engine, Express catalog API, Firebase Cloud Firestore storage, and Render scheduled synchronization.

## Local development

```sh
npm install
npm run dev
```

Vite serves the React app and proxies `/api` to `http://localhost:3000`. In a second terminal run `npm run server`. Catalogs are read from Firestore.

## Data and deployment

Create a Firebase project, enable Cloud Firestore, and create a service account key with access to Firestore. Keep its JSON private. For local work, download the key as `service-account.json` into the project folder, then copy `.env.example` to `.env`. `.env` and the service-account key are ignored by Git. Upload the initial catalog with `npm run seed:firestore` and run the API with `npm run server`. Render needs `FIREBASE_SERVICE_ACCOUNT` (the full JSON string) and `FRONTEND_ORIGIN` in its dashboard. The sync service runs daily at 06:00 UTC.

Deploy the Vite build on Vercel with `npm run build`. Set the Render API URL in `vercel.json` to the deployed service URL. Catalog reads do not fall back to local JSON. The existing Steam importer still updates JSON seed files; a Firestore publishing step is needed for scheduled hosted updates. The advisor currently uses local generic guidance; no AI key or external AI service is required.

Game requirement matching and verdicts are calculated by the existing `site/lib/match.js` engine; advisor text is separate from those results.

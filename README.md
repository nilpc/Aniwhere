# Aniwhere
Streaming Platform

## Open the website

Open Aniwhere.html directly for the offline edition. Rebuild it from the repository root with Node.js 22 or newer using `node tools/bundle.mjs`. Run `node tools/test.mjs` to exercise the generated player and catalog logic with simulated browser APIs. For a local HTTP preview, run `node preview.mjs` and open http://127.0.0.1:3077.

The artwork was generated for Aniwhere. The eight fictional titles use procedural 15-second cityscape animations with synthesized audio. Watch progress and My List use browser storage. K pauses, M mutes, F enters fullscreen, and the arrow keys seek. The preview contains no licensed episodes, accounts or HLS streams.

## Development stack

The Next.js app serves the same interface and reads its catalog from the NestJS service in Compose. PostgreSQL stores title metadata. The API creates the table and seeds the eight titles on first startup. The current poster atlas uses fixed IDs 0 through 7.

1. Start Docker Desktop with Linux containers. Copy .env.example to .env and set a local DB_PASSWORD.
2. Run `docker compose up --build -d --wait` from the repository root and open http://localhost:3000.
3. Run `docker compose down` to stop the stack while preserving the data volume.

To run Next.js without the backend, enter apps/web, run `npm install`, then `npm run dev`. Without CATALOG_URL, this mode reads the bundled sample catalog. Package installation needs registry access. Generate and review lockfiles before release.

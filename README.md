# Aniwhere
Streaming Platform

## Open the website

Open Aniwhere.html directly for the offline edition. Rebuild it from the repository root with Node.js 22.13 or newer using `node tools/bundle.mjs`. Run `node tools/test.mjs` to exercise the generated player and catalog logic with simulated browser APIs. For a local HTTP preview, run `node preview.mjs` and open http://127.0.0.1:3077.

The artwork was generated for Aniwhere. Ten fictional titles have 15-second concept previews with synthesized audio. Two upcoming titles have artwork only. Episode guides illustrate the planned catalog. The three device-local profiles keep separate lists, watch history, search history and preferences. Use / to search. K pauses, M mutes, C toggles captions, F enters fullscreen, and the arrow keys seek. The preview contains no full episodes or accounts.

## Local media fixture

Select Neon Ronin and choose Play Preview. This original 15-second short is the only packaged video. Its browser soundtrack and captions follow the video clock. The MP4 itself is silent. The other titles use their canvas previews.

The local server and Next.js serve a single-rendition HLS playlist with five three-second byte ranges. Native HLS browsers use the playlist. Other browsers and the offline edition use the same fragmented MP4 directly. If decoding fails, the player can continue with the animation. These public demo assets do not require authentication.

After re-rendering Neon Ronin, run `node tools/package-promo.mjs` from the repository root to refresh the fixture. Run `node tools/bundle.mjs`, `node tools/test.mjs` and `node tools/test-media.mjs` to rebuild the offline copy and test the player, byte ranges and fragment decoding. The media scripts use Remotion's bundled executables on Windows. Set FFMPEG and FFPROBE to override their paths on other systems.

## Development stack

The Next.js app serves the same interface and reads its catalog from the NestJS service in Compose. PostgreSQL stores title metadata. The API creates the table and seeds the twelve titles at API startup. The poster sheets use fixed IDs 0 through 11.

1. Start Docker Desktop with Linux containers. Copy .env.example to .env and set a local DB_PASSWORD.
2. Run `docker compose up --build -d --wait` from the repository root and open http://localhost:3000.
3. Run `docker compose down` to stop the stack while preserving the data volume.

To run Next.js without the backend, enter apps/web, run `npm install`, then `npm run dev`. Without CATALOG_URL, this mode reads the bundled sample catalog. Package installation needs registry access. Generate and review lockfiles before release.

The shared TypeScript components live in  `apps/web/components/streaming.ts`. The preview, offline bundle and npm build scripts generate  `public/streaming.js` automatically.

## Motion and homepage

The homepage uses a curated sample ranking and seasonal selection. Continue Watching appears after a preview has been started. Latest Episodes opens the last season of the selected series in its planned episode guide. Recommendations use local viewing and saved titles, with an optional genre preference for each profile.

On this device, each profile saves preview progress every three seconds of playback, on pause and seek, and when leaving the player. Hiding the tab pauses playback. The end card offers an unstarted preview from My List, then a genre match or another available preview. Finished titles and planned releases are excluded. Enable **Play the next preview after 8 seconds** in Profile to start a cancellable countdown. Reduced motion keeps the choice manual.

The Next.js edition uses Framer Motion for page entrances and expanded cards, and the Remotion player for opt-in muted spotlight clips. Run npm ci in apps/web before bundling to include both libraries offline. Without dependencies the offline edition uses CSS and the same Canvas frame renderer. Turn on featured previews under Profile. Reduced motion disables automatic playback and transitions, with an explicit play option inside the preview player.

After installing the web dependencies, run these commands from apps/web.

- `npm run promo:studio` opens the four compositions in Remotion Studio.
- `npm run promo:render` exports the 15-second Neon Ronin promo to out/neon-ronin.mp4.
- `npx remotion render promos/index.tsx VioletCircuit out/violet-circuit.mp4` exports another composition. AutumnBlade and Wildwood are also available.

The compositions use 960 × 540 frames at 30 fps. The promotional renders are silent. The interactive player synthesizes its own sound.

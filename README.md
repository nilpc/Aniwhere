# Aniwhere Streaming Platform

For a clean local rehearsal run `npm run check:launch` with Docker Compose supporting `!reset` and `!override` and loopback port 3643 free. This builds the gateway variant with demo files excluded, uses a randomly named project with temporary credentials and removes that project's volumes on exit. Run `npm run check` separately for the populated staging suite. See the [launch checklist](infra/launch-checklist.md).

## Open the website

Open Aniwhere.html directly for the offline edition. Rebuild it from the repository root with Node.js 22.13 or newer using `node tools/bundle.mjs`. Run `node tools/test.mjs` to exercise the generated player and catalog logic with simulated browser APIs. For a local HTTP preview, run `node preview.mjs` and open http://127.0.0.1:3077.

The artwork was generated for Aniwhere. Ten fictional titles have 15-second concept previews with synthesized audio. Two upcoming titles have artwork only. Episode guides illustrate the planned catalog. The three device-local profiles keep separate lists, watch history, search history and preferences. Use / to search. K pauses, M mutes, C toggles captions, F enters fullscreen, and the arrow keys seek. The preview contains no full episodes or accounts.

## Publishing and isolated release checks

See [the operator guide](infra/delivery.md) before publishing. The staging test changes publication state and uses a separate Compose project, database, object volume and ports. With Docker, Node 22.18 or newer, Edge and a local .env configured, run from the repository root in PowerShell.

```powershell
npm ci --ignore-scripts
npm ci --prefix apps/web
$env:COMPOSE_PROJECT_NAME="aniwhere-phase5"
$env:WEB_PORT="3505"
$env:MEDIA_PORT="3578"
docker compose --profile ops build
docker compose up -d --wait
node tools/test-phase5.cjs
```

Run `npm run check` to automate the full staging suite. It uses ports 3505, 3578 and 3543, tests an isolated local HTTPS gateway and checks the dependency advisories for all three lockfiles. Docker pulls the Caddy, PostgreSQL and Node images as needed. `npm run monitor` reads the current Compose project's health and private counters. See [production operations](infra/operations.md) for secret rotation, retention and encrypted backup setup. See the [experience review](infra/experience.md) for layout sizes and skill-by-skill findings. See [release checks and recovery](infra/release.md). Use a separate terminal for development to avoid inheriting staging settings.

## Local media fixture

Select Neon Ronin and choose Play Preview. This original 15-second short is also the first episode sample. Its browser soundtrack and captions follow the video clock. The MP4 itself is silent. The other titles use their canvas previews.

The Next.js site renders guest previews on canvas. The separate offline demo and loopback preview server can play the bundled Neon Ronin promo. The signed-in episode player in Compose uses native HLS or hls.js. It has two 15-second shorts, each with five three-second byte ranges. See [fixture provenance](infra/README.md).

After re-rendering Neon Ronin, run `node tools/package-promo.mjs` from the repository root to refresh the fixture. Run `node tools/bundle.mjs`, `node tools/test.mjs` and `node tools/test-media.mjs` to rebuild the offline copy and test the player, byte ranges and fragment decoding. The media scripts use Remotion's bundled executables on Windows. Set FFMPEG and FFPROBE to override their paths on other systems.

## Development stack

The Next.js app serves the same interface and reads its catalog from the NestJS service in Compose. PostgreSQL stores title metadata. The one-shot migration service prepares the schema and the twelve seed titles before API startup. The poster sheets use fixed IDs 0 through 11.

1. Start Docker Desktop with Linux containers. Copy .env.example to .env and set a local DB_PASSWORD.
2. Run `docker compose config --quiet`, `docker compose build` and `docker compose up -d --wait` from the repository root. Check `docker compose ps` for four healthy services.
3. Open http://localhost:3000. Open **Profile** to create an account or sign in. Select the info button next to Neon Ronin, choose **Watch episode samples**, then select **Ghosts of Tokyo** or **A Blade in the Rain**. Both are available on the [title page](http://localhost:3000/title/5).
4. Run `docker compose restart`, then `docker compose up -d --wait`. Repeat the journey. The Phase 1 test below verifies seed counts before and after restart.
5. Run `docker compose down` to stop the stack while preserving the data volume.

Only the web and media services publish ports, bound to 127.0.0.1. The default WEB_PORT is 3000 and MEDIA_PORT is 3078. Use a browser on the Docker host. GET /api/catalog lists published samples. POST /api/playback/:episode checks the login, selected profile slot and publication status and opens a two-hour playback session. Each manifest, MP4 byte range, thumbnail and caption request requires that same login and playback session. Sign-out revokes the login and its playback sessions. Episode files live in infra/fixtures outside the web build. The production build has no anonymous playback endpoint. Local delivery requires LOCAL_MEDIA_PORT on the web and API services and a loopback origin. Adaptive packages live in a separate private Compose volume. Production object storage and CDN provisioning remain external deployment steps.

To run Next.js without the backend, enter apps/web, run `npm ci`, then `npm run dev`. Without CATALOG_URL, this mode reads the bundled sample catalog. Package installation needs registry access. Docker uses `npm ci` in both apps. Keep each app's package-lock.json with its package.json when changing dependencies.

The shared TypeScript components live in  `apps/web/components/streaming.ts`. The preview, offline bundle and npm build scripts generate  `public/streaming.js` automatically.

## Motion and homepage

The homepage uses a curated sample ranking and seasonal selection. Continue Watching appears after a preview has been started. Latest Episodes opens the newest published episode or, for series without playable episodes, the last planned season. Recommendations use local viewing and saved titles, with an optional genre preference for each profile.

On this device, each profile saves preview progress every three seconds of playback, on pause and seek, and when leaving the player. Hiding the tab pauses playback. The end card offers an unstarted preview from My List, then a genre match or another available preview. Finished titles and planned releases are excluded. Enable **Play the next preview after 8 seconds** in Profile to start a cancellable countdown. Reduced motion keeps the choice manual.

The Next.js edition uses Framer Motion for page entrances and expanded cards, and the Remotion player for opt-in muted spotlight clips. Run npm ci in apps/web before bundling to include both libraries offline. Without dependencies the offline edition uses CSS and the same Canvas frame renderer. Turn on featured previews under Profile. Reduced motion disables automatic playback and transitions, with an explicit play option inside the preview player.

After installing the web dependencies, run these commands from apps/web.

- `npm run promo:studio` opens the four compositions in Remotion Studio.
- `npm run promo:render` exports the 15-second Neon Ronin promo to out/neon-ronin.mp4.
- `npx remotion render promos/index.tsx VioletCircuit out/violet-circuit.mp4` exports another composition. AutumnBlade and Wildwood are also available.

The compositions use 960 × 540 frames at 30 fps. The promotional renders are silent. The interactive player synthesizes its own sound.

## Accounts in the local Compose stack

With CATALOG_URL configured, open Profile to create an account or sign in. Use a development-only password. Each account has three profile slots. The server stores a versioned snapshot of each profile, including preview progress, completed titles, saved titles and preferences. The active slot remains a device choice. Guest data stays in browser storage and is never imported automatically. Offline and standalone previews continue in guest mode.

Login sessions expire after seven days. Sign out before switching accounts on a shared browser. A second device loads the latest saved snapshot when signing in or reloading. A stale preview save pauses sync only for the affected profile. Temporary preview save failures retry once automatically. Use the warning button to retry a failed connection or reload after a conflict. Reloading discards unsynced edits. The warning button and sign-out form ask before discarding them.

If account lookup fails or takes longer than 2.5 seconds, the catalog opens with temporary profiles. Changes in this mode last only until reload and stay separate from both account and guest histories. Use Retry to reconnect. This local setup does not include account recovery or login throttling.

The API runs 001.sql through 005.sql and seeds the catalog, episodes and local samples in a transaction on startup. Run `node tools/test-viewer.mjs` with Node 22.13 or newer and TypeScript stripping enabled to check account helpers and simulated sync.

## Episode player

Both starter samples are silent. Use playback settings for speed, English captions and autoplay. Episodes with audio start muted. Press M or use the speaker button to unmute and adjust volume in settings. Multi-level hls.js streams offer Auto or a manual resolution. Native HLS manages quality in the browser. Subtitle language and episode autoplay are saved for the selected profile in PostgreSQL, separately from preview preferences. Reduced motion keeps the next episode manual.

Episode progress saves every three seconds during playback, on pause, after seeking, at completion and on departure when possible. Each profile has its own row per episode. The server rejects older revisions. Reload if the player warns about a conflict. **Continue Watching** shows unfinished episodes on the home page. Use **Start Over** there, on the title page or in the paused player to clear the position. Completed episodes stay out of Continue Watching until replayed.

- Space or K toggles playback. Left and right seek five seconds, or one second on the focused timeline. Tap −10 or +10 for longer jumps. Hover or drag on the timeline to inspect frames.
- C toggles captions, F toggles fullscreen and Escape dismisses settings. Tap the picture to pause or resume.
- Skip Intro is available from the start until three seconds. Credits begin at twelve seconds. When autoplay is enabled the first episode offers a cancellable six-second countdown. The second episode ends with Replay.
- Retry opens a new playback session and restores the current profile's last saved position. If the login has expired, sign in again.

## Browser regression tests

With Compose running and Microsoft Edge installed, run the following from the repository root in PowerShell. The root lockfile pins Playwright Core outside the app dependencies. Tests open fresh browser contexts. Set BROWSER_CHANNEL to chrome to use an installed Chrome browser instead.

```powershell
npm ci --ignore-scripts
node tools/test-phase1.cjs
docker compose restart
docker compose up -d --wait
node tools/test-phase1.cjs
node tools/test-markers.mjs
node tools/test-phase2.cjs
node tools/test-phase3.cjs
node tools/test-phase4.cjs
node tools/test-frontend.cjs
```

The phase tests use temporary accounts in the local Compose database and remove them afterward. Phase 3 uses two independent Edge contexts, checks authorization, competing saves, expired sessions and profile isolation, and measures resume time. To also stop and restart the local stack during this test, run `node tools/test-phase3.cjs --restart`. The database volume is preserved. Run `node tools/test-stack.mjs` separately for account and database checks.

Phase 4 checks discovery, saving, season selection and playback from a saved position in Edge with keyboard navigation and a 320-pixel emulated touch viewport. It also simulates catalog delays, errors, empty results, long titles and missing artwork. Set `CAPTURE_DIR` to an existing directory to save screenshots.

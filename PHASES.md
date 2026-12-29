# Aniwhere delivery plan

**Current milestone — Phase 1.** The repository starts with planning documents. Each checkbox represents a verified outcome. The first release targets on-demand web playback. Live streaming, billing and native apps are separate decisions.

## Phase 1 — Play one title locally

- [ ] Scaffold Next.js, NestJS and PostgreSQL using the layout in [AGENTS.md](AGENTS.md). Add Dockerfiles, Compose, health checks, a lockfile and setup instructions.
- [ ] Create a migration and a repeatable seed for one title and one playable episode. Supply a rights-cleared HLS fixture with captions through a local media service.
- [ ] Expose a catalog endpoint and a development playback endpoint. Connect the title page to a basic watch page using the player workflow in [SKILL.md](SKILL.md).

**Exit check:** From a fresh checkout, follow the README, build with Docker, open the title, play, seek and enable captions. Restart the stack and verify the seed remains unique. Keep development media access local.

## Phase 2 — Finish the player

- [ ] Implement responsive overlays, keyboard and touch controls, timeline previews, track menus, playback speed and fullscreen.
- [ ] Add a second episode, intro and credits markers, Skip Intro, an autoplay setting and a cancellable next-episode countdown.
- [ ] Add buffering, retry, unsupported-browser and end-of-series states. Cover marker boundaries and media cleanup with tests.

**Exit check:** Play both episodes on a desktop browser and a mobile browser. Seek with the keyboard, change captions, cancel autoplay, recover from a network interruption and verify the last episode offers replay. Record native HLS and hls.js coverage separately.

## Phase 3 — Remember each viewer

- [ ] Add sign-in, sign-out, profile ownership and authorized playback sessions. Remove development access from production builds.
- [ ] Persist progress, completion, subtitle language and autoplay preferences in PostgreSQL. Add Continue Watching and Start Over.
- [ ] Test concurrent updates, expired sessions and profile isolation.

**Exit check:** Pause on one device and resume on another within one save interval. A different profile sees its own history. An older delayed write cannot undo the newer position.

## Phase 4 — Browse and discover

- [ ] Build home, search, title details, season selection and My List. Link every playable result to the correct episode.
- [ ] Review original artwork treatment, typography, loading states, empty results and reduced motion. Keep optional rendered promos independent of the player.

**Exit check:** Find a series, save it, open a season and resume an episode using keyboard alone. Repeat on a narrow touch layout. Check long titles, missing artwork and no results.

## Phase 5 — Publish and deliver media

- [ ] Choose managed streaming or a packaging worker with object storage and a CDN. Record cost, region, supported devices and licensing constraints before committing to a provider.
- [ ] Add restricted publishing controls and a repeatable workflow for adaptive renditions, subtitles, audio, previews and markers. Keep failed or incomplete assets unpublished.
- [ ] Protect manifests and dependent assets. Verify authorization renewal and removal of unpublished titles. Review Cloudflare configuration if selected.

**Exit check:** Publish a test episode in staging, verify quality adapts under throttling, test denial after expiry and verify unpublishing stops new sessions. Confirm a failed processing job can be retried without duplicate records.

## Phase 6 — Release readiness

- [ ] Automate lint, type checking, tests and Docker builds. Run the backend and delivery reviews in [SKILL.md](SKILL.md). Track findings and retests.
- [ ] Measure playback startup time, rebuffering and failed starts on a documented test connection. Agree on release thresholds from the baseline.
- [ ] Test database backup restoration, migration recovery and rollback to the previous image. Document monitoring and release ownership.

**Exit check:** Repeat the full viewer journey in staging, attach test results and performance measurements, resolve blocking findings and demonstrate recovery. Record remaining limitations before production deployment.

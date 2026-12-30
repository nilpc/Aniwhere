# Aniwhere delivery plan

**Phases 1–6 verified in local staging.** Each checkbox represents a verified outcome. The first release targets on-demand web playback. Live streaming, billing and native apps are separate decisions.

## Phase 1 — Play one title locally

- [x] Scaffold Next.js, NestJS and PostgreSQL using the layout in [AGENTS.md](AGENTS.md). Add Dockerfiles, Compose, health checks, a lockfile and setup instructions.
- [x] Create a migration and a repeatable seed for one title and one playable episode. Supply a rights-cleared HLS fixture with captions through a local media service.
- [x] Expose a catalog endpoint and a development playback endpoint. Connect the title page to a basic watch page using the player workflow in [SKILL.md](SKILL.md).

**Exit check:** From a fresh checkout, follow the README, build with Docker, open the title, play, seek and enable captions. Restart the stack and verify the seed remains unique. Keep development media access local.

**Verified** with a clean checkout of the working sources and a new PostgreSQL volume. [The Phase 1 test](tools/test-phase1.cjs) checked the original 15-second [Neon Ronin fixture](infra/README.md), video byte ranges, seeking, active WebVTT cues and return navigation. After restarting all four services, the database still contained one Neon Ronin title, one matching S1E1 row and one playable asset. Edge played native HLS on desktop and hls.js under mobile emulation with native HLS disabled. Both published ports were bound to loopback.

## Phase 2 — Finish the player

- [x] Implement responsive overlays, keyboard and touch controls, timeline previews, track menus, playback speed and fullscreen.
- [x] Add a second episode, intro and credits markers, Skip Intro, an autoplay setting and a cancellable next-episode countdown.
- [x] Add buffering, retry, unsupported-browser and end-of-series states. Cover marker boundaries and media cleanup with tests.

**Exit check:** Play both episodes on a desktop browser and a mobile browser. Seek with the keyboard, change captions, cancel autoplay, recover from a network interruption and verify the last episode offers replay. Record native HLS and hls.js coverage separately.

**Verified** with [the Phase 2 browser suite](tools/test-phase2.cjs) and [marker and cleanup tests](tools/test-markers.mjs). Both original 15-second samples are silent and have English WebVTT captions. Audio and alternate quality menus are unavailable for these fixtures.

| Playback path | Environment | Passed |
| --- | --- | --- |
| Native HLS | Edge desktop, 1366 × 768 | Both episodes, keyboard seeking, intro skip, captions, speed, timeline thumbnails, fullscreen, countdown cancellation and replay |
| hls.js | Edge touch emulation, 390 × 844, native HLS disabled | Same journey, automatic advance, cleanup, reduced motion and retry after a blocked segment with playhead retained |

The unsupported-browser check disabled both HLS paths. Physical mobile hardware and Safari were not tested.

## Phase 3 — Remember each viewer

- [x] Add sign-in, sign-out, profile ownership and authorized playback sessions. Remove development access from production builds.
- [x] Persist progress, completion, subtitle language and autoplay preferences in PostgreSQL. Add Continue Watching and Start Over.
- [x] Test concurrent updates, expired sessions and profile isolation.

**Exit check:** Pause on one device and resume on another within one save interval. A different profile sees its own history. An older delayed write cannot undo the newer position.

**Verified** with [the Phase 3 test](tools/test-phase3.cjs) using two independent Edge contexts on the Docker host. The second context resumed playback 190 ms after pause in the restart run, within the three-second checkpoint interval. Its mobile viewport was emulated. A different profile had no history. Two competing initial writes produced one success and one conflict. An outdated revision could not change the newer position.

The same run verified account creation, login, logout, Start Over, completion, caption and autoplay preferences, session expiry and denial of cross-account media requests. Restarting all four services preserved completion, preferences and isolation. The web image contained no public episode files. The separate offline demo remains a local preview.

## Phase 4 — Browse and discover

- [x] Build home, search, title details, season selection and My List. Link every playable result to the correct episode.
- [x] Review original artwork treatment, typography, loading states, empty results and reduced motion. Keep optional rendered promos independent of the player.

**Exit check:** Find a series, save it, open a season and resume an episode using keyboard alone. Repeat on a narrow touch layout. Check long titles, missing artwork and no results.

**Verified** with [the Phase 4 test](tools/test-phase4.cjs) in Edge using a keyboard at 1366 pixels and emulated touch at 320 pixels. Both runs saved Neon Ronin, reopened it from My List, checked that Season 2 had no playback links and resumed Season 1 Episode 2 at five seconds. The touch test used browser automation for the native season picker.

Reviewed the original artwork and text at both sizes. The test also covers episode-name search, long titles, blocked artwork, loading, failed requests, retry, unpublished and empty search results, and reduced motion with preview autoplay enabled. Only the two published Neon Ronin samples are playable episodes.

## Phase 5 — Publish and deliver media

- [x] Choose managed streaming or a packaging worker with object storage and a CDN. Record cost, region, supported devices and licensing constraints before committing to a provider.
- [x] Add restricted publishing controls and a repeatable workflow for adaptive renditions, subtitles, audio, previews and markers. Keep failed or incomplete assets unpublished.
- [x] Protect manifests and dependent assets. Verify authorization renewal and removal of unpublished titles. Review Cloudflare configuration if selected.

**Exit check:** Publish a test episode in staging, verify quality adapts under throttling, test denial after expiry and verify unpublishing stops new sessions. Confirm a failed processing job can be retried without duplicate records.

**Verified** in [local staging](tools/test-phase5.cjs). A missing source audio track failed closed, retry published one record, and Edge decoded 180p → 540p → 180p when throttled from 20 Mbps to 520 kbps. All 22 files denied expired, wrong-episode and other-account requests. Retry renewed access. Title removal, both catalog paths and episode withdrawal passed. See the [delivery decision](infra/delivery.md) for the private storage and CDN plan. No external edge was provisioned.

## Phase 6 — Release readiness

- [x] Automate lint, type checking, tests and Docker builds. Run the backend and delivery reviews in [SKILL.md](SKILL.md). Track findings and retests.
- [x] Measure playback startup time, rebuffering and failed starts on a documented test connection. Agree on release thresholds from the baseline.
- [x] Test database backup restoration, migration recovery and rollback to the previous image. Document monitoring and release ownership.

**Exit check:** Repeat the full viewer journey in staging, attach test results and performance measurements, resolve blocking findings and demonstrate recovery. Record remaining limitations before production deployment.

**Verified** with `npm run check` in isolated Compose staging. The complete suite passed with 17 responsive layouts, successful database restore, migration recovery, prior-image rollback and return to the candidate. All six cold starts completed with a 2197.5 ms median, 2231 ms maximum and no rebuffering. The [release report](infra/release.md) records local engineering thresholds, review findings, retests, ownership and remaining production decisions. The [experience review](infra/experience.md) covers the project skills and device matrix.

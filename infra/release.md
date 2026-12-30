# Release checks and recovery

Run `npm run check` after the README setup. Use only the isolated aniwhere-phase5 project and its ports 3505 and 3578. Tests change publication, expire grants, restart containers and remove their temporary accounts. The command runs Biome lint on application code and scripts, TypeScript on web and API (API through Docker), offline tests, production builds, database and delivery checks, Edge journeys and performance trials. The default browser is Edge. Set BROWSER_CHANNEL to chrome for an installed Chrome browser. Use CAPTURE_DIR for optional screenshots.

## Staging evidence

The reference environment was Windows, Docker Desktop, PostgreSQL 17, Node 22 Alpine containers and Edge 159.0.4402.78 in headless mode on loopback. Touch devices were emulated. [Phase 5](../tools/test-phase5.cjs) uses the actual hls.js player with bandwidth shaping and records decoded heights. [Performance](../tools/test-performance.cjs) runs six fresh authenticated contexts alternating 1366 × 768 and 390 × 844 with cache disabled and Chromium network emulation at 10 Mbps down, 2 Mbps up, 40 ms latency. Each opens the first 15-second episode from navigation through ended. Startup includes page load and authorization through the first playing event. Rebuffer time sums waiting to playing after startup. A trial without playback within ten seconds or without completion within thirty more seconds fails the run.

| Reference measurement | Observed | Local release gate |
| --- | --- | --- |
| Cold starts in ms | 2272, 2134, 2188, 2195, 2169, 2159 | Each at most 4000 ms |
| Median and worst | 2178.5 and 2272 ms | Track median and flag worst |
| Startup failures | 0 of 6 | 0 of 6 |
| Stalls | 0 events, 0 ms | At most 900 ms over 90 seconds |

The earlier Phase 6 run recorded starts of 2173, 2152, 2231, 2197, 2198 and 2200 ms. Median startup was 2197.5 ms and the maximum was 2231 ms. All six trials completed with zero waiting events after startup, zero stalled milliseconds and zero failures.

These are initial engineering gates for the local baseline. Four seconds allows headroom over the measured worst start. The one-percent rebuffer budget is for continuous playback only. Re-baseline on the selected origin, real devices and long-form media with the release owner before setting production targets.

## Installed skills retest

The full `npm run check` passed on headless Edge 159.0.4402.78, including 17 responsive layouts and the new profile and episode binding tests. A second browser resumed after 176 ms. Six starts took 2125, 2176, 2146, 2135, 2145 and 2209 ms. Median startup was 2145.5 ms, maximum 2209 ms, with no stalls or failed starts. Final monitoring showed no alerts or failed or stalled jobs. Tests used local samples and touch emulation.

The [four-skill review](experience.md#follow-up-with-the-four-installed-skills) used the project copies from commit `869456c`. The clean launch test passed, including the simulated API outage. Biome checked 58 files and three dependency audits reported zero known vulnerabilities. The prior images are the pair from the application audit below. Rollback and return to the candidate passed.

| Local evidence | Identifier |
| --- | --- |
| API image | `sha256:c9de1d513afea66ac51f1b44a281829cdf35a20ab30bd9484013f0de22b18afd` |
| Web image | `sha256:04ed24960f228eb84fa91d567d7888a0ad0d19690c2dfeccd4ed8ffcc4f4ce2e` |
| Temporary Restic drill, 74.164 MiB | `9b7d3411a6b9e168800d3c4c7a26b973c4f1ca55d155902b1d141bdabedeb119` |

## Final application audit

The complete `npm run check` passed on Edge 159.0.4402.78. All 17 responsive layouts passed. Six starts took 2196, 2243, 2192, 2176, 2249 and 2255 ms. Median startup was 2219.5 ms and the maximum was 2255 ms. All trials completed with zero stalls. The monitor reported zero alerts and no failed or stalled jobs. These results use local fixtures and emulated touch devices.

See [player and delivery findings](experience.md#earlier-player-and-delivery-review) for changes and skill coverage. Biome checked 57 files. The root, web and API lockfile audits reported zero known vulnerabilities. The first API build caught an incomplete rename in media authorization. The corrected build passed. A separate `npm run check:launch` loopback project verified a fresh catalog, credential rotation, demo file exclusion and a non-cacheable, empty 503 during an API outage.

The test gateway served authorized byte ranges without a local media port configured. The populated rehearsal checked 22 protected media objects. The prior image pair was the candidate in the local launch rehearsal below. Rollback and return to these new Docker image IDs passed.

| Local evidence | Identifier |
| --- | --- |
| API image | `sha256:88e1e6927e22cb5d99612d1b5ee1884d063e377b2771c3ea768b02ddb90c6bba` |
| Web image | `sha256:e1692a152d3deecb7d2ebadb67785b8a541bb21548ff51d5663555501247d583` |
| Ephemeral Restic snapshot, 66.343 MiB | `4bb24dc523d8add86d657e7ad24b7dc9a15cd1dfee715b505bd4a1dd3bd1dcc1` |

The scratch restore, deletion replay and migration recovery passed. An interrupted segment resumed at 2.9491 seconds, the same playhead as before retry. The second browser resumed in 303 ms. The local browser exercised native picture-in-picture entry and exit in a separate headless Edge check. Simulated support and refusal paths ran in the automated browser suite.

## Local launch rehearsal

The separate `npm run check:launch` project used the gateway build with `OMIT_DEMO=1` and an empty database. Always rebuild web, API and migration images with the edge override for that configuration. Reusing local demo images bypasses the build-time exclusions. Existing populated databases retain their data. Use a fresh database for public traffic. Inspect application copy, compiled assets and licensed replacements before approving a release.

The full populated staging suite passed on Edge 159.0.4402.78, including 17 layouts and second-browser resume in 253 ms. The six cold starts were 2390, 2362, 2301, 2321, 2348 and 2270 ms. Median startup was 2334.5 ms and the maximum was 2390 ms. All six completed without stalls. The final monitor reported no alerts or failed or stalled jobs.

The populated staging run used the following Docker image IDs. The rollback test verified the actual running IDs and catalog before and after switching. These identifiers belong to local images. Collect registry digests separately for deployment.

| Image | Local SHA-256 |
| --- | --- |
| Prior API | `1d4b9292448c252b5aa7a343ed82f8efe9b1c16420767d2135dc8d3b850a1145` |
| Prior web | `47faffd27770ca48b374581ef28d3a23d815c55b88d0efedfa4d497c9bb3caab` |
| Candidate API | `923a68c9d1bf091e44f53e8fdc3ec751784439dae9b5757ff5175ff5e5b178bc` |
| Candidate web | `eb8ea14872366c18d63b8b6038112915ecf65f9d418e2e4016b37c8e7246d488` |

The same staging candidate restored 349 files and directories (58.518 MiB) from Restic snapshot `0db68abaaae765f1054cbbc3dadf87d0334e7478685e12b814b7973505b73118`. This identifier is audit evidence only. The drill repository expired with its container. Migration 009 added a stable UUID for each viewer. The prior application remained compatible with the migrated schema. The separate scratch restore exercised viewer deletion, replay and later reuse of the same username.

## Operations retest

All seven items in the review table below had fixes in place. The staging retest checked all 22 adaptive objects, denial after withdrawal, the silent-source failure and successful retry, unique published episodes, and a switch to the prior API and web images and back. Biome checked 56 files with warnings treated as failures. The three dependency audits reported zero known advisories.

The local HTTPS test passed valid and invalid segment ranges, cross-viewer isolation after an authorized request and denial after expiry. The encrypted drill restored 50.698 MiB including the PostgreSQL dump and private objects, loaded the database and checked media references. Alpine warned that system locales were unavailable during initialization. The scratch cluster used the C locale and UTF-8. The separate failed migration rolled back and passed on retry. Playback resumed in a second browser after 313 ms. Completion, preferences and profile isolation survived a restart.

The full `npm run check` exited successfully on Edge 159.0.4402.78. All 17 responsive layouts passed. Six cold starts took 2216, 2282, 2319, 2303, 2291 and 2303 ms. Median startup was 2297 ms and the maximum was 2319 ms. All six played to completion with zero stalls. The final monitor reported no alerts, no failed or stalled jobs, 92% free media storage and 97% free database storage.

[Launch checklist](launch-checklist.md) tracks the items requiring a real host, licensed content, assigned operators or physical devices.

## Earlier audit after production and experience changes

The complete `npm run check` run exited successfully on Edge 159.0.4402.78. Biome checked 54 files. All three npm lockfile audits returned zero known advisories. Both application builds, the 17-layout matrix and the missing-caption regression passed. The player continued when subtitles failed. Volume and quality changes retained the original video element. The cross-browser resume time was 510 ms. The recovery drill verified the previous and candidate image pairs and the encrypted archive restored 42.879 MiB. Separate clean-database and existing-installation tests passed.

| Timed trial | Desktop or emulated touch | Startup in ms | Stalls |
| --- | --- | ---: | ---: |
| 1 | Desktop | 2313 | 0 |
| 2 | Touch | 2278 | 0 |
| 3 | Desktop | 2276 | 0 |
| 4 | Touch | 2342 | 0 |
| 5 | Desktop | 2322 | 0 |
| 6 | Touch | 2296 | 0 |

Median startup was 2304.5 ms, the slowest start was 2342 ms and all six trials finished. No waiting events were recorded after startup. The final local monitor reported zero alarms, no failed or stalled publication jobs, 92 percent free media storage and 97 percent free database storage. These measurements apply to this staging host only.

## Review and retest

| Finding | Action and evidence |
| --- | --- |
| High, fixed fixture-only allowlist could not authorize adaptive variants | Registered immutable file lists per episode. Every one of 22 objects rejected another user, a mismatched episode and an expired grant. Retry issued a fresh grant. |
| High, static demo catalog exposed withdrawn metadata | Next.js now rewrites the legacy path. Both catalogs excluded the hidden title, active media stopped and reopening returned 404. |
| Medium, missing audio could produce an incomplete job | FFmpeg requires an explicit track. Test rejected the silent source in source mode, then published one row on retry with a generated test tone encoded to AAC. |
| Medium, previous count assertion included withdrawn versions | Count published rows for the seed check and verify uniqueness separately in the publisher test. |
| Medium, Docker retained running containers after a cached rebuild | Force recreation in isolated staging. Verified the exact prior image IDs, then the exact candidate IDs and both HTTP smoke checks. |
| Medium, phone landscape artwork pushed Play below the dock | Reworked short landscape layouts and added an above-the-fold assertion. See [the layout review](experience.md). |
| Low, unused preview canvas dimensions | Removed two unused variables. Biome runs with warnings treated as failures. |

Manual Codex review covered the internal Nest and PostgreSQL services, parameterized queries, transaction boundaries, seed uniqueness, private object access, viewer ownership, bounded fixture catalog, Compose mounts and host port bindings. Automated tests check conflicting writes, isolation, anonymous requests, unsupported playback, service restart and recovery. No independent third-party security review or deployed edge test was performed. The trusted operator service holds database credentials and must remain inaccessible to viewers. The [operations workflow](operations.md) adds separate database roles, login quotas, credential rotation, session expiry cleanup, object inventory and an encrypted snapshot drill. A local Caddy HTTPS test covers cookie flags and expiry against the staging gateway. The extended check follows the variant playlist to a segment, requests a 188-byte range and an invalid range, and checks denial for anonymous and other signed-in viewers after an authorized request. It repeats the range request after rights expire. External routing, rights clearance, independent review and operational sign-off remain outside this local run.

## Production-readiness follow-up

- The privileged database startup task runs separately. Tests check the login, publishing and backup grants, rotate the application credentials, exercise authentication limits and verify bounded requests and private counters.
- The local HTTPS gateway test uses a temporary staging rights window. It verifies a trusted local certificate, secure session cookie attributes, rejection of anonymous requests and loss of existing and new access when the window closes.
- The snapshot drill restores an encrypted archive of the database and private objects. Live session and throttle records are excluded. The separate database drill restores to a new database and exercises failed migration recovery. Retain the previous image IDs before starting a build because Docker may retire the untagged image as soon as the new tag is assigned.
- The full check runs dependency advisories for the root, API and web lockfiles. It also checks the controls identified in [the experience review](experience.md).
- Production release is still gated on the real hosting, licensed content, geographic restrictions, named operators, off-host backup recovery, monitoring delivery and supported-device evidence described in [operations](operations.md). The local TLS drill does not provision a public certificate or CDN.

## Viewer journey

The Phase 6 staging journey covered signup, authentication, keyboard and touch discovery, saving, season selection, playback, seeking, captions, fullscreen, skip markers, autoplay, start over, completion and logout. Native HLS and the hls.js fallback passed. A blocked fragment recovered at 2.9545 seconds with the same playhead. The second browser resumed in 210 ms. Completion, preferences and profile isolation survived a service restart. The delivery check observed decoded 180p, 540p and 180p in sequence. Manual quality selection, automatic mode, mute and volume worked with a generated PCM track transcoded to AAC.

## Recovery drill

The staging drill streamed a PostgreSQL custom-format dump into a new randomly named database, verified catalog and publication counts, injected a failing migration transaction, checked that the probe table rolled back, replayed migration 006 and removed only the scratch database. Previous local API and web images served the catalog and title checks before switching back to the candidate. Preserve compatible schema changes across rollback. Withdraw newly formatted media before rolling back an API that lacks adaptive delivery support.

For a full rollback rehearsal set PREVIOUS_API and PREVIOUS_WEB to known-good local image references, then run `node tools/test-recovery.cjs --rollback` with the staging variables from the README. The check uses [the override](rollback.yaml) and restores the candidate in a finally block. On a first build with no image pair, run the database drill and retain the images for the next distinct candidate. No image is pushed. Keep a known-good pair, a matching private object snapshot and an encrypted off-host database dump for each deployment. Test restores in a separate environment before switching traffic. Never restore over the running database as a rehearsal.

## Responsibilities

- The release operator records candidate and prior digests, checks staging results and authorizes deployment or rollback. Hold a release on failed health checks, failed journey, data mismatch, access-control failure or missed performance gate.
- The service operator monitors health, error and denial rates by endpoint class, startup failures, playback stalls, storage capacity and stalled publication jobs. Investigate failures without logging playback URLs or session material. Pause publication and isolate affected content on access failures.
- The database operator owns backup schedules, retention, restore verification and migration compatibility. The content operator owns rights, region restrictions, caption and audio review and withdrawal. Assign named operators and escalation contacts before launch. No production monitoring service, on-call rotation or backup destination is provisioned here.

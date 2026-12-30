# Media delivery decision

Use an operator-run FFmpeg worker, private immutable objects and an authenticated delivery gateway. A regional private object bucket and CDN are the production target. No vendor, paid resources, Cloudflare zone or public endpoint has been provisioned. Local staging uses a Docker volume as the object store and the loopback media service as the gateway. It exercises authorization on every request. It does not simulate a geographically distributed CDN.

## Before choosing a region or signing a contract

- Staging runs only on the Docker host with no provider charges. Select a single origin region after confirming licensed territories, data residency and proximity to viewers. Restrict distribution to authorized regions. No public territory has been cleared.
- Budget from measured bytes and minutes. At target video rates of 180 and 1,600 kbps with 96 kbps audio per rendition, one hour is approximately 0.89 GB across both variants before transport overhead. An hour viewed at the high target transfers about 0.76 GB before overhead. Price encoding compute, stored GB-months including retained versions and backups, origin requests and egress, edge delivery, authentication and monitoring separately. Obtain current quotes before purchase.
- Target modern browsers with H.264, AAC and native HLS or MediaSource through hls.js. The browser tests cover Edge on Windows including touch emulation. Validate physical iOS, Android, Safari, slow networks and any required DRM before launch. No native apps or DRM are provided.
- The two owned test shorts and generated artwork are for local evaluation only. The staging job reuses the first short as an unpublished test slot. Verify title, subtitle, audio, preview, codec and geographic rights before any external distribution.
- Keep buckets private with worker-only writes and gateway-only reads. Require TLS, exact web origins and per-request authorization before cache lookup, including byte ranges, previews and captions. Never put viewer grants into shared caches or logs. Test a warm cache with another account, revocation and token expiry on the chosen edge before traffic. Cloudflare review is conditional on selecting Cloudflare.

## Publishing operations

Only trusted operators with Docker access can start the optional publisher service. This is host-level access. Do not grant Docker access to editors or viewers. The operator service runs as node, exposes no port, reads a trusted source directory and writes a separate private volume. The media service has read-only access to that volume. The public API has no publish route.

Build with `docker compose --profile ops build publisher` after starting the stack. For a disposable staging catalog use the setup in the README. Run these commands there.

```sh
docker compose run --rm --no-deps -T publisher publish sample.json
docker compose run --rm --no-deps -T publisher withdraw neon-ronin-s1e3
docker compose run --rm --no-deps -T publisher hide-title 5
docker compose run --rm --no-deps -T publisher show-title 5
```

To supply different inputs, point PUBLISH_INPUT at a private directory outside Git containing a job like [sample.json](sample.json). Use a seeded episode slot and stable key. Provide a trusted whole-second MP4 between 5 seconds and 4 hours, a simple English WEBVTT file with HH:MM:SS.mmm cue ranges, and ordered intro and credits markers in whole seconds. Audio accepts source, a WAV filename or silence for a silent short. Match audio length to video. Filenames use letters, numbers, hyphens and underscores. The optional fixtures subdirectory holds the included source. The operator must pre-clear rights and inspect media before publication.

Each job creates aligned two-second MPEG-TS variants, muxed AAC, an English caption file, a five-second silent preview, a 5 by 3 seek sheet and markers. After decode checks a database transaction swaps the object allowlist and invalidates prior grants. Failure leaves the prior valid release intact. Inspect publication_jobs for status and attempts. Retry the same key after fixing the input. Withdrawal removes playback access, including future requests under existing grants. Bytes already buffered cannot be recalled. Renew an expired playback grant with Retry while the login remains active. Expired logins require authentication.

Retain previous object versions for rollback. Reconcile unreferenced directories against database and backup references before manually retiring them. Staging has no automatic garbage collection. The encrypted snapshot job includes the SQL dump and the full object volume. See [operations](operations.md) for snapshot verification and safe cleanup.

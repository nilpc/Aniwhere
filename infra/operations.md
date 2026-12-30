# Production operations

## Boundaries

Local development listens on loopback. Use a different project, database, secret set and private object volume for production. Never use the release test project or its credentials for viewers. All staging tests use the aniwhere-phase5 Compose project. They change publication, rights dates and credentials in that project. The local edge test issues a localhost certificate and trusts only that test CA in its Node client. It does not add a root to the OS certificate store.

### Before public traffic

Use the [launch checklist](launch-checklist.md) to collect owner decisions and record the provider-specific checks.

1. Record the release approver, primary and secondary on-call contacts, database owner and content owner in the deployment system. Set an escalation channel and test alerts.
2. Document the approved domain, processing and storage regions, permitted territories, release and expiry windows, distribution rights and any DRM obligations. Replace or clear all demo art, metadata and previews before exposing the website. Hiding a catalog row does not revoke a static artwork license. Do not present the local samples as licensed content.
3. Set PUBLIC_ORIGIN to the exact approved HTTPS origin without a trailing slash. Include it in the environment for web, media, API, gateway and migrations. Use the same-origin route /api/stream. The public mode excludes local fixture files, requires immutable media packages and filters out titles without a future titles.rights_until on catalog, playback, history, progress and media access. Only a database operator may set the rights deadline after verifying the rights record. The publisher can withdraw content without extending rights. Territorial restrictions must be enforced at the approved edge.
4. [The Caddy override](edge.yaml) binds only to loopback, with EDGE_PORT defaulting to 443. Use it behind approved ingress with correct TLS, host forwarding and client address handling. Expose only that ingress. Forward no client-supplied identity headers directly to the web service. Caddy overwrites X-Real-IP. If another proxy sits in front of it, configure and validate the trusted proxy chain before launch. Retain private responses outside shared caches. Test signed-in and anonymous requests against the chosen edge, including byte ranges, after cache warmup and after withdrawal. Disable access logging of URLs and cookies.
5. Run the staging release suite and a production-like rehearsal using physical devices and licensed long-form content. Record the supported browser matrix, startup and rebuffer targets and actual measurements. Preserve immutable image digests and the matching backup. Do not ship a build that misses the release gates.

## Database and access

Only PostgreSQL and the one-shot migration service receive the database administrator password. The migration service seeds the schema and creates separate credentials for application, publishing and backup. Each consumer mounts only its own read-only credential volume. The application cannot publish. The publisher cannot read account passwords. Backup has read access to the public schema and no application write grant. Protect Docker access, host volumes, repository credentials and the administrator credential through the hosting environment's secret manager. Do not put them into Git, shell history or logs.

The API uses shared PostgreSQL rate windows for registration and login. There are eight attempts per normalized name and action per ten minutes. Success resets that name's counter. Global minute budgets are 60 registrations and 180 logins. Public mode also permits 20 combined attempts per minute per gateway-supplied client address. The API stores digests for these counters. Validate those initial budgets against expected traffic. Expired quotas, seven-day viewer sessions and two-hour playback grants are removed on API startup and every five minutes. Viewer profiles and viewing history require an approved privacy and deletion policy before public use.

### Viewer deletion and recovery

The database operator handles verified deletion requests. Migration 009 assigns each registration a random `erasure_id`. Resolve that identifier against the verified viewer in the restricted database console. Record the identifier, request time, authorization and outcome in a protected deletion ledger outside the backup set. Retain the minimum record needed to cover every restorable backup under the approved policy. Do not store passwords, session tokens or account names in that ledger.

Pause account changes for the affected viewer. In a private operator session, run the following with a bound UUID from the ledger and the correct database selected. The command reads [the SQL script](erase-viewer.sql) from the repository root.

```sh
docker compose exec -T db psql -XAtq -U aniwhere -d aniwhere -v erasure_id="$ERASURE_ID" < infra/erase-viewer.sql
```

Expect one deletion on first execution. Investigate an unexpected zero before closing the request. Foreign keys cascade to profiles, progress, login and playback sessions. The transaction also clears username-based throttle entries. Verify the account is absent and handle any external data stores separately.

Keep restored systems offline. Apply migrations and replay all applicable ledger entries before reopening access. A zero is expected when the account is already absent. Never match a deletion on username alone. Stop recovery if a backup predates migration 009 and lacks the original identifier. A new UUID generated during migration cannot match the ledger. Reconcile those backups separately or let them expire before collecting public registrations.

### Rotation

Drain writers and pause scheduled backups. In the target Compose project run the following during a maintenance window.

```sh
docker compose run --rm --no-deps -T migrate --rotate
docker compose up -d --wait --no-deps --force-recreate api
docker compose run --rm --no-deps -T publisher inventory
npm run monitor
```

Add `--revoke-sessions` to the migration invocation only for intentional global sign-out. New publisher and backup jobs load the new keys. If provisioning is interrupted, rerun migration before restarting consumers. Rotate the administrator credential in PostgreSQL and the secret manager together. Rotate the backup repository key using Restic's key management and verify access with the replacement before retiring a key. Public TLS keys and any external provider keys remain with their respective operators.

## Backup and media retention

Provision an encrypted Restic repository on an approved off-host destination. Inject RESTIC_REPOSITORY and RESTIC_PASSWORD into the snapshot job, plus BACKUP_ACCESS_KEY_ID and BACKUP_SECRET_ACCESS_KEY when needed. Keep a separately protected recovery copy of the repository credentials. The snapshot job does not initialize or delete an external repository. Run it before each release and schedule recurring backups with the database operator. The job waits up to 60 seconds for the publisher's advisory lock and holds it through verification. Schedule outside publishing windows and treat a timeout as a failed backup. Pause other maintenance, schema changes and manual rights edits during capture.

```sh
docker compose --profile ops build snapshot
docker compose run --rm --no-deps -T snapshot backup
```

A private temporary filesystem holds the database dump. Size it above the database dump and restore working set. The archive excludes active login and playback grants and throttle buckets. It includes the private object volume. A repository check follows each backup. Run `docker compose run --rm --no-deps -T snapshot drill` in staging. It uses an ephemeral local repository, reads all encrypted data back and loads the dump into a temporary PostgreSQL cluster with a private Unix socket and no TCP listener. It compares publication counts, checks that the three transient tables are empty, checks each registered asset against a nonempty restored file and compares the full object tree. The archive path `/objects` corresponds to the worker's `/home/node` volume, including its `objects` subdirectory. This rehearsal leaves off-host durability and recovery time to be verified with the chosen provider.

Restore the selected snapshot to an isolated environment. Provision the schema roles first. Restore the database archive to a new empty database, restore the matching private objects with the worker's volume ownership and run the matching migrations before starting the API. Verify publication, playback, account isolation and object counts before any traffic change. Apply an approved retention policy to both database and media snapshots.

`publisher inventory` counts unreferenced UUID package directories older than 30 days. Only after backup validation and retention approval, `publisher prune --backup-verified` removes those unreferenced versions under a publication lock. Referenced withdrawn packages are retained. Do not run pruning during a restore.

## Monitoring

Run `npm run monitor` from a trusted host in the intended Compose project. The command returns JSON with service health findings, pressure on database and media storage, publication failures and stalled jobs, counters per endpoint and player timing totals. It exits nonzero for alarms or failed collection. The internal API metrics are not proxied publicly. Client signals include event type and elapsed milliseconds only. Counters are per API process and reset on restart. Collect deltas and track restarts. Treat client metrics as advisory.

Start with one collection per minute per API instance. The `recent` field covers the current uptime minute and up to four preceding minutes. The monitor flags any server error, player failure or individual startup over four seconds. It flags an endpoint when at least ten denials and rate limits together account for at least 20% of successful, denied and limited requests. Over 900 ms of combined stalls in the window triggers an advisory alarm. This volume-sensitive threshold needs tuning for the expected audience. The release suite measures the rebuffer ratio separately over 90 seconds of playback.

Schedule collection with the hosting platform and route failures to the named service operator. Configure a separate missing-run alarm and track the last successful off-host backup against the approved recovery point objective. Alert on health failures, server errors, increased denial rates, player startup failures, missed playback gates, jobs processing for over an hour, backup failures and less than 15 percent free capacity. Rehearse responding to each alert and document the restoration time and acceptable data loss with the release owner. No external system is contacted by the local monitor.

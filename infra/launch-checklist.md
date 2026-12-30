# Public launch checklist

Keep traffic disabled until the release owner records evidence for every item. Copy this checklist into the private deployment record for each release. Record owner, date and evidence link. Store credentials and recovery keys in the hosting secret manager only.

## Decisions needed from the site owner

| Decision | Details to provide |
| --- | --- |
| Address and infrastructure | Canonical HTTPS domain, DNS administrator, hosting provider, ingress or CDN, processing and storage regions, monthly budget and expected peak concurrent viewers |
| Catalog | Cleared artwork, previews, metadata, video, audio and captions. Provide the allowed countries, start and end times in UTC, rights evidence and DRM obligations for each title. |
| Viewer data | Approved privacy terms, retention and deletion procedure, support contact and person responsible for handling requests |
| Service coverage | Supported browsers and physical devices, startup and rebuffer targets, release approver, content and database owners, primary and backup on-call contacts and escalation channel |
| Recovery | Off-host backup provider and region, maximum acceptable data loss, recovery time target, retention period and recovery key custodian |

## Completed locally

- [x] `npm run check:launch` built the gateway variant in a fresh disposable project. It checked origin agreement, loopback ingress, internal-only services, an empty database after migration and rotation, an empty catalog and exclusion of local artwork, seed JSON and media fixtures from their serving locations.
- [x] The populated HTTPS rehearsal checked the test certificate, client address override, secure cookies, private cache headers, ranges, anonymous and second-viewer denial, rights expiry and service logs for the test account and playback URLs. Publication tests covered withdrawal across 22 protected objects.
- [x] The development stack passed frontend checks at 320, 390 and 1366 pixels. Staging exercised permission separation, login limits and credential rotation.
- [x] The local monitor returned failure for an absent project. Alert simulations exercised storage, job, request and playback alarms. A backup with missing credentials failed before any upload. The encrypted temporary repository restored PostgreSQL and media.
- [x] [Deletion replay](operations.md#viewer-deletion-and-recovery) removed a synthetic viewer, profiles, progress, active sessions and a name-based rate limit in a scratch database. Restoring a pre-deletion dump and replaying the ledger entry removed them again. A new registration with the same name survived another replay.

- [x] The full `npm run check` passed 17 responsive layouts, six timed starts, migration recovery and rollback. [Local release evidence](release.md#installed-skills-retest) includes the prior and candidate image IDs and the temporary snapshot ID.

## Remaining verification with the chosen providers

- [ ] Provision a separate production project, restricted access, fresh secrets, private storage and database. Confirm the origin and every service agree on `PUBLIC_ORIGIN`. Verify migrations and rotation in a separate rehearsal environment.
- [ ] Check DNS and TLS on the approved ingress before opening access. Confirm direct service ports are unreachable, client address forwarding is correct and private responses bypass shared caches. Confirm logs omit tokens, cookies and playback URLs.
- [ ] Remove uncleared static files and seed data. Test title visibility, original and second viewer access, byte ranges, withdrawal, expiry and allowed and denied regions through the selected edge. Verify any required DRM with the content owner.
- [ ] Run [the release suite](release.md) only in isolated staging. Test licensed long-form playback on the agreed physical devices and target networks. Record results and review login limits against expected traffic.
- [ ] Run [the monitor and backup jobs](operations.md) on the approved schedule. Confirm failed and missed jobs page the primary and backup responders. Restore an off-host snapshot in isolation and compare measured data loss and recovery time with the agreed targets.
- [ ] Confirm the approved identity check, external ledger, retention policy and deletion replay against the actual off-host restore and any external data stores. Record independent review findings and resolution.
- [ ] Record candidate and prior image digests, matching snapshot ID, migration compatibility, rollback rehearsal and explicit approval before routing public traffic.

# Aniwhere contributor instructions

Aniwhere is a video-on-demand platform. The first viewer journey is to open a title, play an episode, seek, leave, and resume on another device. Use Netflix as a reference for playback behavior. Give Aniwhere its own typography, artwork, icons and motion.

## Before changing code

1. Read [PHASES.md](PHASES.md) for the current milestone and [SKILL.md](SKILL.md) for the implementation and review workflow.
2. Inspect Git status and the relevant app, tests and package scripts. Preserve unrelated work. Start with the first open milestone unless the user specifies a different task.
3. Keep changes focused on a testable viewer or operator outcome. Record new setup steps in README.md. Mark a milestone complete only after its exit checks pass.

## Architecture

Use TypeScript and a single repository. The following paths are planned until the first build lands.

| Path | Responsibility |
| --- | --- |
| `apps/web` | Next.js App Router. Render catalog pages on the server. Keep the interactive video player and browser APIs in client components. |
| `apps/api` | NestJS modules for catalog, identity, playback sessions and viewing progress. Own validation, access decisions and database migrations here. |
| `packages/contracts` | Shared API schemas and types. Keep database models and server credentials out of browser bundles. |
| `infra` | Local media fixture configuration and deployment notes. Keep the Compose entry point at the repository root. |

PostgreSQL stores catalog metadata, track references, episode markers, profiles and progress. Store video files separately. NestJS authorizes playback and returns a manifest location. The browser requests media directly from a local media service in development or a protected delivery service in production.

## Implementation rules

- Use Docker multi-stage builds for web and API. Pin runtime versions, commit a lockfile and install from it. Provide health checks, a persistent database volume and a repeatable migration and seed workflow.
- Keep real secrets, private media and generated build output out of Git. Use placeholders in `.env.example`. Never log session credentials or signed playback URLs.
- Derive profile ownership from the authenticated session. Check access for each title, episode and progress operation. Enforce publication status on the server.
- Keep playback state tied to the media element. Dispose of listeners, timers and streaming instances on source changes and unmount. Avoid rebuilding the player when saving progress.
- Use owned or licensed media and keep attribution with test fixtures. Do not copy another service's brand assets or source code.

## Verification and handoff

Run the relevant formatting, lint, type, unit and integration checks from the repository scripts. For player work, test a real video in a browser using keyboard and touch layouts. For build changes, run `docker compose config --quiet`, `docker compose build` and `docker compose up -d --wait` once Compose exists. Verify the viewer journey after startup.

Report changed paths, checks run, observed results and remaining gaps. Distinguish manual reviews from tool runs. Keep commits, pushes and deployment separate unless requested.

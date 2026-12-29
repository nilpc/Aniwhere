---
name: aniwhere-streaming
description: Guide Aniwhere player design, motion, media delivery, backend changes and release reviews for Next.js, NestJS, PostgreSQL and Docker.
---

# Aniwhere implementation playbook

Use this guide with [AGENTS.md](AGENTS.md) and the acceptance checks in [PHASES.md](PHASES.md). Pick the workflow for the change and record what was actually tested.

## Select the tools

Check installed capabilities at the start of the task. The table assigns project roles. A listed name does not establish installation or prove a review ran. Read each available tool's instructions before use. If a tool is missing, perform the corresponding manual check and record the gap. Verify the source before installing any similarly named package.

| Requested tool | Intended use in Aniwhere | Evidence to keep |
| --- | --- | --- |
| taste-skill | Set the visual direction from real artwork, typography and spacing. | Desktop and mobile views with a clear primary action. |
| UI UX Pro Max | Review navigation, focus order, contrast and touch controls. | A keyboard walkthrough and any accessibility fixes. |
| 21st.dev | Look up relevant React patterns before building controls. Check licensing and adapt only useful parts. | Reference and rationale for reused components. |
| Remotion | Render optional title sequences or promotional clips offline. | Preview, duration, asset rights and export settings. |
| Astryx | Review transition ideas against playback and navigation tasks. | A motion example and its reduced-motion equivalent. |
| Unslop | Remove generic filler, repeated panels and decorative clutter. | Before and after views of the affected screen. |
| Hallmark | Check consistency of Aniwhere typography, iconography and brand details. | A comparison across browse, details and watch screens. |
| codex-audit | Review API, database, Docker and regression risks. | Findings by severity, affected path, fix and retest. |
| cloudflare-audit | Review edge configuration when Cloudflare is used. | Redacted configuration evidence and access or cache test results. |

## Design the viewing experience

Start with a real frame, one title and one primary action. On browse pages, align artwork and titles to a shared grid. Give Continue Watching a visible position and a resume time. Test long titles, empty rows and unavailable episodes. Keep artwork legible without relying on hover.

On the watch screen, let the video fill the available area while preserving its aspect ratio. Use restrained edge gradients behind controls, a single accent for progress and clear focus outlines. Place back and episode context at the top, with the timeline and controls below the picture when space permits. Keep captions clear of controls. On narrow screens, put secondary actions in a labeled menu.

Use short opacity transitions for overlays. Respect reduced motion, avoid flashing effects and keep controls immediately usable. Never delay playback for an intro animation. Use the native video element for viewing and reserve rendered motion assets for optional media.

## Build and test playback

1. Load an authorized HTTP Live Streaming (HLS) manifest. Prefer native HLS when supported, use hls.js on compatible browsers otherwise, and show a clear fallback when neither path works.
2. Model loading, playing, paused, seeking, buffering, ended and error states from media events. Show a play button if autoplay is blocked. Keep controls visible while paused, focused, scrubbing or using a menu.
3. Provide play/pause, ten-second jumps, volume, mute, elapsed and remaining time, preview thumbnails, speed, audio tracks, subtitles and fullscreen. Offer picture-in-picture and quality selection where supported. Hide unavailable tracks and actions.
4. Support Space or K for play/pause, arrows for seeking, M for mute, F for fullscreen and Escape to dismiss overlays. Respect focused controls and text fields. Give the timeline a keyboard-accessible slider with a spoken time value.
5. Show Skip Intro only inside a valid marker range. Offer a cancellable next-episode countdown when a published successor exists. Respect autoplay preferences. Without a successor, offer replay or return to details.
6. Save progress periodically and on pause, seek completion and navigation where possible. Use one row per profile and playable item. Reject stale updates, clamp positions to the duration and keep completed items out of Continue Watching until replay starts.
7. Test slow startup, interrupted delivery, expired access and retry. Preserve the playhead across a recoverable failure. Check that switching episodes clears the old state and never saves progress to the wrong episode.

## Review the backend

- Exercise anonymous, authorized, wrong-profile and unpublished-title cases. Verify access checks for manifests, segments, subtitles and thumbnail sheets. Test expiry during playback.
- Check request schemas, bounded pagination, parameterized queries, uniqueness constraints and concurrent progress writes. Test migrations against a fresh database and an existing fixture.
- Inspect Docker build context, runtime permissions, exposed ports, health checks and secret handling. Confirm a restart preserves viewing history.
- If Cloudflare is selected, review origin access, TLS, allowed origins, cache rules and token expiry. Confirm a second viewer cannot retrieve private responses from a warm cache. Keep session and progress responses out of shared caches.
- Record the environment, expected behavior, observed behavior and unresolved risks. If no edge environment exists, mark that review pending.

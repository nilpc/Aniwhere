# Experience review

Reviewed the project playbook against the actual Edge layouts and selected the following changes. This was a direct review of the app and its source. No external UI code was copied.

| Project skill | Review and decision |
| --- | --- |
| Taste | Keep the original panoramic art and custom Neon Ronin lettering. Protect the text side of each composition at tablet widths. Move the primary action above the phone landscape dock. |
| UI UX Pro Max | Check visible focus, tap targets, overflow, long labels, empty results and reduced motion. Add a 44 px episode link and retain native form controls. Browser checks replace the unavailable local Python search helper. |
| 21st.dev | Looked up player and volume control patterns. Kept the existing media element and control row so changing quality or volume does not restart playback. |
| Remotion | Reviewed the 960 × 540, 30 fps, 450-frame spotlight. Keep the optional muted composition behind its own failure boundary and use the original static art for reduced motion. No new render was needed. |
| Astryx | CLI unavailable. Reviewed existing transitions directly, keeping feedback short and honoring reduced motion on the arrow, spotlight and player. |
| Unslop | Reuse the dark surface colors, remove redundant landscape copy in short viewports, keep episode access explicit and suppress controls for unavailable tracks. |
| Hallmark | Keep the signature ink and scarlet palette. Use the title's scene color for artwork accents and a consistent red for actions, focus cues and playback progress. |
| Codex Audit | Direct source review and staging retests. See [release evidence](release.md). No independent CLI review was run. |
| Cloudflare security audit | Reviewed local delivery and cache checks. No Cloudflare configuration exists here. Edge-specific verification remains a deployment prerequisite if selected. |

## Follow-up with the four installed skills

The earlier review missed the project copies in `.agents/skills`. This pass used those versions, whose sources are listed in [SOURCES.md](../.agents/skills/SOURCES.md). The installation does not add website dependencies.

- Astryx CLI 0.7.36 provided MediaTheme guidance. The player uses the existing ink palette for media scrims and controls. The dock has a solid background and the header keeps a darker surface under text.
- Unslop captured the local browse page before and after the changes. Artwork fallbacks share a neutral background, episode links use a matching SVG icon and the decorative promo canvas is hidden from assistive technology.
- Hallmark scanned 14 source files and the localhost page. The second rendered sweep returned zero failures. Its five screenshots covered 1280, 1440 and 1920 desktop widths and a 375-pixel phone. The fresh-context reviewer flagged unsupported popularity claims, planned episodes labeled as new releases, narrow movie artwork, obscured numerals and clipped filters. All five were addressed. The revised movie row scrolls, ranks fit beside their posters, and recommendation filters wrap on narrow screens. Tests check all three behaviors.
- Codex Audit used the direct review path for Codex-authored code. Source and test review covered publication, database ownership and revisions, media access and recovery. Added checkpoint tests for malformed completion and position values and mismatched slot and episode fields. No independent external audit was performed.

Hallmark advisory decisions: retain the 34 off-grid spacing values where they fit the existing compact player and responsive artwork. The full poster is deliberately a button. The accented genre is separate from the heading. The episode loads protected video with a loading state and no unrelated static poster. These four decisions account for the 37 Reflex matches. The single warning about the 38-character synopsis width was accepted because it is a short lead over artwork. Screenshots and direct browser checks confirmed the controls remain visible.

## Earlier player and delivery review

The [project playbook](../SKILL.md) covers nine areas. Taste and UI UX Pro Max informed the desktop and touch checks. The 21st.dev player search was used for comparison only. The existing React player already owns the active media element. Keeping it in place preserves playback state when settings change. The Remotion review covered the 450-frame spotlight source and four existing timelines. No new promotional footage was required.

Astryx, Unslop, Hallmark and codex-audit were unavailable as standalone tools. Direct checks covered reduced motion, redundant controls, brand and spacing consistency, request validation, database access and build contents. Caddy handles local HTTPS. No Cloudflare account or deployed routing was examined.

| Priority | Finding | Change and regression coverage |
| --- | --- | --- |
| High | A missing upstream catalog URL could select bundled demo data in public mode. | The route requires an upstream in public mode, returns an empty 503 on outage, and disables caching. The clean rehearsal stops the API and checks status, body and cache header. |
| Medium | Public authorization and streaming depended on a valid development port. | The edge override removes both port settings. The HTTPS test requests an authorized segment and repeats after expiry. |
| Medium | The API did not check the saved username type before binding the query. | Reject missing or non-string names and verify that the next valid write still has its original revision. |
| Medium | Generated promo frames and videos were included in Docker build inputs. | Ignore export directories and TypeScript build state. The fresh build checks that the web image contains no export directory. |
| Medium | Settings could lose keyboard focus and supported players lacked picture-in-picture. | Wrap forward and reverse Tab within the settings panel. Escape returns to the trigger. Only expose supported actions. Browser tests simulate entry, exit, refusal and lack of support. |

## Implementation verification

The final 17-layout run passed the added header, hero and focus checks. The missing-caption and playback-continuity checks also passed in the full suite.

The follow-up check measured the Home logo at 40 px tall, the Home navigation control at about 41 px wide and the small-phone info button at 40 px wide. These now have 44 px minimum targets. The Search field previously indicated focus only with a light border. It now has a two-pixel rose outline, and keyboard controls use the same accent with a dark separator and a forced-colors fallback. The episode link retains its 44 px minimum height.

The player hides the caption selector and CC button after a track load failure and displays a short status in settings. It keeps the same video element across quality and volume changes. Audio and manual quality controls are conditional on actual media support. Tests cover [caption failure](../tools/test-phase2.cjs), [adaptive playback and playhead continuity](../tools/test-phase5.cjs), [reduced motion and search](../tools/test-phase4.cjs) and the [promotional timeline](../tools/test.mjs). The local HTTPS gateway is now covered by [an edge test](../tools/test-edge.cjs). Cloudflare remains unselected.

[Responsive checks](../tools/test-responsive.cjs) cover 320 × 568, 360 × 800, 390 × 844, 430 × 932, 568 × 320, 667 × 375, 844 × 390, 600 × 960, 701 × 900, 768 × 1024, 820 × 1180, 912 × 1368, 1024 × 768, 1280 × 720, 1440 × 900, 1920 × 1080 and 2560 × 1440. They resize browser contexts and check key control bounds and overlaps, horizontal overflow and primary action visibility. A separate journey uses touch events and keyboard focus. These checks do not establish compatibility with every physical device.

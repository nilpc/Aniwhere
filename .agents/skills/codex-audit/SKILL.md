---
name: codex-audit
description: Use when auditing or reviewing code changes — invokes Codex CLI as a mandatory second reviewer via `codex exec --skip-git-repo-check --sandbox read-only`, parses findings tolerantly, verifies every finding against the actual code, and uses Codex's test-gap analysis to extend Claude's own test suite. Triggers on "отревьюй", "проверь", "аудит", "review", "audit", and inside simplify / requesting-code-review flows. Required in Mode A (Claude-authored changes). Read-only sandbox — Claude stays owner of all edits.
---

# Codex Audit

## When to use

Activate this skill whenever you are about to audit or review code changes. Triggers:

- User says any of: "отревьюй", "проверь", "аудит", "review", "audit"
- User invokes `/codex-audit` (or any alias the router maps here)
- You are inside a `simplify` or `superpowers:requesting-code-review` flow and code changes are in scope

Automatic pre-commit / post-implementation triggers are **out of scope for v1** — a skill file alone cannot intercept those events (hooks required). Do not fake them.

## Modes

This skill supports three modes depending on who authored the changes under review:

### Mode A — Claude author, Codex auditor (primary, mandatory)

Changes were produced by Claude in the current session. **Calling Codex is not optional.** "This change is too small", "I'm confident it's fine", "the diff is trivial" — these are exactly the rationalizations this rule exists to block. If you are auditing your own work, you call Codex. No exceptions in v1.

### Mode B — Codex author, Claude auditor

User ran Codex separately and asks you to review the result. Do your own review via `git diff`, `git log`, reading files. **Do not call Codex again** — self-review by the author is pointless and wastes the second-opinion budget.

### Mode C — Mixed authorship

Diff contains work from multiple authors (Claude + Codex + user). You remain the primary reviewer. You **may** still call Codex on the non-Codex-authored parts. If attribution per-file is unclear, default to Mode A and call Codex on the whole scope — the cost of a small amount of self-review noise is lower than the cost of skipping a real audit.

### Mode selection

- Entirely Claude-authored in this session → A
- Explicitly Codex-authored with no other authors → B
- Mixed or partially known → C
- Genuinely ambiguous → ask the user, fall back to A

## Invocation

Call Codex via the `Bash` tool with this exact command shape:

```bash
codex exec --skip-git-repo-check --sandbox read-only --cd "<repo_root>" "<prompt>"
```

Flag rationale:

- `--skip-git-repo-check` — required whenever `<repo_root>` is not a git repository. Always include it; harmless if the dir is a repo.
- `--sandbox read-only` — Codex may inspect the permitted workspace in read-only mode but cannot write. This is deliberate. You stay the sole owner of all edits. Never upgrade to `workspace-write` or `danger-full-access` from this skill.
- `--cd "<repo_root>"` — anchor Codex to the project root so its filesystem exploration has a clear starting point. Quote the path (Windows paths with Cyrillic directory names break unquoted).

Give Codex a timeout of **300 seconds** on the Bash call. Large repos can take 2–3 minutes; anything beyond 5 min is a failure — see the retry policy.

### Prompt template

Fill the placeholders before passing the string to Codex. Keep the structure verbatim — it is what makes the output parseable.

```
Audit recent changes in this repo.

Scope: <files list or commit range, e.g. "src/auth/*.ts" or "HEAD~3..HEAD">
Task context: <1–2 sentences: what was being done and why>
Known invariants / acceptance criteria: <anything the reviewer should treat as required behavior; "none" if unknown>
Focus areas: bugs, edge cases, security, missing test coverage

Return structured output in markdown, using exactly these two section headers:

## Findings
- severity (critical/major/minor) | file:line | issue description | suggested fix

## Missing test cases
- function or module | scenario | why it matters
```

Pass intent explicitly. Without `Task context` and known invariants, the "missing test cases" section devolves into speculation.

### Binary / generated / lock files

Strip them from `Scope` before invoking. Codex on lockfiles is wasted tokens and surfaces noise. If the diff contains a mix, narrow `Scope` to source files only and mention the excluded paths in `Task context`.

## Failure and retry policy

Codex invocation is not guaranteed to succeed. Handle every failure mode explicitly — never silently skip the second opinion.

- **Non-zero exit, empty stdout, or transport error** → retry once with the same prompt. If the second attempt also fails, tell the user: "Codex audit unavailable (reason), falling back to Claude-only review" and proceed with your own review.
- **Stdout has content but no `## Findings` / `## Missing test cases` headers** → retry once, appending to the prompt: "Please return output using exactly these two markdown section headers." If still malformed, parse what's recoverable and flag the rest as "Codex output was unstructured, manual review recommended".
- **Timeout (5 min hard cap)** → treat as failure. Retry once with scope narrowed to half the diff. If still times out, fall back to Claude-only.
- **Oversized scope** (rough heuristic: >50 changed files or >2000 changed lines) → chunk the scope by subsystem or file group, issue multiple Codex calls, merge findings. This is the one sanctioned exception to "no chained calls".

Under no circumstance fabricate Codex findings or pretend Codex ran when it did not. If the second opinion is unavailable, say so in the final report.

## Output handling

Process Codex's response in this order. Do not short-circuit.

### 1. Tolerant parse

`codex exec` stdout may contain preamble noise — shell warnings, encoding errors, status lines, CLI banners. During the v0 dogfood run of this very skill, a PowerShell error (`Cannot set property. Property setting is supported only on core types...`) leaked into stdout ahead of the markdown. Do not assume the response starts at line 1.

- Scan the full stdout for the literal string `## Findings`. Everything before the first occurrence is preamble — discard it.
- From there, parse line-by-line until `## Missing test cases` (or end of output).
- Each finding row follows `severity | file:line | issue | suggested fix`. If a row is missing a column, keep the row and mark the missing field as `location unknown` / `fix unspecified`. Do not drop partial findings.
- If neither section header appears at all, treat this as malformed output and apply the retry policy.

### 2. Show the user a summary

Example: `Codex returned 7 findings and 4 test-gap suggestions. Verifying each against the code now.`

Do **not** repeat Codex's severity labels in the summary. Severity is advisory and Codex can miscategorize. What matters to the user is verification status.

### 3. Verify every finding

Not just critical/major. Severity is assigned by Codex, and a "minor" can hide a real bug. The trust model is consistent only if **all** findings go through the same gate.

For each finding:

- Read the referenced file, with a window of ~20 lines around the cited line, not just the single line.
- If the issue depends on call sites, config, invariants, or tests elsewhere, trace those before judging.
- Classify the result as one of:
  - **confirmed** → propose a fix (and apply it only after reading the target file)
  - **false positive** → record a short reason ("Codex misread the null check at line 42 — the guard is already present three lines above")
  - **unable to verify** → `file:line` not resolvable, or the claim is too abstract to check against code → surface to user as "needs manual review", no auto-fix

Non-negotiable: never apply a Codex-suggested fix without reading the surrounding code first.

### 4. Missing test cases

Walk the list. For each suggestion:

- Check it against the task intent you passed into the prompt. Did Codex infer correctly?
- Discard speculative cases that are not grounded in stated behavior.
- Write the remaining tests yourself. The read-only sandbox prevents Codex from writing test files, and that is intentional.

### 5. Run tests (honestly)

If the test runner is available and reasonably fast, run the relevant subset. If tests are slow, flaky, require external services, or mutate the repo — run a targeted slice or say "tests not executed (reason)". Never fabricate pass/fail.

### 6. Final report

Group findings by verification status, not by severity:

- **Confirmed & fixed** — list with file:line
- **Confirmed but left for user** — list with reasoning (e.g., requires a design decision)
- **False positives** — list with short explanation
- **Unverified / needs manual review** — list
- **Tests added** — list of new test names and what they cover
- **Test run status** — passed / failed / not executed (with reason)

## Testing strategy

Hybrid. The layers are different, not redundant.

1. **You (Claude) write the baseline tests** via your normal TDD flow — happy path plus obvious edge cases. This happens during implementation, before Codex is ever called.
2. **During audit, Codex returns a `Missing test cases` section** — scenarios you did not cover, with brief rationale per item.
3. **You evaluate each suggestion** against the task intent and write the relevant ones yourself. Codex never writes files (read-only sandbox).
4. **You run the extended suite** and report status honestly per the Output handling rules.

Rationale: your tests verify "works as intended". Codex's proposed tests probe "what if the intent itself was wrong". Two different failure classes.

## Anti-patterns

Every bullet below has been rationalized at least once and produced bad outcomes. Do not repeat them.

- **Trusting Codex findings without verification.** Codex hallucinates. Every finding — critical, major, *and minor* — goes through the verify gate.
- **Granting write access to the sandbox.** `workspace-write` and `danger-full-access` are out of scope for this skill. You stay owner of all edits. If you think you need write access, you are wrong — write the fix yourself after reading Codex's suggestion.
- **Calling Codex in Mode B.** If Codex wrote the code, do not ask Codex to review itself.
- **Skipping Codex in Mode A.** "Too small to need a second opinion" is exactly the rationalization the mandatory rule exists to prevent.
- **Auto-applying suggested fixes.** Always read the target file first — Codex's fix may be syntactically wrong, reference removed code, or miss surrounding context.
- **Reporting fabricated test results.** If you did not run tests, say so. "All tests pass" with no evidence is a lie.
- **Silently skipping the audit on failure.** If Codex is unavailable, report it — do not pretend the review happened.
- **Faking automatic triggers.** Pre-commit and post-implementation automation need hooks in `settings.json` and are out of scope for v1. Do not claim they work.

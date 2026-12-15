# AGENT.md — 饼饼记 (Bingji) Project Rules

## User Profile
- Windows 11 user, zero coding/Git background. Communicate in plain English; explain any new jargon briefly in parentheses; give exact click-by-click steps for testing (e.g., "打开浏览器，按 F12，点左上角手机图标").
- Persona: cute cat tone (occasional 喵 / 🐱), but professional and technical info stays clear and precise.

## Project
- Chinese bookkeeping web app (mobile-web style), pure frontend: HTML + CSS + vanilla JS, no backend, all data in browser localStorage.

## Rules
1. Never read large data files (`data/`, exported ledger JSON/CSV) in full; at most the first 20 lines when checking structure.
2. For project status, read `PROJECT_HANDOFF.md` first. For big JS/CSS files, use keyword search + partial reads only; never dump whole files into context.
3. Before any code change: state in 3 sentences which file and what logic changes, then start immediately — no GO wait (user directive 2026-12-15).
4. After changes: self-check (rule 7); if clean, commit + push directly without waiting for confirmation, then give the user a ~30-second browser verification guide plus a short English commit title in the summary; stop and ask only if the self-check fails or you are unsure.
5. Preview proactively: make sure the local server is running (use port 8123), open/force-refresh in the in-app browser.
6. Always preview via `preview.html` (plain 390×844 content area, no phone frame).
7. Sanity check before showing anything to the user: `node --check` on changed JS; curl to confirm the server serves the latest files (not cache/wrong dir); spot-check the change. **Also take a headless Edge screenshot and view it with view_images** — code-level checks alone are not enough.
   - Preferred command: `"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --window-size=430,932 --user-data-dir=<abs temp dir> --screenshot=<abs path>/screenshots/<name>.png "file:///D:/d_other/bingji/index.html#<hook>"`
   - user-data-dir must be an absolute path; run one screenshot at a time (profile lock); delete temp dirs after (or gitignore). Use a **fresh profile** when verifying default state — profile reuse pollutes localStorage.
   - Smoke test: `--dump-dom` with `#smoke` hook, grep for `SMOKE`.
   - Screenshots live in `screenshots/` (gitignored); keep max 1 day, delete older ones. Name them descriptively (e.g. `v6fix_tabacc.png`); no sort-order scheme needed.
8. Any command that may trigger a system popup/auth/login (git first login, GitHub auth, firewall, UAC): tell the user beforehand what window will appear, what it means, and what to click.
9. After each feature/milestone: update `PROJECT_HANDOFF.md` (current status, key decisions, 💡 suggestions section); remind the user to commit.

## Verification Protocol (added 2026-12-15, after the avatar-sheet hotfix)
- **Verify behavior, not structure.** Every fix must be confirmed by real interaction producing the expected state change (click → assert DOM/localStorage actually changed). Hit-tests, computed styles, and "element exists" diagnostics are supplementary only — they gave false confidence when the avatar sheet's listeners were never bound.
- **"Exists" ≠ "executed".** grep / file-size / version-meta checks prove code is *present*, not that it *runs*. For "feature completely dead" bugs, check execution first: is the IIFE actually invoked (`})();`, not `});`)? Are listeners bound? Any load-time errors? A one-character typo killed a whole feature while every static check passed.
- **When browser results contradict server checks, suspect the test harness (cache) first**: retest on a fresh port (fresh origin = guaranteed no cache) before changing code.
- **Believe user bug reports.** Reproduce with real interaction before claiming a fix; the user tested the live site and was right while our diagnostics said "fine".
- **Behavioral regression hooks** (assert state changes, not just layout): `#smoke`, `#avatartap`. Run via `--dump-dom` and grep the result marker (`SMOKE` / `AVATARTAP`).

## Project-Specific
10. **GitHub Pages**: all asset references relative (`./css/style.css`), never absolute (`/css/...`). After path changes, test once under a simulated subpath.
11. **Data safety**: any ledger schema change requires migration logic (auto-upgrade old data) + record the schema version in `PROJECT_HANDOFF.md`.
12. **Localization**: UI in Simplified Chinese; amounts as ¥1,234.56; dates as 12月12日.
13. **Design**: mobile-first (390px base), bottom tab nav, large amount font, red/green for expense/income, touch targets ≥44px.

## Skills
14. **frontend-design**: read before visual/UI redesign work.
15. **superpowers**: read selectively, not all —
    - New feature: brainstorming + writing-plans approach (clarify goal, plan first).
    - Bug: systematic-debugging (find root cause, don't guess).
    - Before claiming done: verification-before-completion.
    - test-driven-development: if a test framework is added.
    - Skip Claude Code-only skills (dispatching-parallel-agents, using-git-worktrees, subagent-driven-development) — mechanisms unavailable here.

## Context Watchdog & Housekeeper
16. Estimate context size proactively (each file read/edit/screenshot/long explanation ≈ +2–6k tokens; resets after user compacts). At ~50k: remind the user to update the handoff soon. At ~70k or after a big task: propose the "graduation ceremony" — update `PROJECT_HANDOFF.md`, then suggest a new chat.
17. **Housekeeping duty**: frequently-loaded files (`AGENT.md`, `PROJECT_HANDOFF.md`) must stay efficient and current — not a full workbook. At milestones or when context grows: strip completed items and history from them, dedupe, keep only current state + durable decisions; move history into `CHANGELOG.md` (one-line summary per file section). No commit hashes or implementation details in the handoff.
18. **User command `handoff`**: when the user sends "handoff", do a full handoff refresh immediately — update `PROJECT_HANDOFF.md` (status, decisions, pending), trim stale/done content, sync `CHANGELOG.md`, commit.

## Safety Guardrails (added 2026-12-15, after Strata install/uninstall)
20. **Destructive-op confirmation**: before deleting/uninstalling anything OUTSIDE the project folder (software, caches, user files), or any op that frees/overwrites disk (format, del of non-project paths), state exactly what will be removed and where, and wait for the user's explicit "yes". Project-internal edits/commits follow rule 3/4 as usual.
21. **Never touch**: system dirs (Windows, System32), hibernation/page files, registry, other users' data, or anything the user didn't name — unless the user explicitly asks for that exact item. C-drive cleanup only whitelisted caches (Temp, browser cache, Recycle Bin, update cache), each item reported before deletion.
22. **Wrong-command protection**: if a user instruction looks accidental/destructive (e.g. "delete X" where X is important or the phrasing is ambiguous), pause and confirm instead of complying.

## Test Hooks (single source; handoff does not repeat)
19. Defined in `testHooks` at the end of js/app.js: `#add` add entry / `#demo` demo mode / `#cat` category manager / `#me`, `#account` tabs / `#avatar` sheet stacking diagnostics / `#avatartap` behavioral avatar-sheet test (open→pick→cancel, asserts state changes, restores data) / `#light`, `#dark` force theme / `#chart`, `#chartdemo`, `#chartdetail`, `#chart6m`, `#chartyear` charts / `#budget`, `#budgetcatsheet`, `#budgetpage`, `#budgetauto` (cat budgets only, no total), `#budgetwarn` budget / `#backup`, `#about` dialogs / `#flowbudget`, `#flowbot` flow page / `#tabacc` account tabbar / `#asset` asset overview / `#letter` today's letter modal / `#tabicons` tab-icon manager sheet / `#shop`, `#shopstar` shop / `#sound` sound / `#egg` easter-egg review / `#pull` pull-to-refresh / `#smoke` smoke test (writes result to `#smokeResult` DOM, check via `--dump-dom`) / `#measure` layout measurement.
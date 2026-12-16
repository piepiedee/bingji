# PROJECT_HANDOFF.md — 饼饼记 (Bingji)

> AI reads this first at every conversation start (AGENT.md § Rules).
> History lives in `CHANGELOG.md` (reference only, not loaded by default).

## Project in One Line

**饼饼记 (Bingji)** — Chinese bookkeeping web app; theme: a calico kitten & friends; gamified; pure frontend; data in browser localStorage.

**Location**: `D:\d_other\bingji`. **Live**: https://piepiedee.github.io/bingji/ (GitHub Pages).

## Current Status

- **M6 LAUNCHED** (2026-12-13). Batches 1–16 + hotfix pushed; live version `20261216.2`.
- **Import 三件套 DONE** (2026-12-16): ① `transfer` record type (fromAccountId/toAccountId, excluded from all income/expense aggregations, balance = opening − out + in, edit read-only except amount/date/note/currency); ② currency selector (`CUR_LIST` 9 currencies, `#btnCurrency` → `#curRow` chips, non-CNY stored as `r.currency`, totals stay face-value); ③ incremental flow rendering (90-day initial window + 「加载更多」+90 days/click, window persists across renders). Verified: `tests/verify_import3.js` (CDP headless Edge) 23 checks, 0 errors.
- **Account entry DONE** (2026-12-16): 「我的」page item「💳 我的账户」enables `ACCOUNT_ON_KEY` and opens `page-account` (subpage + back button); import auto-enables accounts when backup contains them. Verified: `tests/verify_accentry.js` all checks passed. **Note**: user's browser imported before this fix shipped — accounts stay OFF until user taps「我的 → 我的账户」(no re-import needed).
- **Real ledger imported by user OK** (2026-12-16): converted backup JSON imported manually via「导入备份」; user reports no problems. Specific record counts live only in local files (never in git).
- **Privacy audit DONE** (2026-12-16): public-repo footprint sweep — git history rewritten so ALL commits use `piepiedee@users.noreply.github.com` (local git config updated too); dead files (`.clinerules`/`.clineignore`/`a.txt`/`user_feedback.md`) purged from entire history; real-ledger stats scrubbed from docs to generic wording; force-pushed. Real ledger CSV/JSON never entered git at any point. Caveat: GitHub may still serve old commits via direct SHA links until their GC runs.
- **Test Round 1 DONE** (2026-12-16): full sweep (538+304 steps, 2 passes: with/without accounts) — **0 real bugs**, 7/7 behavior probes passed. Report: `tests/reports/round1_summary.md`. Overlays 10/13 covered; shopSheet/accPickSheet/letter need hook-based entry next round (see summary §覆盖情况).
- **Test infra committed**: `tests/sweep.js` (zero-dep CDP sweeper: fresh profile, font-block, target filter, probes, invariants), `tests/diag.js`. Reports: only `*.md` in git; shots/JSON/logs + `csv_*.md` (real-ledger names) are gitignored.
- **⚠️ Release ritual**: every deploy must bump the `bingji-version` meta (date.N) or phones won't auto-update.
- **Preview**: port **8123** (`python -m http.server 8123`); curl first to confirm served content is really Bingji. Screenshot method + test hooks: AGENT.md § Rules / § Test Hooks.
- **Testing gotcha**: headless Edge reuses `--user-data-dir` state across runs — demo-mode hooks pollute later `#smoke` runs (false renderOk=false). Use a FRESH profile dir per run; `.tmp_profile*/`, `.tmp_p/` are gitignored.
- **Note**: `openBudgetSheet()` takes no catId argument (unified settings form); `#budgetcatsheet` hook still runs, argument ignored.
- **Next**: ① sweep.js: log SKIPPED steps + multi-entry hooks (#shop/#letter/#tabicons) to close the 3 overlay gaps; ② big-data perf pass with the real imported ledger (flow/chart/budget pages at full record count).

## Key Decisions

- Tech stack: HTML + CSS + vanilla JS, no backend; data only in localStorage.
- All file references relative (GitHub Pages subdirectory compatibility).
- Mobile-first, 390px base; `preview.html` is a plain 390×844 content area.
- Persona: 饼饼 = tsundere cat (mouth says no, paws say yes) + tabby companion; warm orange palette #F5A623 + cream white.
- Gamification all-in, phased (小鱼干/streak/titles; cat-home dressing/badges/shop done). Takeout cheat button is unlimited by design.
- All deletes get double confirmation; swipe-left delete gesture kept.
- Category set modeled on mainstream Chinese bookkeeping apps; never resurrect categories the user deleted.
- Art workflow: AI writes specs/prompts (`assets/ASSET_SPECS.md`), user generates with external AI tools; Logo version A final, ear misalignment awaits external redraw.
- Tab bar: icon-only (no text labels), fully transparent background (no blur, no top line), 32px icons with orange glow, active dot.
- Add-entry & category-edit forms are full-screen (keyboard pinned bottom, never cut by the Safari toolbar).
- Budget: total optional; with no total set, overview uses sum of filled category budgets.
- Real-ledger import (user decisions, 2026-12-16): import ALL years of the old ledger; transfers become a new record type `transfer`; foreign-currency records kept with a currency-unit selector; all accounts imported and linked to records; delivery = clean backup JSON the user imports manually via「导入备份」(parsed data stays local, never in git).
- Incremental rendering for large ledgers: render recent ~90 days first + 「加载更多」button (full DOM render in `renderFlow` will lag).
- Privacy hard rule: real ledger CSV/JSON and CSV analysis reports NEVER in git (repo is public); enforced via `.gitignore`. OpenCode Web password (`start-web.ps1`, lives outside repo) never pushed anywhere. Full-repo footprint audit done 2026-12-16 (history rewritten to noreply email; dead files purged; docs scrubbed).

## Data Schema (v2, current)

```json
{ "version": 2,
  "categories": [ { "id", "name", "icon", "parentId(null=top-level)", "type", "order" } ],
  "records": [ { "id", "type", "amount", "categoryId", "date", "note", "accountId(optional)" } ] }
```
- Two-level categories (top → sub); records store `categoryId`; v1→v2 migration auto-matches by name in `parseLedger()`.
- 「其他」category locked, undeletable; deleting a category moves its records to same-type 「其他」.
- Demo data stored separately (`bingji_demo_ledger` / `bingji_demo`), isolated from the real ledger.
- Budget: total `BUDGET_KEY` + per-category `BUDGET_CAT_KEY`.
- Theme: `bingji_theme` ('light'/'dark'; no record = auto dark 19:00–07:00).
- Profile: `bingji_nick` (nickname), `bingji_avatar` (emoji override), `bingji_tab_icons` (custom tabbar icons), `bingji_letter_date` (daily letter dedupe).
- **Implemented (import round)**: `type: 'transfer'` records carry `fromAccountId`/`toAccountId`; records may carry `currency` (default CNY). `parseLedger()` passes unknown fields through untouched — no migration needed.

## Phase-2 Candidates (not launch-blocking)

Easter-egg copy expansion, emoji → cat art swap, more gesture polish. Details in `AUDIT_REPORT_20261213.md` §3.

## 💡 Suggestions (AI proposes, user decides)

- Favicon is a placeholder 🐾 emoji; swap for real logo art later (logo_a.svg exists in `assets/`).
- Version bump is manual; could later auto-stamp from build time if that ever becomes annoying.
- Exchange-rate conversion for foreign-currency records is feasible client-side (open.er-api.com / frankfurter.app + localStorage cache); user decides when to add.
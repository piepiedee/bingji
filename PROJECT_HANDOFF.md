# PROJECT_HANDOFF.md — 饼饼记 (Bingji)

> AI reads this first at every conversation start (AGENT.md § Rules).
> History lives in `CHANGELOG.md` (reference only, not loaded by default).

## Project in One Line

**饼饼记 (Bingji)** — Chinese bookkeeping web app; theme: a calico kitten & friends; gamified; pure frontend; data in browser localStorage.

**Location**: `D:\d_other\bingji`. **Live**: https://piepiedee.github.io/bingji/ (GitHub Pages).

## Current Status

- **M6 LAUNCHED** (2026-12-13). Batches 1–16 + hotfix pushed; live version `20261215.4`.
- **Test Round 1 DONE** (2026-12-16): full sweep (538+304 steps, 2 passes: with/without accounts) — **0 real bugs**, 7/7 behavior probes passed. Report: `tests/reports/round1_summary.md`. Overlays 10/13 covered; shopSheet/accPickSheet/letter need hook-based entry next round (see summary §覆盖情况).
- **Test infra committed**: `tests/sweep.js` (zero-dep CDP sweeper: fresh profile, font-block, target filter, probes, invariants), `tests/diag.js`. Reports: only `*.md` in git; shots/JSON/logs + `csv_*.md` (real-ledger names) are gitignored.
- **Real-ledger import PREP DONE, app work NOT started**: `tools/csv2bingji.js` converts the 随手记 CSV (UTF-8 BOM) → clean backup JSON: 13,603 records (11,489 expense + 763 income + 1,351 transfer), 78 categories, 44 accounts, 0 skipped. Output `饼饼记备份_20261216.json` is gitignored; user imports manually via「导入备份」. **Pending app changes**: ① `transfer` record type (fromAccountId/toAccountId); ② record-level `currency`; ③ `renderFlow` incremental rendering (~90 days + 加载更多) — 15k records will lag if fully rendered.
- **⚠️ Release ritual**: every deploy must bump the `bingji-version` meta (date.N) or phones won't auto-update.
- **Preview**: port **8123** (`python -m http.server 8123`); curl first to confirm served content is really Bingji. Screenshot method + test hooks: AGENT.md § Rules / § Test Hooks.
- **Testing gotcha**: headless Edge reuses `--user-data-dir` state across runs — demo-mode hooks pollute later `#smoke` runs (false renderOk=false). Use a FRESH profile dir per run; `.tmp_profile*/`, `.tmp_p/` are gitignored.
- **Note**: `openBudgetSheet()` takes no catId argument (unified settings form); `#budgetcatsheet` hook still runs, argument ignored.
- **Next**: ① import three-piece (transfer type / currency / incremental render) + verify with the converted backup JSON; ② sweep.js: log SKIPPED steps + multi-entry hooks (#shop/#letter/#tabicons) to close the 3 overlay gaps; ③ big-data perf pass after import.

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
- Real-ledger import (user decisions, 2026-12-16): import ALL 10 years (2016–2026); transfers become a new record type `transfer`; foreign-currency records kept with a currency-unit selector; all 46 accounts imported and linked to records; delivery = clean backup JSON the user imports manually via「导入备份」(parsed data stays local, never in git).
- Incremental rendering plan for ~15k records: render recent ~90 days first + 「加载更多」button (full DOM render in `renderFlow` will lag).
- Privacy hard rule: real ledger CSV/JSON and CSV analysis reports NEVER in git (repo is public); enforced via `.gitignore`. OpenCode Web password (`start-web.ps1`, lives outside repo) never pushed anywhere.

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
- **Planned (import round)**: `type: 'transfer'` records carry `fromAccountId`/`toAccountId`; records may carry `currency` (default CNY). `parseLedger()` passes unknown fields through untouched — no migration needed.

## Phase-2 Candidates (not launch-blocking)

Easter-egg copy expansion, emoji → cat art swap, more gesture polish. Details in `AUDIT_REPORT_20261213.md` §3.

## 💡 Suggestions (AI proposes, user decides)

- Favicon is a placeholder 🐾 emoji; swap for real logo art later (logo_a.svg exists in `assets/`).
- Version bump is manual; could later auto-stamp from build time if that ever becomes annoying.
- Exchange-rate conversion for foreign-currency records is feasible client-side (open.er-api.com / frankfurter.app + localStorage cache); user decides when to add.
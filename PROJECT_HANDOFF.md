# PROJECT_HANDOFF.md — 饼饼记 (Bingji)

> AI reads this first at every conversation start (AGENT.md § Rules).
> History lives in `CHANGELOG.md` (reference only, not loaded by default).

## Project in One Line

**饼饼记 (Bingji)** — Chinese bookkeeping web app; theme: a calico kitten & friends; gamified; pure frontend; data in browser localStorage.

**Location**: `D:\d_other\bingji`. **Live**: https://piepiedee.github.io/bingji/ (GitHub Pages).

## Current Status

- **M6 LAUNCHED** (2026-12-13). Batches 1–14 deployed (live version `20261214.10`).
- **Batch 15 done locally, NOT deployed**: calendar inner-scroll fix, sort-direction toggle, iOS zoom fixes (≥16px inputs + touch-action), budget auto-total from filled category budgets, transparent tabbar + 32px glowing icons, unlimited takeout cheat. Local version `20261214.11`; phones auto-update once deployed.
- **⚠️ Release ritual**: every deploy must bump the `bingji-version` meta (date.N) or phones won't auto-update.
- **Preview**: port **8123** (`python -m http.server 8123`); curl first to confirm served content is really Bingji. Screenshot method + test hooks: AGENT.md § Rules / § Test Hooks.
- **Open questions for user** (awaiting answer):
  - Batch 12: 「remove shanchuzhetiao」was interpreted as removing the 「删除这笔账目」button from the add/edit sheet — confirm (delete still works via swipe on flow list).
  - Batch 14: all pencils ✏️ mirrored to face left; emoji rendering differs per device — confirm on the user's phone, flip back if wrong.
  - Batch 15: transparent tabbar may need a subtle fade if readability suffers on busy lists.
- **Testing gotcha**: headless Edge reuses `--user-data-dir` state across runs — demo-mode hooks pollute later `#smoke` runs (false renderOk=false). Use a FRESH profile dir per run; `.tmp_profile*/`, `.tmp_p/` are gitignored.
- **Note**: `openBudgetSheet()` takes no catId argument (unified settings form); `#budgetcatsheet` hook still runs, argument ignored.
- **Next**: user drives. Phase-2 candidates below are not launch-blocking.

## Key Decisions

- Tech stack: HTML + CSS + vanilla JS, no backend; data only in localStorage.
- All file references relative (GitHub Pages subdirectory compatibility).
- Mobile-first, 390px base; `preview.html` is a plain 390×844 content area.
- Persona: 饼饼 = tsundere cat (mouth says no, paws say yes) + tabby companion; warm orange palette #F5A623 + cream white.
- Gamification all-in, phased (小鱼干/streak/titles; cat-home dressing/badges/shop done). Takeout cheat button is unlimited by design.
- All deletes get double confirmation; swipe-left delete gesture kept.
- Category set modeled on mainstream Chinese bookkeeping apps; never resurrect categories the user deleted.
- Art workflow: AI writes specs/prompts (`assets/ASSET_SPECS.md`), user generates with external AI tools; Logo version A final, ear misalignment awaits external redraw.
- Tab bar: icon-only (no text labels), fully transparent background (no blur), 32px icons with orange glow, active dot.
- Add-entry & category-edit forms are full-screen (keyboard pinned bottom, never cut by the Safari toolbar).
- Budget: total optional; with no total set, overview uses sum of filled category budgets.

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

## Phase-2 Candidates (not launch-blocking)

Easter-egg copy expansion, emoji → cat art swap, more gesture polish. Details in `AUDIT_REPORT_20261213.md` §3.

## 💡 Suggestions (AI proposes, user decides)

- Favicon is a placeholder 🐾 emoji; swap for real logo art later (logo_a.svg exists in `assets/`).
- Version bump is manual; could later auto-stamp from build time if that ever becomes annoying.
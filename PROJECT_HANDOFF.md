# PROJECT_HANDOFF.md — 饼饼记 (Bingji)

> AI reads this first at every conversation start (AGENT.md § Rules).
> History lives in `CHANGELOG.md` (reference only, not loaded by default).

## Project in One Line

**饼饼记 (Bingji)** — Chinese bookkeeping web app; theme: a calico kitten & friends; gamified; pure frontend; data in browser localStorage.

**Location**: `D:\d_other\bingji`. **Live**: https://piepiedee.github.io/bingji/ (GitHub Pages).

## Current Status

- **M6 LAUNCHED** (2026-12-13). Batches 1–15 deployed (live version `20261214.11`).
- **Batch 12/14/15 open questions all CONFIRMED by user** (commit b06c4de): sheet delete button removal ✓, left-facing pencils ✓, 100% transparent tabbar (no fade needed) ✓.
- **⚠️ Release ritual**: every deploy must bump the `bingji-version` meta (date.N) or phones won't auto-update.
- **Preview**: port **8123** (`python -m http.server 8123`); curl first to confirm served content is really Bingji. Screenshot method + test hooks: AGENT.md § Rules / § Test Hooks.
- **Testing gotcha**: headless Edge reuses `--user-data-dir` state across runs — demo-mode hooks pollute later `#smoke` runs (false renderOk=false). Use a FRESH profile dir per run; `.tmp_profile*/`, `.tmp_p/` are gitignored.
- **Note**: `openBudgetSheet()` takes no catId argument (unified settings form); `#budgetcatsheet` hook still runs, argument ignored.
- **Next**: Batch 16 — 4 user-reported issues on phone (NOT yet fixed, investigation notes below):
  1. **Avatar sheet (我的页点头像)**: options not clickable & cancel not working. Markup/JS exist (`avatarMask`/`avatarSheet`/`btnAvatarCancel`/`avatarGrid`, `initAvatarSheet` IIFE in js/app.js ~L614). Suspect z-index/stacking — `.sheet-mini` may sit under `.tabbar` (z-index 10) or mask; verify `.sheet`/`.sheet-mask` z-index vs tabbar and whether sheet actually opens on the phone.
  2. **Tabbar top line**: user wants it gone too. Remove `border-top: 1px solid var(--line)` from `.tabbar` (css/style.css ~L278).
  3. **Double-tap zoom still happens** despite `* { touch-action: manipulation }` + viewport meta. Try: add `maximum-scale=1, user-scalable=no` to viewport meta AND/OR `document.addEventListener('gesturestart', e => e.preventDefault())` in js/app.js.
  4. **Safari bottom address bar not hiding on scroll**: app scrolls inside `.pages` (overflow-y:auto) within fixed-height `.app`, so Safari never sees page scroll and keeps its toolbar. Fix approach: let the document itself scroll (height auto / `100dvh` on `.app`) so iOS Safari auto-hides its bottom bar — affects ALL pages, test carefully with safe-area + sticky elements.

## Key Decisions

- Tech stack: HTML + CSS + vanilla JS, no backend; data only in localStorage.
- All file references relative (GitHub Pages subdirectory compatibility).
- Mobile-first, 390px base; `preview.html` is a plain 390×844 content area.
- Persona: 饼饼 = tsundere cat (mouth says no, paws say yes) + tabby companion; warm orange palette #F5A623 + cream white.
- Gamification all-in, phased (小鱼干/streak/titles; cat-home dressing/badges/shop done). Takeout cheat button is unlimited by design.
- All deletes get double confirmation; swipe-left delete gesture kept.
- Category set modeled on mainstream Chinese bookkeeping apps; never resurrect categories the user deleted.
- Art workflow: AI writes specs/prompts (`assets/ASSET_SPECS.md`), user generates with external AI tools; Logo version A final, ear misalignment awaits external redraw.
- Tab bar: icon-only (no text labels), fully transparent background (no blur), 32px icons with orange glow, active dot; top border-line removal is a Batch-16 TODO.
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
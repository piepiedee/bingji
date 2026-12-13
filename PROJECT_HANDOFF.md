# PROJECT_HANDOFF.md — 饼饼记 (Bingji) Handoff

> AI reads this first at every conversation start (AGENT.md rule 2).
> History lives in `CHANGELOG.md` (reference only, not loaded by default).

## Project in One Line

**饼饼记 (Bingji)** — Chinese bookkeeping web app; theme: a calico kitten & friends; gamified; pure frontend; data in browser localStorage; to be published on GitHub Pages.

**Location**: `D:\d_other\bingji` (moved from Bionic default workspace 2026-12-12; full Git history preserved).

## Current Status

- **Phase**: all pre-M6 work done (5 research/audit rounds + pre-launch optimization + 5 feature batches, all screenshot-verified). **Waiting for user's explicit GO for M6 launch.** Latest commit `ccbf764` (batch 5).
- **AGENT.md rewritten in concise English** (12-13 late night, token savings); rule numbers 1–18 unchanged, "AGENT.md rule X" references below stay valid.
- **Screenshots/preview**: port 8000 is taken by the user's other project (German vocab app) — do NOT use; bingji uses **8123** (`python -m http.server 8123`); curl first to confirm the served content is really Bingji. Screenshot method: AGENT.md rule 7; test hooks: AGENT.md rule 18.
- **Screenshot lesson**: reusing a browser profile across shots pollutes localStorage; always use a fresh profile when verifying default state.

## Key Decisions

- Tech stack: HTML + CSS + vanilla JS, no backend; data only in localStorage; real ledger data never enters Git.
- All file references relative (GitHub Pages subdirectory compatibility).
- Mobile-first, 390px base; `preview.html` is a plain 390×844 content area, no phone frame (user feedback: frame looked odd).
- Persona: 饼饼 = tsundere cat (mouth says no, paws say yes) + tabby companion; warm orange palette #F5A623 + cream white.
- Gamification all-in, phased (phase 1: 小鱼干/streak/titles; phase-2 content: cat-home dressing/badges/shop done).
- All deletes get double confirmation (custom dialog); swipe-left delete gesture kept.
- Rich category set modeled on mainstream Chinese bookkeeping apps; old ledgers get a one-time catPack backfill; never resurrect categories the user deleted.
- Title shimmer: subtle CSS gradient glow, 4.5s cycle; disabled under prefers-reduced-motion.
- Art workflow: AI writes specs/prompts (`assets/ASSET_SPECS.md`), user generates with external AI art tools; Logo version A final, ear misalignment awaits external redraw.

## Milestones

- [x] M1 skeleton / M2 record entry / M2.5 custom categories / M3 flow list / M4 charts / M4.5 gamification ph.1 / M4.6 pre-launch polish / M5 optional accounts — all done 2026-12-12~13.
- [x] 4-feature round + batch 2 (5 new features) + batches 3/4/5 — all done & verified (history in CHANGELOG.md).
- [ ] **M6: GitHub Pages launch — waiting for user's explicit confirmation.**

## Settled (user answers, 2026-12-12)

1. Persona: C tsundere cat; 2. Companion: tabby, 2 cats total; 3. Palette: A warm orange; 4. Gamification: all, phased; 5. Logo: two drafts offered → A chosen; 6. Repo name `bingji`.

## Data Schema Version (AGENT.md rule 12)

**v2** (current):
```json
{ "version": 2,
  "categories": [ { "id", "name", "icon", "parentId(null=top-level)", "type", "order" } ],
  "records": [ { "id", "type", "amount", "categoryId", "date", "note", "accountId(optional)" } ] }
```
- Categories are two-level (top → sub); records store `categoryId`; v1→v2 migration auto-matches by name in `parseLedger()` (v1 structure in CHANGELOG/git history).
- 「其他」category locked, undeletable; deleting a category moves its records to same-type 「其他」.
- Demo data stored separately (`bingji_demo_ledger` / `bingji_demo`), fully isolated from the real ledger.
- Budget: total `BUDGET_KEY` + per-category `BUDGET_CAT_KEY` (legacy data migrates).
- Theme: `bingji_theme` ('light'/'dark'; no record = auto dark 19:00–07:00).

## In Progress

- **Only one item left: user's explicit M6 GO.** After GO: create GitHub repo `bingji` → push → enable GitHub Pages → deliver link.
- Phase-2 candidates (see `AUDIT_REPORT_20261213.md` §3): easter-egg copy expansion, emoji → cat art swap, more gesture polish (sound/vibration already done).

## 💡 Suggestions (AI proposes, user decides)

- Category icons are emoji for now; can swap to custom art later (specs in `assets/ASSET_SPECS.md`).
- User plans a new session linked to the project; reading this doc alone is enough for a seamless handoff.
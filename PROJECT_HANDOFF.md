# PROJECT_HANDOFF.md — 饼饼记 (Bingji)

> AI reads this first at every conversation start (AGENT.md § Rules).
> History lives in `CHANGELOG.md` (reference only, not loaded by default).

## Project in One Line

**饼饼记 (Bingji)** — Chinese bookkeeping web app; theme: a calico kitten & friends; gamified; pure frontend; data in browser localStorage.

**Location**: `D:\d_other\bingji`. **Live**: https://piepiedee.github.io/bingji/ (GitHub Pages).

## Current Status

- **M6 LAUNCHED** (2026-12-13). GitHub Pages live. Batches 1–14 all done; live version `20261214.10` (commit `858143e`).
- **Batch 7 (12-14)**: favicon (🐾 `assets/favicon.svg` + `.png` fallback) + frosted-glass tabbar (`--tabbar-bg` rgba tint + `backdrop-filter: blur(14px)`, light/dark variants) + mobile auto-update check: `<meta name="bingji-version" content="YYYYMMDD.N">` in index.html; `versionCheck()` in app.js fetches index.html with `cache:'no-store'` on open (+2s) and on pull-to-refresh, toasts + auto-reloads once on mismatch (sessionStorage guard prevents loops; ledger safe in localStorage).
- **Batch 8 (12-14)**: premium-feel polish after 10-round audit — motion tokens (`--ease-out`/`--ease-spring`/`--dur-fast`/`--dur-med`), card elevation (`--shadow-card` light/dark), unified orange glow (`--glow`), page transition (`pageIn` 0.22s), tab-dot bounce (`dotIn`), toast spring easing, global `:focus-visible` rings, hidden `.pages` scrollbars, global `prefers-reduced-motion` net. Plus one-time cheat button 「🍱 点外卖 +100🐟」in Me → 关于饼饼记 row (`CHEAT_KEY='bingji_cheat_waimai'`, disabled 「已领过喵」after use). Version `20261214.4`.
- **Batch 9 (12-14)**: removed the 账户 tab from the bottom bar and the 「账户功能」toggle row in Me page (account data + 记一笔 account-linking kept; `syncAccountTab` is now a harmless no-op). Tab bar is 4 tabs + centered ＋. Version `20261214.5`.
- **Batch 10 (12-14)**: ① daily letter 「饼饼的今日来信」— 30 tsundere-philosophical one-liners, picked by day-of-epoch mod 30, shown once per device per day (`bingji_letter_date`), nickname + pencil edit; ② tab bar ＋ flattened (normal flex tab width, 40px circle, no protrusion) + 「图标管理」sheet in Me page customizes all 5 bar icons (`bingji_tab_icons`); ③ swipe-delete zone now `visibility:hidden` unless dragging/open (fixes red delete button peeking during fast scroll). Version `20261214.6`.
- **Batch 11 (12-14)**: 图标管理 fully customizable via keyboard — input row at sheet bottom (`#tabIconCustomInput` + 使用 button, Enter works); `firstGrapheme()` uses `Intl.Segmenter` grapheme clustering so ZWJ/skin-tone emoji stay intact (fallback `Array.from`); delayed `scrollIntoView` on focus keeps the input visible above the mobile keyboard. Version `20261214.7`.
- **Batch 12 (12-14)**: Bug fixes + tweaks — ① budget page 去设置 button dead (undefined `hint` var ReferenceError in `openBudgetSheet`, line removed); ② keypad digit keys ate operators (`5＋3`→`53`) — prefix now computed from OLD segment length via `oldSeg`/`prefix` split; ③ 不挂钩 → 无账户 (3 UI strings); ④ category grid compacted (padding/gap/icon size); ⑤ removed 「删除这笔账目」button from add/edit sheet + dead handler + CSS (delete still via swipe on flow list). Version `20261214.8`.
- **Batch 13 (12-14)**: add sheet compacted overall — amount row, section labels, category grid, dots, date/note rows, subcategory chips and keypad gaps all trimmed ~20%; keypad key height kept at 40px for thumb comfort. Version `20261214.9`.
- **Batch 14 (12-14)**: ① budget sheet rebuilt as unified settings — total budget + every expense top-category budget input in one form (`renderBudgetSetList`); budget page category rows are display-only now (click handlers + cursor removed); 「⚙️ 去设置」link added to 大类预算 card header (ring button kept for total=0 state); ② icon manager drops the preset emoji grid — slot picker + keyboard-typed emoji only; fixed the bug where focusing the custom input ran `scrollIntoView` which scrolled the page behind the sheet (Me page stuck half-scrolled) — now only the sheet's own `scrollTop` moves; ③ all pencils ✏️ mirrored (`scaleX(-1)`) so every one faces left. Version `20261214.10`.
- **⚠️ Release ritual**: every time you deploy a change to GitHub Pages, bump the `bingji-version` meta (date.N) or phones won't auto-update.
- **Me page trimmed (12-14)**: 「音效震动」row removed (it was the app's only sound toggle — sound now defaults on, no UI to turn it off; revisit if user wants it back elsewhere) and 「每月预算」row removed (budget setup lives in the budget tab's 「去设置」).
- **Preview**: port **8123** (`python -m http.server 8123`); curl first to confirm served content is really Bingji. Screenshot method + test hooks: AGENT.md § Rules / § Test Hooks.
- **Open questions for user** (asked, awaiting answer):
  - Batch 12: 「remove shanchuzhetiao」was interpreted as removing the 「删除这笔账目」button from the add/edit sheet — confirm that was right (delete still works via swipe on flow list).
  - Batch 14: pencil direction — all ✏️ mirrored to face left; emoji rendering differs per device, so confirm on the user's phone and flip back if wrong.
- **Testing gotcha**: headless Edge reuses `--user-data-dir` state across runs — demo-mode hooks (#budgetpage etc.) pollute later #smoke runs (renderOk=false false alarm). Use a FRESH profile dir per screenshot/smoke run; `.tmp_profile*/`, `.tmp_p/` are gitignored.
- **Note**: `openBudgetSheet()` no longer takes a catId argument (unified settings form); the `#budgetcatsheet` test hook still runs but the argument is ignored.
- **Next**: user drives. Phase-2 candidates below are not launch-blocking.

## Key Decisions

- Tech stack: HTML + CSS + vanilla JS, no backend; data only in localStorage.
- All file references relative (GitHub Pages subdirectory compatibility).
- Mobile-first, 390px base; `preview.html` is a plain 390×844 content area.
- Persona: 饼饼 = tsundere cat (mouth says no, paws say yes) + tabby companion; warm orange palette #F5A623 + cream white.
- Gamification all-in, phased (小鱼干/streak/titles; cat-home dressing/badges/shop done).
- All deletes get double confirmation; swipe-left delete gesture kept.
- Category set modeled on mainstream Chinese bookkeeping apps; never resurrect categories the user deleted.
- Art workflow: AI writes specs/prompts (`assets/ASSET_SPECS.md`), user generates with external AI tools; Logo version A final, ear misalignment awaits external redraw.
- Tab bar: icon-only (no text labels), big 27px icons, active dot; account-on (5 tabs) widens center spacer to 120px so the + never overlaps a tab.
- Add-entry & category-edit forms are full-screen (keyboard pinned bottom, never cut by the Safari toolbar).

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
- Profile: `bingji_nick` (nickname), `bingji_avatar` (emoji override).

## Phase-2 Candidates (not launch-blocking)

Easter-egg copy expansion, emoji → cat art swap, more gesture polish. Details in `AUDIT_REPORT_20261213.md` §3.

## 💡 Suggestions (AI proposes, user decides)

- Favicon is a placeholder 🐾 emoji; swap for real logo art later (logo_a.svg exists in `assets/`).
- Version bump is manual; could later auto-stamp from build time if that ever becomes annoying.
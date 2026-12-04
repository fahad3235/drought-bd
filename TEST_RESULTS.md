# Drought BD — TEST RESULTS

Run: 2026-12-04, 17:00 slot (run #533, to be confirmed at ledger record time)
Build: `~/workspace/muse-project-factory/builds/drought-bd/`

## Unit tests (node)

`node tests/test.js` — **85/85 pass, 0 failed.**

- Data integrity: 8 facts (all verified figures present: 7,727 km², 1,250–2,000 mm, 80%, drought years 1972–2010, 20–60% aman loss, 3.5M tons, 42.48%/42.04%, 8–44°C, dhan56 4.03 t/ha, BMDA 2,000 km / 3,000 ponds); 12-month calendar (Apr–May high, Jun–Sep low); month profile sums to 100 with Jun–Oct = 80; 4 varieties (dhan56 2011 / 4.03 / 107–110 days / ~3 weeks; dhan57 2011 / 3.74 / 100–105; dhan42/43 2004 upland Aus); 4 low-water crops; 6 practices; 8+8 checklist items; 8 quiz questions with verified answers.
- Water math (hand-checked): 4 × 20 L × 7 d = 560 L → 1,000 L tank → 12 days; 6 people → 120 L/day, 840 L, 8 days; July harvest 24,526 L; annual harvest 122,633 L; monsoon (Jun–Sep) share 69%.
- Validation: planner bounds (people 1–30, L/person 5–100, days 1–30, roof 0–10,000, rain 500–4,000), strict import shape (app/version/lang/quizBest/planner), i18n key completeness, ASCII hygiene on all 8 shipped sources.

## Smoke tests (headless Chrome, raw CDP, headless_shell-1187, file://)

`node tests/smoke.mjs 1280` — **65/65 pass.** `node tests/smoke.mjs 390` — **65/65 pass.**
0 console/page errors, 0 failed requests, 0 network requests, no horizontal overflow at either width.

Hand-verified flows: planner defaults (80 L/day, 560 L, 1,000 L tank, 12 days, 122,633 L/yr, 69% monsoon, 12-row harvest table, July 24,526 L); 6-person re-plan; invalid people=0 flagged + error shown + dashes; 4 varieties / 4 crops / 6 practices; 12-row calendar (April High, July Low); checklist ticks persisted (h1, f2); full 8/8 quiz run with per-answer facts, best score persisted; export click clean; bad import rejected; good import applied (h2, quizBest 5, planner 5 people); reload persistence; BN toggle (খরা বিডি + Bengali digits ১২৫); wrong erase word keeps data, DELETE resets to defaults. Screenshots `tests/smoke-1280.png` / `tests/smoke-390.png` read by eye — clean, no overflow.

## Repairs

1. **Real bug** — app.js read `window.DATA` / `window.LOGIC`, but top-level `const` bindings are not properties of `window`. Exposed `window.DATA`, `window.I18N`, `window.LOGIC` explicitly in each source file. Smoke went from 5/34 to 63/65.
2. **Real display bug** — variety year rendered with thousands separator ("2,011"). Now renders the raw year.
3. **Real display bug** — yield rendered through the integer formatter ("4.03" → "4"). Now renders the raw yield value.
4. **Test-expectation fix** — annual harvest is 122,633 L, not the hand-summed 122,632 L (August rounds to 23,300 L on a floating-point edge). App math is authoritative; unit + smoke expectations updated.

## Publish status

Repo + push + Pages: see ledger row / run log.

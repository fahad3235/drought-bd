# Drought BD

Offline bilingual (EN/বাংলা) drought preparedness guide and household water planner for Bangladesh — focused on the drought-prone Barind Tract of the north-west.

## Problem

The Barind Tract (~7,727 km², Rajshahi / Chapainawabganj / Naogaon core) is Bangladesh's most drought-prone, water-scarce region: it gets 1,250–2,000 mm of rain a year against a national average of ~2,500 mm, and about 80% of it falls between June and October. Droughts returned in 1972, 1975, 1979, 1982, 1986, 1989, 1992, 1994, 2003, 2005, 2009 and 2010, and in a bad year transplanted aman losses run 20–60%. Households and small farmers need plain, verified guidance — how much water to store, what their roof can collect, which crops survive the dry weeks — without depending on a network connection.

## Features

- **Overview** — 8 verified facts (each with its source), plus a this-month drought-risk badge from the seasonal calendar
- **Water Planner** — household daily need, storage litres, nearest standard tank size (500–10,000 L), days covered, and a 12-month rainwater-harvest table from roof area + annual rainfall
- **Farm Guide** — 4 drought-tolerant BRRI rice varieties (dhan56 / dhan57, 2011; dhan42 / dhan43, 2004) with yield, maturity and rainless-survival figures; 4 low-water crops; 6 water-saving practices
- **Calendar** — month-by-month drought risk (Apr–May high, Jun–Sep low) with a practical tip per month; labelled a typical seasonal pattern, not a forecast
- **Checklists** — 8 household + 8 farm preparedness items, persisted, with progress
- **Quiz** — 8 questions drawn from the guide's facts, with a per-answer fact and a persisted best score
- **Data tools** — JSON export, strict-import validation, typed-DELETE erase-all
- **Bilingual** — full EN/বাংলা toggle persisted, Bengali digits; works offline (zero network requests), localStorage only, 390px mobile layout

## Stack

Vanilla HTML/CSS/JS, no dependencies, no build step. Node.js (for tests) and a headless Chromium (for smoke tests) only.

## Prerequisites

Any modern browser. For tests: Node.js 18+.

## Install & run

```sh
# open directly — no server needed
open index.html
# or serve locally
python3 -m http.server 8000
```

## Dev commands

```sh
node tests/test.js        # 85 node unit tests
node tests/smoke.mjs 1280 # 65 headless-Chrome checks @1280x800
node tests/smoke.mjs 390  # 65 headless-Chrome checks @390x844
python3 escape.py         # re-escape Bengali in shipped sources to ASCII
python3 prepare-push.py   # build ASCII-safe push payloads under push-chunks/
```

## Environment

None. No keys, no backend, no network calls.

## Testing

- `node tests/test.js` — 85/85 pass: data integrity (facts, calendar, varieties, quiz answers), water math (hand-checked: 4 people × 20 L × 7 days = 560 L → 1,000 L tank → 12 days; July harvest 24,526 L; annual 122,633 L; monsoon share 69%), validation, import-shape checks, i18n completeness, ASCII hygiene.
- `node tests/smoke.mjs 1280` / `390` — 65/65 each: full user flows (planner math, invalid input, farm/calendar content, checklist persistence, full 8/8 quiz run, export/import/erase, BN toggle with Bengali digits, reload persistence), 0 console/page errors, 0 failed requests, 0 network requests, no horizontal overflow. Screenshots in `tests/` were read by eye at both widths.
- Repairs during this run: 1 real bug (app JS read `window.DATA`/`window.LOGIC`, but `const` top-level bindings are not on `window` — now exposed explicitly), 2 real display bugs (year rendered with thousands separator "2,011"; yield rounded to "4" by the integer formatter — both now render raw values), 1 test-expectation fix (annual harvest 122,633 L, not the hand-summed 122,632 L — one month rounds up on a floating-point edge).

## Deployment

GitHub Pages (main branch, root). Static files only.

## Limitations

- Rainfall figures are the verified Barind range (1,250–2,000 mm/yr, ~80% Jun–Oct); the monthly harvest profile is a labelled typical-pattern model, and the 0.8 runoff factor is a standard estimate for metal/tile roofs — edit the annual rainfall for your area.
- The calendar is a typical seasonal pattern, not a forecast; actual conditions vary year to year.
- Yields are BRRI trial averages; your field may differ.
- Educational guide only — not a weather forecast, not field-specific farming advice, and not a substitute for the Upazila Agriculture Office. Emergency: 999.

## Sources (facts verified 2026-12-04)

- Banglapedia, "Drought" — definition, crop-loss ranges, area affected, 1990s rice shortfall, temperature extremes
- Springer, *Applied Water Science* — Barind MAR study (7,727 km², rainfall 1,250–2,000 mm, drought-year list, canal/pond re-excavation figures)
- Springer, *Spatial-temporal analysis of annual rainfall trends in the Barind Tract* — core districts, 80% Jun–Oct concentration
- IRRI / Financial Express (Oct 2011) / Daily Star — BRRI dhan56 & dhan57 release, yields, rainless survival
- InTechOpen — BMDA transformation of the Barind Tract

## Status

Complete MVP. Ships with no preset household/farm data (planner defaults are editable inputs, not stored records).

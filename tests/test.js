// Drought BD - node unit tests. Run from the project root: `node tests/test.js`
// Exits non-zero if anything fails.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const L = require(path.join(ROOT, 'js', 'logic.js'));
const DATA = new Function(fs.readFileSync(path.join(ROOT, 'js', 'data.js'), 'utf8') + '; return DATA;')();
const I18N = new Function(fs.readFileSync(path.join(ROOT, 'js', 'i18n.js'), 'utf8') + '; return I18N;')();

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

// ---------- data integrity: facts ----------
check('facts: 8, unique ids', DATA.facts.length === 8 && new Set(DATA.facts.map((x) => x.id)).size === 8);
check('facts: every fact EN+BN title/text + source', DATA.facts.every((x) => x.en.title && x.bn.title && x.en.text && x.bn.text && x.source));
check('facts: Barind 7,727 km2', DATA.facts.some((x) => x.id === 'barind' && x.en.text.includes('7,727')));
check('facts: rainfall 1,250-2,000 mm + 80%', DATA.facts.some((x) => x.id === 'rainfall' && x.en.text.includes('1,250') && x.en.text.includes('80%')));
check('facts: drought years include 1972/1979/2010', DATA.facts.some((x) => x.id === 'years' && x.en.text.includes('1972') && x.en.text.includes('1979') && x.en.text.includes('2010')));
check('facts: crop loss 20-60% + 3.5M tons', DATA.facts.some((x) => x.id === 'crop-loss' && x.en.text.includes('20%') && x.en.text.includes('3.5 million')));
check('facts: area 42.48% 1972 + 42.04% 1979', DATA.facts.some((x) => x.id === 'area' && x.en.text.includes('42.48%') && x.en.text.includes('42.04%')));
check('facts: heat 8-44C + 45C Lalpur + 5C', DATA.facts.some((x) => x.id === 'heat' && x.en.text.includes('44') && x.en.text.includes('45') && x.en.text.includes('5\u00B0C')));
check('facts: dhan56 4.03 t/ha + 3 weeks', DATA.facts.some((x) => x.id === 'varieties' && x.en.text.includes('4.03') && x.en.text.includes('three weeks')));
check('facts: BMDA 2,000 km + 3,000 ponds', DATA.facts.some((x) => x.id === 'bmda' && x.en.text.includes('2,000 km') && x.en.text.includes('3,000')));
check('facts: no prices/addresses/phone numbers claimed', !/\+880|taka per|price: |road \d|opens at/i.test(JSON.stringify(DATA.facts)));

// ---------- data integrity: calendar ----------
check('calendar: 12 months, 1-12 unique', DATA.calendar.length === 12 && eq(DATA.calendar.map((c) => c.month), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
check('calendar: every month EN+BN tip + valid risk', DATA.calendar.every((c) => c.en.tip && c.bn.tip && ['low', 'medium', 'high'].includes(c.risk)));
check('calendar: Apr+May high, Jun-Sep low', DATA.calendar.find((c) => c.month === 4).risk === 'high' &&
  DATA.calendar.find((c) => c.month === 5).risk === 'high' &&
  [6, 7, 8, 9].every((m) => DATA.calendar.find((c) => c.month === m).risk === 'low'));
check('calendar: Oct+Nov medium, Jan/Feb/Dec low', DATA.calendar.find((c) => c.month === 10).risk === 'medium' &&
  DATA.calendar.find((c) => c.month === 11).risk === 'medium' &&
  [1, 2, 12].every((m) => DATA.calendar.find((c) => c.month === m).risk === 'low'));

// ---------- data integrity: month profile ----------
check('monthProfile: 12 shares sum to 100', DATA.monthProfile.length === 12 && L.sum(DATA.monthProfile) === 100);
check('monthProfile: Jun-Oct share is 80', L.sum(DATA.monthProfile.slice(5, 10)) === 80);

// ---------- data integrity: varieties / crops / practices ----------
check('varieties: 4, unique ids', DATA.varieties.length === 4 && new Set(DATA.varieties.map((x) => x.id)).size === 4);
check('varieties: dhan56 2011 T.Aman 4.03 107-110 3 weeks', DATA.varieties.some((v) => v.id === 'dhan56' && v.year === 2011 && v.season === 'T. Aman' && v.yield === 4.03 && v.days === '107\u2013110' && v.rainless === 'about 3 weeks'));
check('varieties: dhan57 2011 3.74 100-105', DATA.varieties.some((v) => v.id === 'dhan57' && v.year === 2011 && v.yield === 3.74 && v.days === '100\u2013105'));
check('varieties: dhan42/dhan43 2004 upland Aus 3.5', DATA.varieties.every((v) => (v.id === 'dhan42' || v.id === 'dhan43') ? (v.year === 2004 && v.season === 'Aus (upland)' && v.yield === 3.5) : true));
check('varieties: every variety EN+BN name/note', DATA.varieties.every((v) => v.en.name && v.bn.name && v.en.note && v.bn.note));
check('lowWaterCrops: 4, unique ids, EN+BN', DATA.lowWaterCrops.length === 4 && new Set(DATA.lowWaterCrops.map((x) => x.id)).size === 4 &&
  DATA.lowWaterCrops.every((c) => c.en.name && c.bn.name && c.en.note && c.bn.note));
check('practices: 6, unique ids, EN+BN', DATA.practices.length === 6 && new Set(DATA.practices.map((x) => x.id)).size === 6 &&
  DATA.practices.every((p) => p.en.name && p.bn.name && p.en.note && p.bn.note));
check('practices: AWD + mulching + BMDA pond present', ['awd', 'mulch', 'pond'].every((id) => DATA.practices.some((p) => p.id === id)));

// ---------- data integrity: checklists / quiz ----------
check('householdChecklist: 8, unique ids, EN+BN strings', DATA.householdChecklist.length === 8 && new Set(DATA.householdChecklist.map((x) => x.id)).size === 8 &&
  DATA.householdChecklist.every((x) => typeof x.en === 'string' && x.en.length > 5 && typeof x.bn === 'string' && x.bn.length > 5));
check('farmChecklist: 8, unique ids, EN+BN strings', DATA.farmChecklist.length === 8 && new Set(DATA.farmChecklist.map((x) => x.id)).size === 8 &&
  DATA.farmChecklist.every((x) => typeof x.en === 'string' && x.en.length > 5 && typeof x.bn === 'string' && x.bn.length > 5));
check('quiz: 8 questions, unique, 4 options each, answer in range', DATA.quiz.length === 8 &&
  DATA.quiz.every((q) => q.q.en && q.q.bn && q.options.en.length === 4 && q.options.bn.length === 4 && q.answer >= 0 && q.answer <= 3 && q.fact.en && q.fact.bn));
check('quiz: answers match known facts', DATA.quiz[0].answer === 0 && DATA.quiz[1].answer === 2 && DATA.quiz[2].answer === 0 &&
  DATA.quiz[3].answer === 1 && DATA.quiz[4].answer === 2 && DATA.quiz[5].answer === 2 &&
  DATA.quiz[6].answer === 1 && DATA.quiz[7].answer === 1);
check('quiz: Barind answer text is Barind Tract', DATA.quiz[0].options.en[DATA.quiz[0].answer] === 'Barind Tract');
check('quiz: dhan56/57 answer text correct', DATA.quiz[3].options.en[DATA.quiz[3].answer] === 'BRRI dhan56 and dhan57');

// ---------- logic: water math ----------
check('dailyNeed: 4 people x 20 L = 80', L.dailyNeed(4, 20) === 80);
check('dailyNeed: 1 x 5 = 5', L.dailyNeed(1, 5) === 5);
check('storageLitres: 4 x 20 x 7 = 560', L.storageLitres(4, 20, 7) === 560);
check('storageLitres: 6 x 15 x 30 = 2700', L.storageLitres(6, 15, 30) === 2700);
check('nearestTank: 560 -> 1000', L.nearestTank(560) === 1000);
check('nearestTank: 500 -> 500 (exact)', L.nearestTank(500) === 500);
check('nearestTank: 501 -> 1000', L.nearestTank(501) === 1000);
check('nearestTank: 10000 -> 10000', L.nearestTank(10000) === 10000);
check('nearestTank: 10001 -> null (above standard)', L.nearestTank(10001) === null);
check('daysCovered: 1000 L / (4x20) = 12', L.daysCovered(1000, 4, 20) === 12);
check('daysCovered: 500 L / (4x20) = 6', L.daysCovered(500, 4, 20) === 6);
check('daysCovered: 0 need -> 0', L.daysCovered(1000, 0, 20) === 0);

// ---------- logic: rainwater harvest ----------
// 1000 sq ft = 92.903 m2; Jul = 20% of 1650 mm = 330 mm; 92.903*330*0.8 = 24526.4 -> 24526
check('monthlyHarvest: Jul hand-check 24526 L', L.monthlyHarvest(1000, 330, 0.8) === 24526, 'got ' + L.monthlyHarvest(1000, 330, 0.8));
check('monthlyHarvest: zero roof -> 0', L.monthlyHarvest(0, 330, 0.8) === 0);
check('monthlyHarvest: zero rain -> 0', L.monthlyHarvest(1000, 0, 0.8) === 0);
check('harvestTable: 12 months', L.harvestTable(1000, 1650, DATA.monthProfile, 0.8).length === 12);
check('harvestTable: annual total ~122,633 L', Math.abs(L.sum(L.harvestTable(1000, 1650, DATA.monthProfile, 0.8)) - 122633) <= 12,
  'got ' + L.sum(L.harvestTable(1000, 1650, DATA.monthProfile, 0.8)));
check('monsoonShare: Jun-Sep is 69% of annual', Math.abs(L.monsoonShare(L.harvestTable(1000, 1650, DATA.monthProfile, 0.8)) - 0.69) < 0.005,
  'got ' + L.monsoonShare(L.harvestTable(1000, 1650, DATA.monthProfile, 0.8)));
check('monsoonShare: empty table -> 0', L.monsoonShare(new Array(12).fill(0)) === 0);

// ---------- logic: calendar / months ----------
check('riskForMonth: Apr high, Jul low, Nov medium', L.riskForMonth(DATA.calendar, 4) === 'high' &&
  L.riskForMonth(DATA.calendar, 7) === 'low' && L.riskForMonth(DATA.calendar, 11) === 'medium');
check('riskForMonth: unknown month -> low', L.riskForMonth(DATA.calendar, 13) === 'low');
check('monthName EN: 1 January, 12 December', L.monthName(1, 'en') === 'January' && L.monthName(12, 'en') === 'December');
check('monthName BN: 4 = April', L.monthName(4, 'bn') === '\u098f\u09aa\u09cd\u09b0\u09bf\u09b2');
check('monthName invalid -> empty', L.monthName(0, 'en') === '' && L.monthName(13, 'en') === '');

// ---------- logic: formatting ----------
check('toBnDigits: 1650 -> BN digits', L.toBnDigits('1650') === '\u09e7\u09ec\u09eb\u09e6');
check('toBnDigits: 4.03 stays BN', L.toBnDigits('4.03') === '\u09ea.\u09e6\u09e9');
check('fmtNum EN: 122626 -> 122,626', L.fmtNum(122626, 'en') === '122,626');
check('fmtNum BN: 122626 -> BN grouped', L.fmtNum(122626, 'bn') === '\u09e7\u09e8\u09e8,\u09ec\u09e8\u09ec');

// ---------- logic: validation ----------
check('validatePlanner: defaults valid', L.validatePlanner({ people: 4, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 1650 }).length === 0);
check('validatePlanner: people 0 invalid', L.validatePlanner({ people: 0, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 1650 }).includes('people'));
check('validatePlanner: people 31 invalid', L.validatePlanner({ people: 31, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 1650 }).includes('people'));
check('validatePlanner: lpp 4 invalid, 101 invalid', L.validatePlanner({ people: 4, litresPerPerson: 4, days: 7, roofSqFt: 1000, annualMm: 1650 }).includes('litresPerPerson') &&
  L.validatePlanner({ people: 4, litresPerPerson: 101, days: 7, roofSqFt: 1000, annualMm: 1650 }).includes('litresPerPerson'));
check('validatePlanner: days 0 / 31 invalid', L.validatePlanner({ people: 4, litresPerPerson: 20, days: 0, roofSqFt: 1000, annualMm: 1650 }).includes('days') &&
  L.validatePlanner({ people: 4, litresPerPerson: 20, days: 31, roofSqFt: 1000, annualMm: 1650 }).includes('days'));
check('validatePlanner: roof -1 / 10001 invalid', L.validatePlanner({ people: 4, litresPerPerson: 20, days: 7, roofSqFt: -1, annualMm: 1650 }).includes('roofSqFt') &&
  L.validatePlanner({ people: 4, litresPerPerson: 20, days: 7, roofSqFt: 10001, annualMm: 1650 }).includes('roofSqFt'));
check('validatePlanner: rain 499 / 4001 invalid', L.validatePlanner({ people: 4, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 499 }).includes('annualMm') &&
  L.validatePlanner({ people: 4, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 4001 }).includes('annualMm'));
check('validatePlanner: NaN people invalid', L.validatePlanner({ people: NaN, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 1650 }).includes('people'));

const GOOD_IMPORT = { app: 'drought-bd', version: 1, state: { lang: 'bn', quizBest: 6, householdChecked: ['h1'], farmChecked: [], planner: { people: 4, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 1650 } } };
check('validateImport: good payload accepted', L.validateImport(GOOD_IMPORT) === true);
check('validateImport: wrong app rejected', L.validateImport({ app: 'rain-tracker-bd', version: 1, state: GOOD_IMPORT.state }) === false);
check('validateImport: wrong version rejected', L.validateImport({ app: 'drought-bd', version: 2, state: GOOD_IMPORT.state }) === false);
check('validateImport: bad lang rejected', L.validateImport({ app: 'drought-bd', version: 1, state: { ...GOOD_IMPORT.state, lang: 'fr' } }) === false);
check('validateImport: quizBest 9 rejected', L.validateImport({ app: 'drought-bd', version: 1, state: { ...GOOD_IMPORT.state, quizBest: 9 } }) === false);
check('validateImport: null rejected', L.validateImport(null) === false);
check('validateImport: bad planner rejected', L.validateImport({ app: 'drought-bd', version: 1, state: { ...GOOD_IMPORT.state, planner: { people: 0, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 1650 } } }) === false);

// ---------- i18n completeness ----------
const EN_KEYS = Object.keys(I18N.en);
check('i18n: BN has every EN key', EN_KEYS.every((k) => typeof I18N.bn[k] === 'string' && I18N.bn[k].length > 0));
check('i18n: no empty EN strings', EN_KEYS.every((k) => I18N.en[k].length > 0));
check('i18n: BN title is the BN name', I18N.bn.title === '\u0996\u09b0\u09be \u09ac\u09bf\u09a1\u09bf');

// ---------- ASCII hygiene (shipped sources must be pure ASCII) ----------
['index.html', 'css/style.css', 'js/logic.js', 'js/data.js', 'js/i18n.js', 'js/app.js', 'tests/test.js', 'tests/smoke.mjs'].forEach((rel) => {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  const hasNonAscii = [...buf].some((b) => b > 127);
  check('ascii: ' + rel + ' is pure ASCII', !hasNonAscii);
});

console.log(`\nunit: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

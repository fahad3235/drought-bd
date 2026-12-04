// Drought BD - pure logic (no DOM). Unit-tested in tests/test.js.
// All water figures are user inputs or labelled estimates.
'use strict';

const TANK_SIZES = [500, 1000, 1500, 2000, 3000, 5000, 10000];
const RUNOFF_COEFF = 0.8; // typical metal / tile roof, labelled as an estimate
const SQFT_TO_M2 = 0.092903;
const MONTH_NAMES_EN = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_NAMES_BN = ['\u099c\u09be\u09a8\u09c1\u09af\u09bc\u09be\u09b0\u09bf', '\u09ab\u09c7\u09ac\u09cd\u09b0\u09c1\u09af\u09bc\u09be\u09b0\u09bf', '\u09ae\u09be\u09b0\u09cd\u099a', '\u098f\u09aa\u09cd\u09b0\u09bf\u09b2', '\u09ae\u09c7', '\u099c\u09c1\u09a8',
  '\u099c\u09c1\u09b2\u09be\u0987', '\u0986\u0997\u09b8\u09cd\u099f', '\u09b8\u09c7\u09aa\u09cd\u099f\u09c7\u09ae\u09cd\u09ac\u09b0', '\u0985\u0995\u09cd\u099f\u09cb\u09ac\u09b0', '\u09a8\u09ad\u09c7\u09ae\u09cd\u09ac\u09b0', '\u09a1\u09bf\u09b8\u09c7\u09ae\u09cd\u09ac\u09b0'];

function isIntInRange(v, min, max) {
  return Number.isInteger(v) && v >= min && v <= max;
}
function isNumInRange(v, min, max) {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

// Daily drinking + cooking + basic hygiene water need (litres).
function dailyNeed(people, litresPerPerson) {
  return people * litresPerPerson;
}

// Total litres to store for `days` days.
function storageLitres(people, litresPerPerson, days) {
  return people * litresPerPerson * days;
}

// Smallest standard tank size that holds `litres`; null when above the
// largest standard size (caller shows the raw litre figure instead).
function nearestTank(litres) {
  for (const s of TANK_SIZES) if (s >= litres) return s;
  return null;
}

// Whole days a tank of `tankLitres` covers for the household.
function daysCovered(tankLitres, people, litresPerPerson) {
  const need = people * litresPerPerson;
  if (need <= 0) return 0;
  return Math.floor(tankLitres / need);
}

// Monthly rainwater harvest (litres) for one month.
// roofSqFt: roof area; monthlyMm: rain that month; coeff: runoff (0-1).
function monthlyHarvest(roofSqFt, monthlyMm, coeff) {
  const areaM2 = roofSqFt * SQFT_TO_M2;
  return Math.round(areaM2 * monthlyMm * coeff);
}

// Full 12-month harvest table from annual rainfall and a monthly profile
// (array of 12 percentage shares summing to 100).
function harvestTable(roofSqFt, annualMm, profile, coeff) {
  return profile.map((pct) => monthlyHarvest(roofSqFt, annualMm * pct / 100, coeff));
}

function sum(arr) { return arr.reduce((a, b) => a + b, 0); }

// Share of the annual harvest that falls in the monsoon (Jun-Sep, idx 5-8).
function monsoonShare(table) {
  const total = sum(table);
  if (total <= 0) return 0;
  return sum(table.slice(5, 9)) / total;
}

// Drought risk level for a month number (1-12) from the calendar data.
function riskForMonth(calendar, month) {
  const row = calendar.find((c) => c.month === month);
  return row ? row.risk : 'low';
}

function monthName(month, lang) {
  if (month < 1 || month > 12) return '';
  return lang === 'bn' ? MONTH_NAMES_BN[month - 1] : MONTH_NAMES_EN[month - 1];
}

// Bengali digits for display (EN string -> BN string).
const BN_DIGITS = { '0': '\u09e6', '1': '\u09e7', '2': '\u09e8', '3': '\u09e9', '4': '\u09ea', '5': '\u09eb', '6': '\u09ec', '7': '\u09ed', '8': '\u09ee', '9': '\u09ef' };
function toBnDigits(s) {
  return String(s).replace(/[0-9]/g, (d) => BN_DIGITS[d]);
}

// Format a number with thousands separators, in the active language.
function fmtNum(n, lang) {
  const s = Math.round(n).toLocaleString('en-US');
  return lang === 'bn' ? toBnDigits(s) : s;
}

// Validate the planner form values; returns an array of field names that
// are invalid (empty = all valid).
function validatePlanner(v) {
  const bad = [];
  if (!isIntInRange(v.people, 1, 30)) bad.push('people');
  if (!isNumInRange(v.litresPerPerson, 5, 100)) bad.push('litresPerPerson');
  if (!isIntInRange(v.days, 1, 30)) bad.push('days');
  if (!isNumInRange(v.roofSqFt, 0, 10000)) bad.push('roofSqFt');
  if (!isNumInRange(v.annualMm, 500, 4000)) bad.push('annualMm');
  return bad;
}

// Validate an imported payload: strict shape check.
function validateImport(payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (payload.app !== 'drought-bd' || payload.version !== 1) return false;
  const s = payload.state;
  if (!s || typeof s !== 'object') return false;
  if (s.lang !== 'en' && s.lang !== 'bn') return false;
  if (s.quizBest !== null && !isIntInRange(s.quizBest, 0, 8)) return false;
  if (!Array.isArray(s.householdChecked) || !Array.isArray(s.farmChecked)) return false;
  if (typeof s.planner !== 'object' || s.planner === null) return false;
  if (validatePlanner(s.planner).length > 0) return false;
  return true;
}

var LOGIC_API = {
  TANK_SIZES, RUNOFF_COEFF, SQFT_TO_M2, MONTH_NAMES_EN, MONTH_NAMES_BN,
  isIntInRange, isNumInRange, dailyNeed, storageLitres, nearestTank,
  daysCovered, monthlyHarvest, harvestTable, sum, monsoonShare,
  riskForMonth, monthName, toBnDigits, fmtNum, validatePlanner, validateImport
};
if (typeof module !== 'undefined') module.exports = LOGIC_API;
if (typeof window !== 'undefined') window.LOGIC = LOGIC_API;

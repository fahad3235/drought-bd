// Headless-Chrome smoke test for Drought BD.
// Drives the Playwright-cached headless_shell over CDP with Node's built-in
// WebSocket (no npm deps). Run from the project root:
//   node tests/smoke.mjs [1280|390]
// Exits 0 only if all pass.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = path.join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1187/chrome-linux/headless_shell');
const PORT = 9251;
const WIDTH = parseInt(process.argv[2] || '1280', 10);
const HEIGHT = WIDTH <= 480 ? 844 : 800;
const URL = 'file://' + path.join(ROOT, 'index.html');

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 15000, label = 'condition') {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await fn()) return true; } catch { /* retry */ }
    await sleep(150);
  }
  throw new Error('timeout waiting for ' + label);
}

let chrome = null, ws = null;
let promptAnswer = 'DELETE';
try {
  chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    `--remote-debugging-port=${PORT}`, '--no-first-run', 'about:blank',
  ], { stdio: 'ignore' });
  await sleep(1500);
  let targets = null;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      targets = await res.json();
      if (targets && targets.length) break;
    } catch { /* retry */ }
    await sleep(250);
  }
  if (!targets) throw new Error('DevTools endpoint never came up');

  const pageTarget = targets.find((t) => t.type === 'page');
  ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  const consoleErrors = [];
  const failedReqs = [];
  const netReqs = [];
  const send = (method, params = {}) => new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    }
    if (msg.method === 'Network.loadingFailed') {
      failedReqs.push(msg.params.errorText);
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const u = msg.params.request.url || '';
      if (u.startsWith('http://') || u.startsWith('https://')) netReqs.push(u);
    }
    if (msg.method === 'Page.javascriptDialogOpening') {
      send('Page.handleJavaScriptDialog', { accept: true, promptText: promptAnswer });
    }
  };
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error('page JS error: ' + JSON.stringify(r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  const setVal = async (elId, value) => {
    await evalJs(`document.getElementById("${elId}").value = ${JSON.stringify(value)}`);
    await evalJs(`document.getElementById("${elId}").dispatchEvent(new Event("input", { bubbles: true }))`);
    await sleep(400);
  };
  const getState = () => evalJs('JSON.parse(localStorage.getItem("drought-bd-state-v1"))');
  const clickTab = async (tab) => {
    await evalJs(`document.querySelector('.tab-btn[data-tab="${tab}"]').click()`);
    await sleep(300);
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: WIDTH <= 480 });
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'page load');
  await sleep(500);
  await evalJs('localStorage.clear()');
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'reload');
  await sleep(500);

  console.log(`smoke @ ${WIDTH}x${HEIGHT}: ${URL}`);
  check('page title', (await evalJs('document.title')).includes('Drought BD'));
  check('h1 Drought BD', (await evalJs('document.querySelector("h1").textContent')).includes('Drought BD'));
  check('7 tabs', (await evalJs('document.querySelectorAll(".tab-btn").length')) === 7);
  check('8 fact cards', (await evalJs('document.querySelectorAll(".fact").length')) === 8);
  check('fact strip mentions 7,727 km2', (await evalJs('document.getElementById("facts-list").textContent')).includes('7,727'));
  check('fact strip mentions 3.5 million tons', (await evalJs('document.getElementById("facts-list").textContent')).includes('3.5 million'));
  check('fact strip mentions dhan56 4.03', (await evalJs('document.getElementById("facts-list").textContent')).includes('4.03'));
  check('month risk badge renders', (await evalJs('document.getElementById("month-risk").textContent')).length > 5);
  check('footer emergency 999', (await evalJs('document.body.textContent')).includes('999'));
  check('no console errors on load', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('no failed requests on load', failedReqs.length === 0, failedReqs.join(' | '));

  // ---- Water planner (defaults: 4 people, 20 L, 7 days, 1000 sq ft, 1650 mm) ----
  await clickTab('planner');
  check('daily need 80 L/day', (await evalJs('document.getElementById("out-daily").textContent')).includes('80'), await evalJs('document.getElementById("out-daily").textContent'));
  check('storage 560 litres', (await evalJs('document.getElementById("out-storage").textContent')).includes('560'));
  check('tank 1,000 litres', (await evalJs('document.getElementById("out-tank").textContent')).includes('1,000'));
  check('tank covers 12 days', (await evalJs('document.getElementById("out-covered").textContent')).includes('12'));
  check('annual harvest 122,633 litres', (await evalJs('document.getElementById("out-annual").textContent')).includes('122,633'), await evalJs('document.getElementById("out-annual").textContent'));
  check('monsoon share 69%', (await evalJs('document.getElementById("out-monsoon").textContent')).includes('69%'));
  check('harvest table 12 rows', (await evalJs('document.querySelectorAll("#harvest-table tbody tr").length')) === 12);
  check('harvest table July 24,526 L', (await evalJs('document.getElementById("harvest-table").textContent')).includes('24,526'));
  await setVal('in-people', '6');
  await sleep(300);
  check('6 people: daily 120', (await evalJs('document.getElementById("out-daily").textContent')).includes('120'));
  check('6 people: storage 840', (await evalJs('document.getElementById("out-storage").textContent')).includes('840'));
  check('6 people: tank still 1,000', (await evalJs('document.getElementById("out-tank").textContent')).includes('1,000'));
  check('6 people: tank covers 8 days', (await evalJs('document.getElementById("out-covered").textContent')).includes('8'));
  await setVal('in-people', '4');
  await setVal('in-people', '0');
  await sleep(300);
  check('people 0 flagged invalid', (await evalJs('document.getElementById("in-people").classList.contains("invalid")')) === true);
  check('invalid shows error + dashes', (await evalJs('!document.getElementById("planner-error").hidden')) &&
    (await evalJs('document.getElementById("out-daily").textContent')) === '\u2014');
  await setVal('in-people', '4');
  await sleep(300);
  check('valid restores daily 80', (await evalJs('document.getElementById("out-daily").textContent')).includes('80'));

  // ---- Farm guide ----
  await clickTab('farm');
  check('4 variety cards', (await evalJs('document.querySelectorAll(".variety").length')) === 4);
  check('varieties mention dhan56 + 2011 + 4.03', (await evalJs('document.getElementById("variety-list").textContent')).includes('dhan56') &&
    (await evalJs('document.getElementById("variety-list").textContent')).includes('2011') &&
    (await evalJs('document.getElementById("variety-list").textContent')).includes('4.03'));
  check('4 low-water crops', (await evalJs('document.querySelectorAll(".crop").length')) === 4);
  check('crops mention Mustard + Lentil', (await evalJs('document.getElementById("crop-list").textContent')).includes('Mustard') &&
    (await evalJs('document.getElementById("crop-list").textContent')).includes('Lentil'));
  check('6 practices', (await evalJs('document.querySelectorAll(".practice").length')) === 6);
  check('practices mention AWD + Mulching', (await evalJs('document.getElementById("practice-list").textContent')).includes('Alternate wetting') &&
    (await evalJs('document.getElementById("practice-list").textContent')).includes('Mulching'));

  // ---- Calendar ----
  await clickTab('calendar');
  check('12 calendar rows', (await evalJs('document.querySelectorAll(".cal-row").length')) === 12);
  check('April high risk', (await evalJs('document.querySelectorAll(".cal-row")[3].textContent')).includes('High risk'));
  check('July low risk', (await evalJs('document.querySelectorAll(".cal-row")[6].textContent')).includes('Low risk'));
  check('calendar mentions monsoon 80%', (await evalJs('document.getElementById("calendar-list").textContent')).includes('80%'));

  // ---- Checklists ----
  await clickTab('checklist');
  check('8 household items', (await evalJs('document.querySelectorAll("#household-list .check-item").length')) === 8);
  check('8 farm items', (await evalJs('document.querySelectorAll("#farm-list .check-item").length')) === 8);
  check('household progress 0 / 8', (await evalJs('document.getElementById("household-progress").textContent')).includes('0 / 8'));
  await evalJs('document.querySelector(\'input[data-check="h1"]\').click()');
  await sleep(300);
  check('tick h1 persisted', (await getState()).householdChecked.includes('h1'));
  check('household progress 1 / 8', (await evalJs('document.getElementById("household-progress").textContent')).includes('1 / 8'));
  await evalJs('document.querySelector(\'input[data-check="f2"]\').click()');
  await sleep(300);
  check('tick f2 persisted', (await getState()).farmChecked.includes('f2'));

  // ---- Quiz (answer by matching known correct text) ----
  const ANSWERS = {
    'most drought-prone': 'Barind Tract',
    'June and October': 'About 80%',
    'annual rainfall range': '1,250\u20132,000 mm',
    'released in 2011': 'BRRI dhan56 and dhan57',
    'transplanted aman crop': '20\u201360%',
    'lose to drought in the 1990s': 'About 3.5 million tons',
    'highest drought risk': 'April\u2013May',
    'transformed Barind': 'BMDA',
  };
  await clickTab('quiz');
  await evalJs('document.getElementById("quiz-start").click()');
  await sleep(400);
  check('quiz Q1 shown', (await evalJs('document.querySelector("#quiz-box .qof").textContent')).includes('Question 1 of 8'));
  check('quiz has 4 options', (await evalJs('document.querySelectorAll("#quiz-box .option").length')) === 4);
  for (let qi = 0; qi < 8; qi++) {
    const qText = await evalJs('document.querySelector("#quiz-box h3").textContent');
    const key = Object.keys(ANSWERS).find((k) => qText.includes(k));
    if (!key) throw new Error('unknown quiz question: ' + qText);
    const want = ANSWERS[key];
    await evalJs(`Array.from(document.querySelectorAll("#quiz-box .option")).find((b) => b.textContent.trim() === ${JSON.stringify(want)}).click()`);
    await sleep(250);
    const fb = await evalJs('document.getElementById("quiz-feedback").textContent');
    if (!fb.includes('Correct!')) throw new Error('expected Correct! got: ' + fb);
    const factShown = await evalJs('!document.getElementById("quiz-fact").hidden && document.getElementById("quiz-fact").textContent.length > 10');
    if (!factShown) throw new Error('per-answer fact not shown for: ' + qText);
    await evalJs('document.getElementById("quiz-next").click()');
    await sleep(250);
  }
  const scoreText = await evalJs('document.querySelector("#quiz-box .score") ? document.querySelector("#quiz-box .score").textContent : ""');
  check('quiz finished, score 8 out of 8', scoreText.includes('8 / 8'), scoreText);
  check('quiz best 8 persisted', (await getState()).quizBest === 8);
  await evalJs('document.getElementById("quiz-again").click()');
  await sleep(400);
  check('quiz restart shows Q1 again', (await evalJs('document.querySelector("#quiz-box .qof").textContent')).includes('Question 1 of 8'));

  // ---- Export / import ----
  await clickTab('data');
  await evalJs('document.getElementById("export-btn").click()');
  await sleep(300);
  check('export click: no errors', consoleErrors.length === 0, consoleErrors.join(' | '));
  await evalJs(`(() => {
    const f = new File([JSON.stringify({ app: 'wrong' })], 'bad.json', { type: 'application/json' });
    const dt = new DataTransfer(); dt.items.add(f);
    const input = document.getElementById('import-file');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(500);
  check('bad import rejected, h1 kept', (await getState()).householdChecked.includes('h1'));
  await evalJs(`(() => {
    const payload = { app: 'drought-bd', version: 1, state: { lang: 'en', quizBest: 5, householdChecked: ['h2'], farmChecked: ['f1'], planner: { people: 5, litresPerPerson: 25, days: 10, roofSqFt: 1200, annualMm: 1800 } } };
    const f = new File([JSON.stringify(payload)], 'good.json', { type: 'application/json' });
    const dt = new DataTransfer(); dt.items.add(f);
    const input = document.getElementById('import-file');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(500);
  check('good import: h2 checked', (await getState()).householdChecked.includes('h2'));
  check('good import: quizBest 5', (await getState()).quizBest === 5);
  check('good import: planner people 5', (await getState()).planner.people === 5);

  // ---- Reload persistence ----
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'reload 2');
  await sleep(500);
  check('imported h2 survives reload', (await getState()).householdChecked.includes('h2'));
  check('imported quizBest survives reload', (await getState()).quizBest === 5);
  check('imported planner survives reload', (await getState()).planner.people === 5);

  // ---- Language toggle ----
  await evalJs('document.getElementById("lang-btn").click()');
  await sleep(400);
  check('BN h1 \u0996\u09b0\u09be \u09ac\u09bf\u09a1\u09bf', (await evalJs('document.querySelector("h1").textContent')).includes('\u0996\u09b0\u09be \u09ac\u09bf\u09a1\u09bf'));
  await clickTab('planner');
  check('BN planner uses Bengali digits', (await evalJs('document.getElementById("out-daily").textContent')).includes('\u09e7\u09e8\u09eb'), await evalJs('document.getElementById("out-daily").textContent'));
  check('language persisted bn', (await getState()).lang === 'bn');
  await evalJs('document.getElementById("lang-btn").click()');
  await sleep(400);
  check('back to EN title', (await evalJs('document.querySelector("h1").textContent')).includes('Drought BD'));

  // ---- Erase (window.prompt handled via CDP dialog handler) ----
  await clickTab('data');
  promptAnswer = 'nope';
  await evalJs('document.getElementById("erase-btn").click()');
  await sleep(600);
  check('wrong erase word keeps data', (await getState()).householdChecked.includes('h2'));
  promptAnswer = 'DELETE';
  await evalJs('document.getElementById("erase-btn").click()');
  await sleep(600);
  const erased = await evalJs('(() => { const s = JSON.parse(localStorage.getItem("drought-bd-state-v1")); return s && s.householdChecked.length === 0 && s.farmChecked.length === 0 && s.quizBest === null && s.planner.people === 4; })()');
  check('DELETE resets state to defaults', erased === true);

  // ---- Layout / errors ----
  const overflow = await evalJs('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  check('no horizontal overflow', overflow === 0, 'overflow=' + overflow);
  check('no console errors during whole run', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('no failed requests during whole run', failedReqs.length === 0, failedReqs.join(' | '));
  check('zero network requests (offline-first)', netReqs.length === 0, netReqs.join(' | '));

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ROOT, 'tests', `smoke-${WIDTH}.png`), Buffer.from(shot.result.data, 'base64'));
  console.log(`screenshot saved: tests/smoke-${WIDTH}.png`);
} catch (e) {
  console.log('  FAIL smoke harness error :: ' + (e && e.message ? e.message : e));
  fail++;
} finally {
  try { if (ws) ws.close(); } catch { /* ignore */ }
  try { if (chrome) chrome.kill(); } catch { /* ignore */ }
}

console.log(`\nsmoke @ ${WIDTH}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

// Drought BD - app wiring (DOM). Logic lives in js/logic.js, content in
// js/data.js, strings in js/i18n.js. Single localStorage key, offline-first.
(function () {
  'use strict';

  var KEY = 'drought-bd-state-v1';
  var DEFAULTS = {
    lang: 'en',
    planner: { people: 4, litresPerPerson: 20, days: 7, roofSqFt: 1000, annualMm: 1650 },
    householdChecked: [],
    farmChecked: [],
    quizBest: null
  };

  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULTS));
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return JSON.parse(JSON.stringify(DEFAULTS));
      var d = JSON.parse(JSON.stringify(DEFAULTS));
      if (s.lang === 'en' || s.lang === 'bn') d.lang = s.lang;
      if (s.planner && typeof s.planner === 'object') {
        ['people', 'litresPerPerson', 'days', 'roofSqFt', 'annualMm'].forEach(function (k) {
          if (typeof s.planner[k] === 'number') d.planner[k] = s.planner[k];
        });
      }
      if (Array.isArray(s.householdChecked)) d.householdChecked = s.householdChecked.filter(function (x) { return typeof x === 'string'; });
      if (Array.isArray(s.farmChecked)) d.farmChecked = s.farmChecked.filter(function (x) { return typeof x === 'string'; });
      if (s.quizBest === null || (Number.isInteger(s.quizBest) && s.quizBest >= 0 && s.quizBest <= 8)) d.quizBest = s.quizBest;
      return d;
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULTS)); }
  }

  var state = loadState();
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

  var L = window.LOGIC;
  var DATA = window.DATA;
  var I18N = window.I18N;

  function t(key) { return I18N[state.lang][key] || I18N.en[key] || key; }
  function fmt(n) { return L.fmtNum(n, state.lang); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---------- language ----------
  function applyLang() {
    document.documentElement.lang = state.lang === 'bn' ? 'bn' : 'en';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.getElementById('lang-btn').textContent = t('langBtn');
    renderAll();
  }

  // ---------- tabs ----------
  function showTab(name) {
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    document.querySelectorAll('.tab-panel').forEach(function (p) {
      p.hidden = p.id !== 'tab-' + name;
    });
  }

  // ---------- overview ----------
  function renderOverview() {
    var month = new Date().getMonth() + 1;
    var risk = L.riskForMonth(DATA.calendar, month);
    var badge = document.getElementById('month-risk');
    badge.textContent = t('thisMonth') + ': ' + L.monthName(month, state.lang) + ' \u2014 ' +
      (risk === 'high' ? t('riskHigh') : risk === 'medium' ? t('riskMedium') : t('riskLow'));
    badge.className = 'risk-badge risk-' + risk;

    var factsEl = document.getElementById('facts-list');
    factsEl.innerHTML = DATA.facts.map(function (f) {
      var c = f[state.lang] || f.en;
      return '<article class="fact"><h3>' + esc(c.title) + '</h3><p>' + esc(c.text) +
        '</p><p class="source">' + esc(t('sourceLabel')) + ' ' + esc(f.source) + '</p></article>';
    }).join('');
  }

  // ---------- planner ----------
  function plannerValues() {
    return {
      people: parseInt(document.getElementById('in-people').value, 10),
      litresPerPerson: parseFloat(document.getElementById('in-lpp').value),
      days: parseInt(document.getElementById('in-days').value, 10),
      roofSqFt: parseFloat(document.getElementById('in-roof').value),
      annualMm: parseFloat(document.getElementById('in-rain').value)
    };
  }

  function renderPlanner() {
    var v = plannerValues();
    var bad = L.validatePlanner(v);
    ['people', 'litresPerPerson', 'days', 'roofSqFt', 'annualMm'].forEach(function (k, i) {
      var id = ['in-people', 'in-lpp', 'in-days', 'in-roof', 'in-rain'][i];
      document.getElementById(id).classList.toggle('invalid', bad.indexOf(k) !== -1);
    });
    var errEl = document.getElementById('planner-error');
    errEl.hidden = bad.length === 0;
    if (bad.length > 0) {
      ['out-daily', 'out-storage', 'out-tank', 'out-covered', 'out-annual', 'out-monsoon'].forEach(function (id) {
        document.getElementById(id).textContent = '\u2014';
      });
      document.getElementById('harvest-table').innerHTML = '';
      return;
    }
    state.planner = v;
    save();
    var daily = L.dailyNeed(v.people, v.litresPerPerson);
    var storage = L.storageLitres(v.people, v.litresPerPerson, v.days);
    var tank = L.nearestTank(storage);
    document.getElementById('out-daily').textContent = fmt(daily) + ' ' + t('perDay');
    document.getElementById('out-storage').textContent = fmt(storage) + ' ' + t('litres');
    document.getElementById('out-tank').textContent = tank ? fmt(tank) + ' ' + t('litres') : t('tankAbove');
    document.getElementById('out-covered').textContent = tank ? fmt(L.daysCovered(tank, v.people, v.litresPerPerson)) + ' ' + t('dayUnit') : '\u2014';
    var table = L.harvestTable(v.roofSqFt, v.annualMm, DATA.monthProfile, L.RUNOFF_COEFF);
    var annual = L.sum(table);
    document.getElementById('out-annual').textContent = fmt(annual) + ' ' + t('litres');
    document.getElementById('out-monsoon').textContent = Math.round(L.monsoonShare(table) * 100) + '%';
    document.getElementById('harvest-table').innerHTML =
      '<table><thead><tr><th>' + esc(t('monthCol')) + '</th><th>' + esc(t('rainCol')) +
      '</th><th>' + esc(t('harvestCol')) + '</th></tr></thead><tbody>' +
      table.map(function (litres, i) {
        var mm = Math.round(v.annualMm * DATA.monthProfile[i] / 100);
        return '<tr><td>' + esc(L.monthName(i + 1, state.lang)) + '</td><td>' + fmt(mm) +
          '</td><td>' + fmt(litres) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  // ---------- farm ----------
  function renderFarm() {
    document.getElementById('variety-list').innerHTML = DATA.varieties.map(function (v) {
      var c = v[state.lang] || v.en;
      return '<article class="variety"><h3>' + esc(c.name) + '</h3><p>' + esc(c.note) + '</p>' +
        '<ul><li>' + esc(t('varietyYear')) + ': ' + v.year + '</li>' +
        '<li>' + esc(t('varietySeason')) + ': ' + esc(v.season) + '</li>' +
        '<li>' + esc(t('varietyYield')) + ': ' + v.yield + ' ' + esc(t('tonnesHa')) + '</li>' +
        '<li>' + esc(t('varietyDays')) + ': ' + esc(v.days) + '</li>' +
        '<li>' + esc(t('varietyRainless')) + ': ' + esc(v.rainless) + '</li></ul></article>';
    }).join('');
    document.getElementById('crop-list').innerHTML = DATA.lowWaterCrops.map(function (c) {
      var x = c[state.lang] || c.en;
      return '<article class="crop"><h3>' + esc(x.name) + '</h3><p>' + esc(x.note) + '</p></article>';
    }).join('');
    document.getElementById('practice-list').innerHTML = DATA.practices.map(function (p) {
      var x = p[state.lang] || p.en;
      return '<article class="practice"><h3>' + esc(x.name) + '</h3><p>' + esc(x.note) + '</p></article>';
    }).join('');
  }

  // ---------- calendar ----------
  function renderCalendar() {
    document.getElementById('calendar-list').innerHTML = DATA.calendar.map(function (row) {
      var c = row[state.lang] || row.en;
      var riskLabel = row.risk === 'high' ? t('riskHigh') : row.risk === 'medium' ? t('riskMedium') : t('riskLow');
      return '<div class="cal-row"><span class="cal-month">' + esc(L.monthName(row.month, state.lang)) +
        '</span><span class="risk-badge risk-' + row.risk + '">' + esc(riskLabel) +
        '</span><span class="cal-tip">' + esc(c.tip) + '</span></div>';
    }).join('');
  }

  // ---------- checklists ----------
  function renderChecklists() {
    function render(list, checked, listId, progId) {
      document.getElementById(listId).innerHTML = list.map(function (item) {
        var c = item[state.lang] || item.en;
        var done = checked.indexOf(item.id) !== -1;
        return '<label class="check-item' + (done ? ' done' : '') + '"><input type="checkbox" data-check="' +
          item.id + '"' + (done ? ' checked' : '') + '> <span>' + esc(typeof c === 'string' ? c : c) + '</span></label>';
      }).join('');
      document.getElementById(progId).textContent = fmt(checked.length) + ' / ' + fmt(list.length) + ' ' + t('checkProgress');
    }
    render(DATA.householdChecklist, state.householdChecked, 'household-list', 'household-progress');
    render(DATA.farmChecklist, state.farmChecked, 'farm-list', 'farm-progress');
  }

  // ---------- quiz ----------
  var quiz = { order: [], idx: 0, score: 0, active: false, opts: [] };

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function renderQuiz() {
    var box = document.getElementById('quiz-box');
    document.getElementById('quiz-best').textContent = t('quizBest') + ': ' +
      (state.quizBest === null ? '\u2014' : fmt(state.quizBest) + ' / 8');
    if (!quiz.active) {
      box.innerHTML = '<button id="quiz-start" class="btn primary">' + esc(t('quizStart')) + '</button>';
      document.getElementById('quiz-start').addEventListener('click', startQuiz);
      return;
    }
    if (quiz.idx >= quiz.order.length) {
      if (state.quizBest === null || quiz.score > state.quizBest) { state.quizBest = quiz.score; save(); }
      box.innerHTML = '<p class="score">' + esc(t('quizScore')) + ': ' + fmt(quiz.score) + ' / 8</p>' +
        '<p>' + esc(t('quizBest')) + ': ' + fmt(state.quizBest) + ' / 8</p>' +
        '<button id="quiz-again" class="btn primary">' + esc(t('quizAgain')) + '</button>';
      document.getElementById('quiz-again').addEventListener('click', startQuiz);
      renderQuizBest();
      return;
    }
    var q = DATA.quiz[quiz.order[quiz.idx]];
    var qc = q.q[state.lang] || q.q.en;
    var opts = quiz.opts[quiz.idx];
    box.innerHTML = '<p class="qof">Question ' + (quiz.idx + 1) + ' of 8</p><h3>' + esc(qc) + '</h3>' +
      opts.map(function (oi, k) {
        var oc = q.options[state.lang] || q.options.en;
        return '<button class="option" data-opt="' + k + '">' + esc(oc[oi]) + '</button>';
      }).join('') +
      '<p id="quiz-feedback" class="feedback" hidden></p>' +
      '<p id="quiz-fact" class="fact-note" hidden></p>' +
      '<button id="quiz-next" class="btn primary" hidden>' + esc(t('quizNext')) + '</button>';
    box.querySelectorAll('.option').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var picked = quiz.opts[quiz.idx][parseInt(btn.getAttribute('data-opt'), 10)];
        var fb = document.getElementById('quiz-feedback');
        var fact = document.getElementById('quiz-fact');
        var oc = q.options[state.lang] || q.options.en;
        box.querySelectorAll('.option').forEach(function (b) { b.disabled = true; });
        if (picked === q.answer) {
          quiz.score++;
          fb.textContent = t('correct');
        } else {
          fb.textContent = t('wrong') + ' ' + t('correctAnswer') + ' ' + oc[q.answer];
        }
        fb.hidden = false;
        fact.textContent = (q.fact[state.lang] || q.fact.en);
        fact.hidden = false;
        document.getElementById('quiz-next').hidden = false;
      });
    });
    document.getElementById('quiz-next').addEventListener('click', function () {
      quiz.idx++;
      renderQuiz();
    });
  }

  function renderQuizBest() {
    document.getElementById('quiz-best').textContent = t('quizBest') + ': ' +
      (state.quizBest === null ? '\u2014' : fmt(state.quizBest) + ' / 8');
  }

  function startQuiz() {
    quiz.order = shuffle(DATA.quiz.map(function (_, i) { return i; }));
    quiz.opts = quiz.order.map(function () { return shuffle([0, 1, 2, 3]); });
    quiz.idx = 0;
    quiz.score = 0;
    quiz.active = true;
    renderQuiz();
  }

  // ---------- data tools ----------
  function exportData() {
    var payload = { app: 'drought-bd', version: 1, state: state };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'drought-bd-backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    showDataMsg(t('exportOk'));
  }

  function showDataMsg(msg) {
    var el = document.getElementById('data-msg');
    el.textContent = msg;
    el.hidden = false;
  }

  function importData(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var payload = JSON.parse(reader.result);
        if (!L.validateImport(payload)) { showDataMsg(t('importBad')); return; }
        state = payload.state;
        save();
        syncPlannerInputs();
        applyLang();
        showDataMsg(t('importOk'));
      } catch (e) { showDataMsg(t('importBad')); }
    };
    reader.readAsText(file);
  }

  function eraseData() {
    var answer = window.prompt(t('erasePrompt'));
    if (answer !== 'DELETE') { showDataMsg(t('eraseWrong')); return; }
    state = JSON.parse(JSON.stringify(DEFAULTS));
    save();
    syncPlannerInputs();
    quiz.active = false;
    applyLang();
  }

  function syncPlannerInputs() {
    document.getElementById('in-people').value = state.planner.people;
    document.getElementById('in-lpp').value = state.planner.litresPerPerson;
    document.getElementById('in-days').value = state.planner.days;
    document.getElementById('in-roof').value = state.planner.roofSqFt;
    document.getElementById('in-rain').value = state.planner.annualMm;
  }

  function renderAll() {
    renderOverview();
    renderPlanner();
    renderFarm();
    renderCalendar();
    renderChecklists();
    renderQuiz();
  }

  // ---------- init ----------
  function init() {
    syncPlannerInputs();
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });
    ['in-people', 'in-lpp', 'in-days', 'in-roof', 'in-rain'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', renderPlanner);
    });
    document.getElementById('household-list').addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-check');
      if (!id) return;
      var i = state.householdChecked.indexOf(id);
      if (e.target.checked && i === -1) state.householdChecked.push(id);
      if (!e.target.checked && i !== -1) state.householdChecked.splice(i, 1);
      save();
      renderChecklists();
    });
    document.getElementById('farm-list').addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-check');
      if (!id) return;
      var i = state.farmChecked.indexOf(id);
      if (e.target.checked && i === -1) state.farmChecked.push(id);
      if (!e.target.checked && i !== -1) state.farmChecked.splice(i, 1);
      save();
      renderChecklists();
    });
    document.getElementById('lang-btn').addEventListener('click', function () {
      state.lang = state.lang === 'en' ? 'bn' : 'en';
      save();
      applyLang();
    });
    document.getElementById('export-btn').addEventListener('click', exportData);
    document.getElementById('import-file').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) importData(e.target.files[0]);
      e.target.value = '';
    });
    document.getElementById('erase-btn').addEventListener('click', eraseData);
    applyLang();
    showTab('overview');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();

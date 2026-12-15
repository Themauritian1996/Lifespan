// Tests des écrans du plan guidé et du bilan du dimanche (tâche P2 : app/js/app/plan-ui.js, app/css/plan.css, app/js/i18n/en-plan.js).
// Usage : node --test tests/plan-ui.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadLS, APP_JS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'plan.js', 'app/missions.js', 'app/plan-ui.js']);
const P = LS.Plan, U = LS.planUI;
const D = (s) => new Date(s + 'T12:00:00');
const WED = D('2026-06-10'); // mercredi
const SAT = D('2026-06-13'); // samedi
const SUN = D('2026-06-14'); // dimanche

const makeProf = (over = {}) => Object.assign({
  id: 'u1', name: 'Camille', sex: 'M', height: 177, birth: '1982-03-15', country: 'FR',
  values: Object.assign({}, LS.defaultValues(), {
    mvpa: 35, steps: 4000, strength: 0, sitting: 10, sleep: 6.0, insomnia: 2,
    fv: 2, wg: 1, ssb: 7, meat: 8, alcohol: 10, smoke: 'current', cpd: 12,
    meditation: 0, nature: 20, weight: 92, stress: 7
  }),
  game: {}
}, over);

test('LS.planUI se charge sans DOM et expose les fonctions pures', () => {
  assert.ok(U && typeof U === 'object');
  for (const fn of ['startsMonday', 'fmtStepVal', 'timelineOf', 'firstWeekMissions', 'nextStepOf', 'weekBreakdown', 'answersFromPlan', 'currentWeekKey']) {
    assert.equal(typeof U[fn], 'function', fn);
  }
  assert.equal(U.MOODS.length, 5);
});

test('startsMonday : faux en milieu de semaine, vrai du vendredi au dimanche à la création', () => {
  const pWed = P.build({}, makeProf(), WED);
  assert.equal(U.startsMonday(pWed, WED), false);
  const pSat = P.build({}, makeProf(), SAT);
  assert.equal(pSat.start, '2026-06-15');
  assert.equal(U.startsMonday(pSat, SAT), true);
  assert.equal(U.startsMonday(pSat, D('2026-06-15')), false);
});

test('timelineOf et firstWeekMissions : frise complète de → à et missions de la 1re semaine', () => {
  const prof = makeProf();
  const plan = P.build({ goal: 'longevity', cats: ['activity', 'tobacco', 'alcohol', 'sleep'], weeks: 8, minutes: 30, pace: 'normal' }, prof, WED);
  const tl = U.timelineOf(plan);
  assert.ok(tl.length >= 3);
  for (const row of tl) {
    assert.equal(row.weeks.length, 8);
    assert.ok(row.fromText.length > 0 && row.toText.length > 0);
    assert.ok(row.catLabel.length > 0);
    assert.ok(row.weeks.every((w) => w.pct >= 18 && w.pct <= 100 && w.text.length > 0));
  }
  const m1 = U.firstWeekMissions(plan, prof);
  assert.ok(m1.length >= 3);
  assert.ok(m1.some((m) => m.varId === 'alcohol'), 'inclut aussi les missions programmées certains jours de la semaine');
  assert.ok(m1.every((m) => m.mini && m.freqLabel));
});

test('nextStepOf et weekBreakdown : prochaine étape et tri réussi / bloqué', () => {
  const prof = makeProf();
  const plan = P.build({ cats: ['activity', 'sleep'], weeks: 4, minutes: 30 }, prof, WED);
  prof.game.plan = plan;
  const nxt = U.nextStepOf(plan, WED);
  assert.equal(nxt.kind, 'step');
  assert.equal(nxt.week, 2);
  assert.notEqual(nxt.fromText, nxt.toText);

  const satPlan = P.build({ cats: ['activity'], weeks: 4 }, prof, SAT);
  assert.equal(U.nextStepOf(satPlan, SAT).kind, 'monday');
  assert.equal(U.nextStepOf(plan, D('2026-07-02')).kind, 'final');

  // Coche uniquement l'activité toute la semaine, pas le sommeil
  prof.game.days = {};
  for (let i = 0; i < 7; i++) {
    const k = `2026-06-${String(8 + i).padStart(2, '0')}`;
    prof.game.days[k] = ['m:p:mvpa', 'm:p:steps'];
  }
  const brk = U.weekBreakdown(prof, plan, '2026-W24');
  assert.ok(brk.worked.some((x) => x.varId === 'mvpa'));
  assert.ok(brk.blocked.some((x) => x.varId === 'sleep'));
});

/* ---------- Mini-DOM minimaliste pour tester les emplacements, feuilles, clics et XSS ---------- */
function makeMiniDom() {
  class MiniEl {
    constructor(tag = 'div') {
      this.nodeName = tag.toUpperCase();
      this.nodeType = 1;
      this.id = '';
      this.className = '';
      this.dataset = {};
      this.attributes = {};
      this.style = {};
      this.children = [];
      this.parentNode = null;
      this._html = '';
      this._text = '';
      this._listeners = {};
      this.isConnected = true;
      this.classList = {
        add: (...cs) => { const s = new Set(this.className.split(/\s+/).filter(Boolean)); cs.forEach((c) => s.add(c)); this.className = [...s].join(' '); },
        remove: (...cs) => { const s = new Set(this.className.split(/\s+/).filter(Boolean)); cs.forEach((c) => s.delete(c)); this.className = [...s].join(' '); },
        toggle: (c, on) => { if (on) this.classList.add(c); else this.classList.remove(c); },
        contains: (c) => this.className.split(/\s+/).includes(c)
      };
    }
    set innerHTML(v) { this._html = String(v); this.children = parseButtonsAndBoxes(this._html, this); }
    get innerHTML() { return this._html; }
    set textContent(v) { this._text = String(v); this._html = String(v); }
    get textContent() { return this._text || this._html.replace(/<[^>]+>/g, ''); }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
    addEventListener(type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn); }
    dispatch(type, target, extra = {}) {
      const ev = Object.assign({ type, target: target || this, preventDefault() {} }, extra);
      (this._listeners[type] || []).forEach((fn) => fn(ev));
    }
    contains(el) {
      let cur = el;
      while (cur) { if (cur === this) return true; cur = cur.parentNode; }
      return false;
    }
    closest(sel) {
      let cur = this;
      while (cur) { if (matches(cur, sel)) return cur; cur = cur.parentNode; }
      return null;
    }
    focus() {}
    getBoundingClientRect() { return { left: 10, top: 10, width: 100, height: 48 }; }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        node.children.forEach((c) => {
          if (matches(c, sel)) out.push(c);
          walk(c);
        });
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  function toCamel(s) { return s.replace(/-([a-z])/g, (_, c) => c.toUpperCase()); }

  function parseButtonsAndBoxes(html, parent) {
    const out = [];
    const tagRe = /<(button|div|span|h2|h3|output|input|section)\b([^>]*)>/gi;
    let m;
    while ((m = tagRe.exec(html))) {
      const el = new MiniEl(m[1]);
      el.parentNode = parent;
      const attrs = m[2];
      for (const a of attrs.matchAll(/([a-zA-Z0-9_-]+)(?:="([^"]*)")?/g)) {
        const k = a[1], v = a[2] ?? '';
        el.attributes[k] = v;
        if (k === 'id') el.id = v;
        else if (k === 'class') el.className = v;
        else if (k === 'value') el.value = v;
        else if (k.startsWith('data-')) el.dataset[toCamel(k.slice(5))] = v;
      }
      out.push(el);
    }
    return out;
  }

  function matches(el, sel) {
    return sel.split(',').some((part) => {
      const s = part.trim();
      if (!s) return false;
      if (s === 'button') return el.nodeName === 'BUTTON';
      if (s.startsWith('#')) return el.id === s.slice(1);
      const m = /^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/.exec(s);
      if (m) {
        if (!(m[1] in el.attributes)) return false;
        return m[2] === undefined ? true : el.attributes[m[1]] === m[2];
      }
      const m2 = /^\[([a-zA-Z0-9_-]+)\]$/.exec(s);
      if (m2) return m2[1] in el.attributes;
      return false;
    });
  }

  return { MiniEl };
}

function bootUI() {
  const { MiniEl } = makeMiniDom();
  const body = new MiniEl('body');
  let activeSheet = null;
  const slotsMap = {};
  const events = {};
  let activeProf = null;
  let lastToast = null;

  const doc = {
    body,
    documentElement: { getAttribute: () => null },
    createElement: (t) => new MiniEl(t),
    querySelector: (s) => (s === '#sheet' ? activeSheet : body.querySelector(s)),
    querySelectorAll: (s) => {
      const m = /^\[data-slot="([^"]+)"\]$/.exec(s);
      if (m && slotsMap[m[1]]) return [slotsMap[m[1]]];
      return body.querySelectorAll(s);
    },
    addEventListener() {},
    removeEventListener() {}
  };

  const ctx = {
    console, Intl, document: doc,
    navigator: { language: 'fr' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    matchMedia: () => ({ matches: false }),
    setTimeout: () => 0, clearTimeout() {}
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);

  for (const f of ['sources.js', 'model.js', 'engine.js', 'plan.js']) {
    vm.runInContext(readFileSync(join(APP_JS, f), 'utf8'), ctx, { filename: f });
  }

  const APP = (ctx.LS.app = {
    slots: {},
    slot(name, fn) { (this.slots[name] = this.slots[name] || []).push(fn); },
    on(name, fn) { (events[name] = events[name] || []).push(fn); },
    emit(name, d) { (events[name] || []).forEach((fn) => fn(d)); },
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    icon: () => '<svg></svg>',
    word: (_k, fr) => fr,
    reducedMotion: () => true,
    active: () => activeProf,
    store: { save() {} },
    toast(msg) { lastToast = msg; },
    closeSheet() { activeSheet = null; },
    sheet(title, html) {
      const back = new MiniEl('div');
      back.id = 'sheet';
      const h = new MiniEl('h2'); h.id = 'sheet-title'; h.textContent = title;
      const box = new MiniEl('div'); box.dataset.planWiz = ''; box.innerHTML = html;
      // Pour openPlanDetail qui utilise data-plan-detail-box
      if (html.includes('data-plan-detail-box')) { delete box.dataset.planWiz; box.dataset.planDetailBox = ''; box.attributes['data-plan-detail-box'] = ''; }
      else box.attributes['data-plan-wiz'] = '';
      back.children = [h, box];
      h.parentNode = back; box.parentNode = back;
      activeSheet = back;
      body.children = [back];
      back.parentNode = body;
      return back;
    }
  });

  vm.runInContext(readFileSync(join(APP_JS, 'app/missions.js'), 'utf8'), ctx, { filename: 'app/missions.js' });
  vm.runInContext(readFileSync(join(APP_JS, 'app/plan-ui.js'), 'utf8'), ctx, { filename: 'app/plan-ui.js' });

  ['plan-card', 'plan-review', 'plan-actions'].forEach((s) => {
    const el = new MiniEl('div');
    el.dataset.slot = s;
    el.attributes['data-slot'] = s;
    slotsMap[s] = el;
  });

  return {
    ctx, APP, slotsMap,
    setProf(p) { activeProf = p; },
    getSheet: () => activeSheet,
    getToast: () => lastToast,
    renderSlots(p) {
      ['plan-card', 'plan-review', 'plan-actions'].forEach((s) => {
        (APP.slots[s] || []).forEach((fn) => fn(slotsMap[s], p));
      });
    }
  };
}

test('carte sans plan, questionnaire en 5 étapes, aperçu (avec et sans APP.planAi) et création du plan', async () => {
  const env = bootUI();
  const prof = makeProf();
  env.setProf(prof);
  env.APP.planNow = '2026-06-10T12:00:00'; // mercredi
  env.renderSlots(prof);

  // Sans plan : invitation « Créer mon plan », pas de bilan du dimanche
  assert.match(env.slotsMap['plan-card'].innerHTML, /Créer mon plan/);
  assert.equal(env.slotsMap['plan-review'].innerHTML, '');
  assert.match(env.slotsMap['plan-actions'].innerHTML, /Mon plan/);

  // Ouvre le questionnaire
  env.APP.planUI.openWizard(prof);
  const sheet = env.getSheet();
  assert.ok(sheet && sheet.classList.contains('plan-sheet'));
  const wizBox = sheet.querySelector('[data-plan-wiz]');
  assert.match(wizBox.innerHTML, /Étape 1 sur 5/);

  // Navigation à travers les 5 étapes (Suivant, Passer, Retour)
  wizBox.dispatch('click', wizBox.querySelector('[data-wiz-next]'));
  assert.match(wizBox.innerHTML, /Étape 2 sur 5/);
  wizBox.dispatch('click', wizBox.querySelector('[data-wiz-prev]'));
  assert.match(wizBox.innerHTML, /Étape 1 sur 5/);
  for (let i = 0; i < 4; i++) wizBox.dispatch('click', wizBox.querySelector('[data-wiz-skip]'));
  assert.match(wizBox.innerHTML, /Étape 5 sur 5/);
  assert.match(wizBox.innerHTML, /Voir mon plan/);

  // Passage à l'aperçu : APP.planAi absent → bouton IA masqué
  wizBox.dispatch('click', wizBox.querySelector('[data-wiz-next]'));
  assert.match(wizBox.innerHTML, /Progression semaine par semaine/);
  assert.match(wizBox.innerHTML, /Missions de la 1ʳᵉ semaine/);
  assert.match(wizBox.innerHTML, /Commencer le plan/);
  assert.doesNotMatch(wizBox.innerHTML, /Personnaliser avec l'IA/);

  // Retour par « Modifier », puis ajout de APP.planAi → bouton IA visible sur l'aperçu
  wizBox.dispatch('click', wizBox.querySelector('[data-wiz-modify]'));
  assert.match(wizBox.innerHTML, /Étape 1 sur 5/);
  env.APP.planAi = { customize: async (_p, _a, pl) => ({ ok: true, plan: Object.assign({}, pl, { from: 'ai' }) }) };
  for (let i = 0; i < 5; i++) wizBox.dispatch('click', wizBox.querySelector('[data-wiz-next]'));
  assert.match(wizBox.innerHTML, /Personnaliser avec l'IA/);
  wizBox.dispatch('click', wizBox.querySelector('[data-wiz-ai]'));
  await new Promise((r) => setTimeout(r, 0));
  assert.match(wizBox.innerHTML, /Personnalisé avec l'IA/);

  // Validation du plan
  wizBox.dispatch('click', wizBox.querySelector('[data-wiz-start]'));
  assert.ok(env.ctx.LS.Plan.planOf(prof), 'le plan est enregistré dans prof.game.plan');
  assert.equal(env.getSheet(), null, 'la feuille est fermée');
  assert.match(env.slotsMap['plan-card'].innerHTML, /Semaine 1 \/ 8/);
  assert.match(env.slotsMap['plan-actions'].innerHTML, /S1\/8/);

  // Cocher une mission du jour depuis plan-card
  const mBtn = env.slotsMap['plan-card'].querySelector('[data-plan-m="0"]');
  assert.ok(mBtn);
  mBtn.dispatch('click', mBtn);
  const checked = prof.game.days['2026-06-10'] || [];
  assert.equal(checked.length, 1);
  assert.match(checked[0], /^m:p:/);
});

test('bilan du dimanche : visible le dimanche, choix d\'humeur et focus, Valider et Garder le même rythme', () => {
  const env = bootUI();
  const prof = makeProf();
  prof.game.plan = env.ctx.LS.Plan.build({ cats: ['activity', 'sleep'], weeks: 8 }, prof, WED);
  // Simuler 95 % de réussite sur la semaine W24
  prof.game.days = {};
  for (let i = 0; i < 7; i++) {
    const d = D(`2026-06-${String(8 + i).padStart(2, '0')}`);
    const k = `2026-06-${String(8 + i).padStart(2, '0')}`;
    prof.game.days[k] = env.ctx.LS.Plan.today(prof.game.plan, prof, d).map((m) => 'm:' + m.id);
  }
  env.setProf(prof);
  env.APP.planNow = '2026-06-14T18:00:00'; // dimanche
  env.renderSlots(prof);

  const revEl = env.slotsMap['plan-review'];
  assert.match(revEl.innerHTML, /Bilan du dimanche/);
  assert.match(revEl.innerHTML, /100 %/);
  assert.match(revEl.innerHTML, /Accélérer légèrement/);

  // Choisir humeur fatiguée (1) → la proposition passe à « Garder le même rythme »
  const mood1 = revEl.querySelector('[data-rev-mood="1"]');
  mood1.dispatch('click', mood1);
  assert.match(revEl.innerHTML, /data-decision="keep"/);

  // Remettre humeur 5 (« Au top ») et focus « sleep », puis cliquer sur « Garder le même rythme » (choix forcé)
  const mood5 = revEl.querySelector('[data-rev-mood="5"]');
  mood5.dispatch('click', mood5);
  assert.match(revEl.innerHTML, /data-decision="up"/);
  const focSleep = revEl.querySelector('[data-rev-focus="sleep"]');
  focSleep.dispatch('click', focSleep);

  const keepBtn = revEl.querySelector('[data-rev-keep]');
  keepBtn.dispatch('click', keepBtn);

  assert.equal(prof.game.plan.reviews['2026-W24'].decision, 'keep');
  assert.equal(prof.game.plan.reviews['2026-W24'].focus, 'sleep');
  assert.equal(prof.game.plan.reviews['2026-W24'].mood, 5);
  assert.equal(revEl.innerHTML, '', 'le bilan disparaît une fois validé');
});

test('sécurité XSS : un mot d\'univers piégé est toujours échappé dans les emplacements du plan', () => {
  const env = bootUI();
  const TRAP = '<img src=x onerror=alert(1)>';
  env.APP.word = () => TRAP;
  const prof = makeProf({ name: TRAP });
  prof.game.plan = env.ctx.LS.Plan.build({ cats: ['activity'] }, prof, WED);
  env.setProf(prof);
  env.APP.planNow = '2026-06-14T18:00:00';
  env.renderSlots(prof);
  env.APP.planUI.openWizard(prof, null, true);

  const allHtml = [
    env.slotsMap['plan-card'].innerHTML,
    env.slotsMap['plan-review'].innerHTML,
    env.slotsMap['plan-actions'].innerHTML,
    env.getSheet().querySelector('[data-plan-wiz]').innerHTML
  ].join('\n');
  assert.ok(!/<img\b/i.test(allHtml), 'aucune balise <img> injectée');
  assert.ok(allHtml.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('accessibilité CSS : mouvement réduit et contours de focus dans plan.css', () => {
  const css = readFileSync(join(APP_JS, '..', 'css', 'plan.css'), 'utf8');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /:root\[data-motion='reduce'\]/);
  const badOutline = css.split('\n').filter((l) => /outline:\s*(none|0)\b/.test(l));
  assert.deepEqual(badOutline, []);
});

test('anglais (en-plan.js) : tous les textes et motifs des écrans P2 sont traduits', () => {
  const store = { 'lifespan.prefs': JSON.stringify({ lang: 'en' }) };
  const ctx = {
    console, navigator: { language: 'en' },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem() {}, removeItem() {} }
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['i18n-en.js', 'i18n/en-units.js', 'i18n/en-missions.js', 'i18n/en-plan.js', 'i18n.js']) {
    vm.runInContext(readFileSync(join(APP_JS, f), 'utf8'), ctx, { filename: f });
  }
  const t = ctx.LS.i18n.t;
  const samples = [
    'Créer mon plan', 'Aperçu de ton plan', 'Passer', 'Voir mon plan', 'Modifier', 'Personnaliser avec l\'IA',
    'Commencer le plan', 'Commence lundi', 'Dès cette semaine', 'Mon plan guidé', 'Mon plan',
    'Un plan guidé à ton rythme', 'Bilan du dimanche', 'Taux de réussite', 'Ce qui a marché', 'Ce qui a bloqué',
    'Humeur de la semaine', 'Aucun focus', 'Valider', 'Garder le même rythme',
    'Épuisé·e', 'Fatigué·e', 'Correct', 'En forme', 'Au top',
    'Étape 2 sur 5', '1. But', '2. Domaines', '3. Temps', '4. Rythme', '5. Durée',
    'Choisis de 1 à 4 domaines prioritaires.', '20 min / jour', '3 j/sem', 'S1', 'S2/8',
    'Semaine 2 / 8', 'Prochaine étape · Semaine 3', '4 / 7 cette semaine', '1 bilan fait', '3 bilans faits',
    '5 / 7 missions accomplies', 'Taux de réussite : 85 %', '150 min/sem', '7,5 h/nuit', '10 cig/j',
    'Cocher : Journée sans tabac', 'Décocher : Journée sans alcool',
    ...Object.values(U.GOAL_DESC), ...Object.values(U.CAT_DESC), ...Object.values(U.PACE_DESC),
    ...Object.values(U.WEEKS_DESC), ...Object.values(U.DECISION_LABEL), ...Object.values(U.DECISION_EXPLAIN)
  ];
  // « Correct » → « Okay », « Fatigue » → « Fatigue » (identique en anglais), donc on exclut uniquement les vrais cognats identiques
  const COGNATES = new Set(['Focus', 'Fatigue']);
  const missing = samples.filter((s) => !COGNATES.has(s) && t(s) === s);
  assert.deepEqual(missing, [], 'sans traduction : ' + missing.join(' | '));
  assert.equal(t('Étape 2 sur 5'), 'Step 2 of 5');
  assert.equal(t('Semaine 2 / 8'), 'Week 2 / 8');
  assert.equal(t('7,5 h/nuit'), '7.5 h/night');
  assert.equal(t('Cocher : Journée sans tabac'), 'Check: Smoke-free day');
});

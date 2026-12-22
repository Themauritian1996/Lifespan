// Objectifs façonnés avec l'IA : règles de sécurité, phases, programme local. node --test tests/ai-goals.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readApp } from './helpers/load.mjs';

const ctx = { console, setTimeout, clearTimeout, AbortController, navigator: { language: 'fr', onLine: true } };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['sources.js', 'model.js', 'engine.js', 'ai.js']) vm.runInContext(readApp(f), ctx, { filename: f });
const LS = ctx.LS;
const AI = LS.AI;
const J = (x) => JSON.parse(JSON.stringify(x));
const prof = (values) => ({ name: 'Alice Dupont', email: 'a@example.com', birth: '1985-03-10', sex: 'F', values: Object.assign({ steps: 5000, mvpa: 60, sleep: 6.4 }, values), excluded: [] });
const req = { domains: ['move', 'sleep'], weeks: 8, minutes: 30, days: [0, 1, 2, 3, 4], note: 'genou' };
const g = (o) => Object.assign({ var: 'steps', title: 'Marcher', amount: 5500, unit: 'pas', days: [0, 2, 4], minutes: 10, firstStep: 'Chaussures', why: 'Cœur' }, o);
const reply = (p1, p2, extra) => JSON.stringify(Object.assign({ title: 'Élan', phases: [{ weeks: 4, focus: 'A', goals: p1 }, { weeks: 4, focus: 'B', goals: p2 || p1 }] }, extra));
const parse = (text, r = req, p = prof()) => AI.parseGoals(text, r, p);
const sleep = (o) => g(Object.assign({ var: 'sleep', title: 'Dormir', amount: 7, unit: 'h', minutes: 0 }, o));

test('réponses malformées : refusées', () => {
  for (const t of ['', 'bonjour', '[]', '{"title":"x"}', '{"title":"x","phases":[]}', reply([g()]), reply([g(), sleep()], null, { extra: 1 }),
    reply([g({ amount: '5000' }), sleep()]), reply([g({ dose: 1 }), sleep()]), reply(Array(6).fill(g()))]) assert.equal(parse(t), null, t.slice(0, 60));
  assert.ok(parse('```json\n' + reply([g(), sleep()]) + '\n```'));
});

test('bornes : départ, +20 % par semaine, sommeil 6 à 9 h, temps par jour, jours libres', () => {
  const p = parse(reply([g({ amount: 90000, days: [5, 6] }), sleep({ amount: 3 })], [g({ amount: 90000 }), sleep({ amount: 14 })]));
  const [a, b] = p.phases;
  assert.equal(a.goals[0].amount, 6000);
  assert.ok(b.goals[0].amount <= a.goals[0].amount * 1.2);
  assert.equal(a.goals[1].amount, 6);
  assert.ok(b.goals[1].amount >= 6 && b.goals[1].amount <= 6 * 1.2);
  assert.deepEqual(J(a.goals[0].days), [0, 1, 2, 3, 4]);
  const m = (id) => g({ var: id, title: id, amount: 45, unit: 'min' });
  const t = parse(reply([m('mvpa'), m('breath'), m('meditation')]), { domains: ['move', 'calm'], weeks: 8, minutes: 15 });
  for (const ph of t.phases) assert.ok(ph.goals.reduce((s, x) => s + x.minutes, 0) <= 15);
  assert.equal(parse(reply([sleep({ amount: 12 }), g()]), req, prof({ sleep: 9.5 })).phases[0].goals[0].amount, 9);
});

test('cibles interdites : retirées', () => {
  for (const title of ['Perdre 5 kg', 'Perte de poids', 'Jeûne intermittent', 'Jeûner 16 h', 'Intermittent fasting', 'Manger 1500 calories', 'Prendre ma dose', 'Mélatonine 3 mg', 'Sauter le souper', 'Lose weight', 'Régime strict', 'Atteindre un IMC de 22', 'Un comprimé le soir']) {
    const p = parse(reply([g({ var: 'free', title, amount: 1, unit: 'fois' }), g()]));
    assert.deepEqual(J(p.phases[0].goals.map((x) => x.title)), ['Marcher'], title);
  }
  assert.equal(parse(reply([g({ why: 'pour maigrir' }), sleep({ firstStep: 'prends un somnifère' })])), null);
  assert.ok(!AI.banned('Squats au poids du corps') && !AI.banned('Un jeune chien à promener'));
});

test('injection HTML : balises retirées, textes tronqués', () => {
  const bad = '<img src=x onerror=alert(1)>';
  const p = parse(reply([g({ title: bad + 'Marcher', why: '<script>x</script>' + 'a'.repeat(999), firstStep: bad }), sleep()], null, { title: bad }));
  assert.ok(!/[<>]/.test(JSON.stringify(p)));
  assert.ok(p.phases[0].goals[0].why.length <= 160);
});

test('phases : durées, stockage nettoyé à la lecture', () => {
  const p = parse(reply([g(), sleep()]), Object.assign({}, req, { weeks: 26 }));
  assert.equal(p.phases.reduce((s, x) => s + x.weeks, 0), 26);
  const stored = Object.assign({ v: 1, id: 'abc', from: 'ai', start: '2026-01-01', since: '2026-01-01', phase: 0 }, J(p));
  assert.equal(AI.cleanProgram(stored).phases.length, 2);
  stored.phases[1].goals[0].amount = 1e9;
  assert.ok(AI.cleanProgram(stored).phases[1].goals[0].amount <= stored.phases[0].goals[0].amount * 1.2);
  for (const bad of [null, {}, { v: 2 }, Object.assign({}, stored, { phases: [null] }), Object.assign({}, stored, { start: 'x' })]) assert.equal(AI.cleanProgram(bad), null);
});

test('programme local : toutes les combinaisons, mêmes règles', () => {
  const sets = AI.G_DOMAINS.map((d) => [d]).concat([AI.G_DOMAINS]);
  for (const domains of sets) for (const weeks of AI.G_WEEKS) for (const minutes of AI.G_MINUTES) {
    const p = AI.localGoals({ domains, weeks, minutes, days: [1, 3] }, prof());
    const at = domains.join() + weeks + '/' + minutes;
    assert.ok(p && p.phases.length >= 2 && p.phases.length <= 4, at);
    assert.equal(p.phases.reduce((s, x) => s + x.weeks, 0), weeks, at);
    p.phases.forEach((ph, i) => {
      assert.ok(ph.goals.length >= 1 && ph.goals.length <= 5, at);
      assert.ok(ph.goals.reduce((s, x) => s + x.minutes, 0) <= minutes, at);
      for (const x of ph.goals) {
        const prev = i && p.phases[i - 1].goals.find((y) => y.var === x.var && y.title === x.title);
        if (prev) assert.ok(x.amount <= AI.nextCap(AI.G_VARS[x.var], prev.amount) + 1e-9, at);
        if (x.var === 'sleep') assert.ok(x.amount >= 6 && x.amount <= 9);
      }
    });
  }
});

test('optimiser : le taux de réussite seul décide du sens', () => {
  const goals = [g({ amount: 6000 }), g({ amount: 6000 }), g({ amount: 6000 })], rates = [1, 0.2, 0.65];
  const out = J(AI.parseTune('{"goals":[{"i":0,"amount":99999},{"i":1,"amount":99999},{"i":2,"amount":1000}]}', goals, rates));
  assert.deepEqual(out, [7000, 6000, 6000]);
  const local = J(AI.localTune(goals, rates));
  assert.ok(local[0] > 6000 && local[0] <= 7200 && local[1] < 6000 && local[2] === 6000);
  for (const t of ['x', '{"goals":[{"i":9,"amount":1}]}', '{"goals":[{"i":0,"amount":"9"}]}', '{"goals":[],"x":1}']) assert.equal(AI.parseTune(t, goals, rates), null, t);
  assert.deepEqual(Object.keys(AI.tuneData(goals, rates).goals[0]), ['i', 'variable', 'amount', 'unit', 'successRate']);
});

test('envoi : données sans identité ; réponse validée par ask()', async () => {
  const data = AI.goalData(prof(), Object.assign({}, req, { note: 'x'.repeat(900) }));
  assert.ok(!/Alice|Dupont|example\.com|1985/.test(JSON.stringify(data)));
  assert.equal(data.constraints.length, 300);
  const send = (text) => AI.ask({ provider: 'anthropic', model: AI.defaultModel('anthropic'), key: 'sk-test-0123456789', kind: 'goals-make', data, request: req, prof: prof(), fetch: async () => ({ status: 200, json: async () => ({ content: [{ type: 'text', text }] }) }) });
  assert.equal((await send(reply([g(), sleep()]))).program.phases.length, 2);
  assert.equal((await send('non')).code, 'badgoals');
});

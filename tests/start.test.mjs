// Départ rapide et choix du but : routes, textes anglais et contrat avec le moteur de la chasse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');

test('cinq onglets, les écrans de chiffres rangés sous « Longévité », la barre du bas a une colonne par onglet', () => {
  const core = read('js/app/core.js');
  const block = core.slice(core.indexOf('const ROUTES = ['), core.indexOf('const tabOf'));
  const ids = [...block.matchAll(/id: '(\w+)'(?:, parent: '(\w+)')?/g)], under = (p) => ids.filter((m) => m[2] === p).map((m) => m[1]).sort(), tabs = under(undefined);
  assert.deepEqual(ids.filter((m) => !m[2]).map((m) => m[1]), ['now', 'suivi', 'path', 'longevity', 'me']);
  assert.deepEqual(under('longevity'), ['health', 'science', 'sim', 'time']);
  assert.deepEqual(under('me'), ['quests']);
  assert.ok(read('css/start.css').includes(`.tabbar { grid-template-columns: repeat(${tabs.length}, `));
});

test('chaque lien de « Moi » mène à une route connue', () => {
  const core = read('js/app/core.js');
  [...read('js/app/view-me.js').matchAll(/link\('#(\w+)'/g)].forEach((m) => assert.ok(core.includes(`id: '${m[1]}'`), m[1]));
});

test('les textes du départ et de « Mon chemin » ont leur anglais', () => {
  const g = {};
  globalThis.window = g;
  ['js/i18n/en-start.js', 'js/i18n/en-path.js', 'js/i18n/en-long.js'].forEach((f) => new Function('window', read(f))(g));
  delete globalThis.window;
  const en = g.LS.I18N_EN;
  ['Ton âge', 'Commencer', 'Choisis ton but', 'Mon chemin', 'Moi', 'estimation', 'Plan tenu', 'Longévité'].forEach((k) => assert.ok(en[k], k));
});

function startApp() {
  const w = {}, saved = {}; ['sources.js', 'model.js', 'engine.js', 'plan.js', 'quest.js'].forEach((f) => new Function('window', 'globalThis', read('js/' + f))(w, w));
  w.LS.app = { esc: String, uid: () => 'u', own: (o, k) => k in o, POP_HEIGHT: { M: 177, F: 164 }, store: { data: { profiles: {}, activeId: null }, save() {} }, active: () => saved.on && Object.values(w.LS.app.store.data.profiles)[0], invalidate() {}, render() {} };
  new Function('window', 'navigator', read('js/app/start.js'))(w, { language: 'fr-CA' }); return w.LS;
}
test('départ rapide : même IMC moyen pour une femme et un homme', () => {
  for (const [sex, h] of [['F', 1.64], ['M', 1.77]]) { const S = startApp(); S.app.quickStart(40, sex); const p = Object.values(S.app.store.data.profiles)[0]; assert.ok(Math.abs(p.values.weight / h ** 2 - S.BASE_PROFILE.bmi) < 0.2, sex + p.values.weight); }
});

test('changer la durée garde le titre réécrit, le retrait et le plan de l’IA', () => {
  const S = startApp(), P = { sex: 'F', birth: '1992-01-01', height: 165, country: 'CA', values: S.defaultValues() }, a = S.Quest.propose(P, { goal: 'move', weeks: 4 }), b = S.Quest.propose(P, { goal: 'move', weeks: 8 });
  Object.assign(a.items[0], { title: 'Danser', edited: true }); a.items.splice(1, 1);
  const r = S.app.goalReweek(a, b, 8); assert.deepEqual(r.items.map((i) => i.varId), ['mvpa', 'nature']); assert.equal(r.items[0].title, 'Danser'); assert.equal(r.weeks, 8);
  const ia = Object.assign(S.Quest.propose(P, { goal: 'move', weeks: 4 }), { ai: true }); assert.equal(S.app.goalReweek(ia, b, 8), ia); assert.equal(ia.plan.weeks, 8);
});

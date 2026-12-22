// Départ rapide et choix du but : routes, textes anglais et contrat avec le moteur de la chasse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');

test('trois onglets, et les anciennes adresses rangées sous « Moi »', () => {
  const core = read('js/app/core.js');
  const block = core.slice(core.indexOf('const ROUTES = ['), core.indexOf('const tabOf'));
  const ids = [...block.matchAll(/id: '(\w+)'(, parent: 'me')?/g)];
  assert.deepEqual(ids.filter((m) => !m[2]).map((m) => m[1]), ['now', 'path', 'me']);
  assert.deepEqual(ids.filter((m) => m[2]).map((m) => m[1]).sort(), ['health', 'quests', 'science', 'sim', 'time']);
});

test('chaque lien de « Moi » mène à une route connue', () => {
  const core = read('js/app/core.js');
  [...read('js/app/view-me.js').matchAll(/link\('#(\w+)'/g)].forEach((m) => assert.ok(core.includes(`id: '${m[1]}'`), m[1]));
});

test('les textes du départ et de « Mon chemin » ont leur anglais', () => {
  const g = {};
  globalThis.window = g;
  ['js/i18n/en-start.js', 'js/i18n/en-path.js'].forEach((f) => new Function('window', read(f))(g));
  delete globalThis.window;
  const en = g.LS.I18N_EN;
  ['Ton âge', 'Commencer', 'Choisis ton but', 'Mon chemin', 'Moi', 'estimation', 'Plan tenu', 'Ma santé en détail'].forEach((k) => assert.ok(en[k], k));
});

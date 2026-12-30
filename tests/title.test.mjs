// Page d'entrée, icône et page de compte : ce qui s'affiche, quand, et avec quels fichiers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadLS } from './helpers/load.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const read = (p) => readFileSync(at(p), 'utf8');

function load({ hash = '#now', title, seen } = {}) {
  const store = seen ? { 'lifespan.title': '1' } : {};
  const w = { LS: { Prefs: { get: () => ({ title }) } }, location: { hash }, sessionStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } } };
  w.window = w;
  vm.runInNewContext(read('app/js/app/title.js'), w);
  return w.LS.app;
}

test('la page d’entrée s’affiche à l’ouverture, une fois par visite', () => {
  for (const hash of ['', '#', '#now']) assert.equal(load({ hash }).titleWanted(hash), true, hash || '(vide)');
  assert.equal(load({ seen: true }).titleWanted('#now'), false);
});

test('jamais devant un lien direct (rappel, raccourci), ni si elle est coupée dans les réglages', async () => {
  for (const hash of ['#quests', '#sim', '#suivi']) assert.equal(load().titleWanted(hash), false, hash);
  assert.equal(load({ title: 'off' }).titleWanted('#now'), false);
  assert.equal(await load({ hash: '#quests' }).titleGate(true), '');
});

test('le démarrage attend la page d’entrée dans tous les cas (compte, verrou, local, nouveau)', () => {
  const m = read('app/js/app/main.js');
  assert.ok(m.indexOf('APP.titleGate(') < m.indexOf('Cl.resume()'));
  assert.equal((m.match(/await gate/g) || []).length, 3);
});

test('jouer sans compte reste possible, et le compte n’est jamais imposé', () => {
  const a = read('app/js/app/auth.js');
  for (const k of ['signup', 'local', 'signin', 'example']) assert.ok(a.includes(`data-w="${k}"`), k);
  assert.ok(a.includes('Tout reste sur cet appareil.'));
});

test('images et icônes : présentes, légères, gardées hors ligne', () => {
  const sw = read('app/sw.js'), man = JSON.parse(read('app/manifest.webmanifest')), html = read('app/index.html');
  for (const f of ['titre-v', 'titre-h', 'carnet', 'titre-lifespan']) {
    const p = `assets/film/${f}.webp`;
    assert.ok(readFileSync(at('app/' + p)).length < 260e3, p);
    assert.ok(sw.includes(`'./${p}'`), p);
  }
  const icons = [...man.icons.map((i) => i.src), ...[...html.matchAll(/(?:icon)" href="([^"]+)"/g)].map((m) => m[1])];
  assert.ok(icons.length >= 6);
  icons.forEach((i) => assert.ok(existsSync(at('app/' + i)), i));
  assert.deepEqual(man.icons.map((i) => i.purpose), ['any', 'any', 'maskable']);
  for (const i of man.icons) { // taille annoncée = taille du fichier PNG
    const b = readFileSync(at('app/' + i.src));
    assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes, i.src);
  }
});

test('APK : icône peinte à toutes les densités et fond de démarrage de la même couleur', async () => {
  const { patchStyles } = await import('../android-extra/patch-android.mjs');
  for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) for (const f of ['lifespan_icon.webp', 'ic_launcher.png', 'ic_launcher_round.png']) assert.ok(existsSync(at(`android-extra/res/mipmap-${d}/${f}`)), d + ' ' + f);
  assert.match(read('android-extra/res/mipmap-anydpi-v26/ic_launcher.xml'), /@mipmap\/lifespan_icon/);
  const s = patchStyles('<item name="android:background">@drawable/splash</item>');
  assert.match(s, /lifespan_splash/); assert.match(s, /@color\/lifespan_sky/);
  assert.equal(patchStyles(s), s);
});

test('textes de la page d’entrée et du compte traduits en anglais', () => {
  const w = { LS: {} }; w.window = w;
  vm.runInNewContext(read('app/js/i18n/en-title.js'), w);
  for (const k of ['Commencer', "J'ai déjà un compte", 'Ton carnet t’attend', 'Jouer sans compte', 'Ouvre ton carnet', 'Musique activée', 'Musique coupée', 'Cacher', 'Afficher', 'Page d’entrée']) assert.ok(w.LS.I18N_EN[k], k);
});

test('la mention « evidence-based » dit le vrai nombre de sources et de pays', () => {
  const LS = loadLS(['sources.js', 'model.js']), m = /(\d+) sources scientifiques, (\d+) pays/.exec(read('app/js/app/title.js'));
  assert.equal(+m[1], Object.values(LS.SOURCES).filter((s) => !s.verify).length); // seulement les sources confirmées assert.equal(+m[2], Object.keys(LS.COUNTRIES).length);
  assert.ok(Object.values(LS.COUNTRIES).some((c) => /OMS/.test(c.src)) && Object.values(LS.COUNTRIES).some((c) => /INSEE|ISQ|Statistique Canada/.test(c.src)));
});

test('page de départ : le dernier bouton reste accessible sur écran court', () => {
  const css = read('app/css/title.css');
  assert.match(css, /\.ttl \{[^}]*overflow-x:\s*hidden;[^}]*overflow-y:\s*auto;/);
  assert.match(css, /\.ttl \{[^}]*overscroll-behavior:\s*contain;/);
  assert.match(css, /\.ttl-art \{[^}]*position:\s*fixed;/);
  assert.match(css, /\.ttl::after \{[^}]*position:\s*fixed;/);
});

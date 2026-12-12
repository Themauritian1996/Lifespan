// Aide commune : charge les scripts de app/js dans un contexte vm avec un faux window.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

export const APP_JS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'app', 'js');
export const readApp = (f) => readFileSync(join(APP_JS, f), 'utf8');

export function loadLS(files = ['sources.js', 'model.js', 'engine.js']) {
  const store = {};
  const ctx = {
    console,
    navigator: { language: 'fr' },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(readApp(f), ctx, { filename: f });
  return ctx.LS;
}

export function makeProfile(LS, { sex = 'M', age = 40, country = 'FR', ...v } = {}) {
  const height = sex === 'F' ? 164 : 177;
  const p = Object.assign({}, LS.defaultValues(), LS.BASE_PROFILE, v, { sex, height, country, _age: age });
  p.weight = (v.bmi ?? p.bmi ?? 26) * (height / 100) ** 2;
  return p;
}

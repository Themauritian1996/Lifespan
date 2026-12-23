// Une image par badge, jamais vide. Usage : node --test tests/badge-images.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadLS, readApp, APP_JS } from './helpers/load.mjs';

test('chaque badge a son image : fichier présent, ou scène du catalogue', () => {
  const ids = [...readApp('app/gamify.js').matchAll(/\{ id: '(\w+)', name: '[^']*(?:\\'[^']*)*', glyph/g)].map((m) => m[1]); assert.ok(ids.length >= 27, String(ids.length));
  for (const g of ['m', 'f', 'x']) {
    const LS = loadLS(['film-plates.js', 'scenes.js', 'quest.js', 'app/badge-images.js']); LS.Film = { genre: () => g };
    const scenes = new Set(LS.Scenes.LIST.map((s) => LS.Scenes.image(s.id, g)));
    for (const id of [...ids, ...Object.keys(LS.Quest.MONSTERS).map((m) => 'mon_' + m), 'inconnu', 'constructor', null]) { const f = LS.app.badgeImage(id); assert.ok(f && (scenes.has(f) || existsSync(join(APP_JS, '..', f))), g + ' ' + id + ' ' + f); }
  }
});

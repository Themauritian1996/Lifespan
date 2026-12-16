// Tests de la logique pure du niveau 3D en diorama (level3d.js), sans WebGL ni DOM. Usage : node --test tests/level3d.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['app/level3d.js']);
const L = LS.Level3D;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('île en paliers : trois plateaux de plus en plus hauts, hors de l\'île = niveau de la mer', () => {
  assert.equal(L.TIERS.length, 3);
  for (let i = 1; i < L.TIERS.length; i++) assert.ok(L.TIERS[i].top > L.TIERS[i - 1].top, 'palier ' + i + ' plus haut');
  L.TIERS.forEach((t, i) => assert.ok(L.groundAt(t.x, t.z).tier >= i, 'centre du palier ' + i));
  assert.equal(L.groundAt(-3.3, 0.9).y, L.TIERS[0].top);
  assert.equal(L.groundAt(L.TIERS[2].x, L.TIERS[2].z).y, L.TIERS[2].top);
  const off = L.groundAt(40, 40);
  assert.equal(off.tier, -1); assert.equal(off.y, L.SEA_Y);
  assert.ok(L.SEA_Y < 0);
  // Contour organique borné (le maillage et le calcul de hauteur partagent la même fonction)
  for (let a = -Math.PI; a <= Math.PI; a += 0.1) { const r = L.edgeR(1, a); assert.ok(r > 0.85 && r < 1.15); }
  assert.ok(L.groundAt('x', null).tier >= 0, 'entrées invalides : sur l’île, sans exception');
});

test('chemin : départ, un nœud par mission (8 au plus), drapeau d\'arrivée, tous sur l\'île et qui montent', () => {
  for (const total of [0, 1, 3, 5, 8, 12]) {
    const lay = L.layout(total, 0), n = Math.min(total, L.MAX_NODES);
    assert.equal(lay.nodes, n);
    assert.equal(lay.points.length, n + 2);
    assert.equal(lay.points[0].kind, 'start');
    assert.equal(lay.points[n + 1].kind, 'goal');
    assert.equal(lay.points.filter((p) => p.kind === 'node').length, n);
    lay.points.forEach((p, i) => {
      assert.ok(L.groundAt(p.x, p.z).tier >= 0, `point ${i} sur l'île (total ${total})`);
      if (i) { assert.ok(p.y >= lay.points[i - 1].y, 'le chemin ne redescend jamais'); assert.ok(dist(p, lay.points[i - 1]) > 0.45, 'nœuds espacés'); }
    });
    assert.ok(lay.points[n + 1].y > lay.points[0].y, 'l\'arrivée est sur un palier plus haut');
  }
  // Pierres de liaison : jamais sur un nœud
  const lay = L.layout(5, 2);
  assert.ok(lay.stones.length > 4);
  for (const s of lay.stones) for (const p of lay.points) assert.ok(dist(s, p) >= 0.3);
  assert.ok(lay.stones.some((s) => s.done) && lay.stones.some((s) => !s.done), 'pierres déjà parcourues distinctes');
});

test('héros : position et nœuds allumés selon les missions faites', () => {
  assert.deepEqual({ ...L.heroState(0, 0) }, { index: 0, nodes: 0, lit: 0, atGoal: false, progress: 0, pose: 'idle' });
  assert.equal(L.heroState(0, 5).index, 0);
  assert.equal(L.heroState(2, 5).index, 2);
  assert.equal(L.heroState(2, 5).lit, 2);
  assert.equal(L.heroState(2, 5).pose, 'ready');
  const all = L.heroState(5, 5);
  assert.equal(all.index, 6); assert.equal(all.lit, 5); assert.equal(all.atGoal, true); assert.equal(all.progress, 1); assert.equal(all.pose, 'proud');
  assert.equal(L.heroState(9, 5).index, 6, 'plus de coches que de missions : arrivée');
  assert.equal(L.heroState(-3, 5).index, 0);
  // Plus de missions que de nœuds : progression proportionnelle, arrivée seulement quand tout est fait
  assert.equal(L.heroState(6, 12).index, 4);
  assert.equal(L.heroState(11, 12).atGoal, false);
  assert.equal(L.heroState(12, 12).atGoal, true);
  let prev = -1;
  for (let d = 0; d <= 12; d++) { const i = L.heroIndex(d, 12); assert.ok(i >= prev); prev = i; }
});

test('boss au bout du chemin, coffre et portail sur l\'île, à l\'écart du chemin', () => {
  const lay = L.layout(6, 0), goal = lay.points[lay.points.length - 1];
  assert.equal(L.groundAt(lay.boss.x, lay.boss.z).tier, 2, 'boss sur le palier le plus haut');
  assert.ok(dist(lay.boss, goal) < 1.6 && dist(lay.boss, goal) > 0.8, 'boss juste après l\'arrivée');
  assert.ok(dist(lay.boss, lay.points[0]) > 6, 'boss à l\'autre bout de l\'île');
  assert.ok(L.groundAt(lay.chest.x, lay.chest.z).tier >= 0);
  for (const p of lay.points) assert.ok(dist(lay.chest, p) > 0.6, 'coffre hors du chemin');
  assert.equal(L.chestState(null), 'closed');
  assert.equal(L.chestState({ ready: true, opened: false }), 'ready');
  assert.equal(L.chestState({ ready: false, opened: true }), 'open');
});

test('décor dispersé : déterministe, sur l\'île, jamais sur le chemin ni sur le boss, le coffre ou le portail', () => {
  const a = L.scatter(26, 7), b = L.scatter(26, 7), c = L.scatter(26, 8);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.notEqual(JSON.stringify(a), JSON.stringify(c));
  assert.ok(a.length >= 18, 'assez d\'emplacements');
  const path = []; for (let k = 0; k <= 60; k++) path.push(L.pathAt(k / 60));
  const lay = L.layout(5, 0);
  for (const s of a) {
    assert.ok(s.tier >= 0 && L.groundAt(s.x, s.z).y === s.y);
    assert.ok(path.every((p) => dist(p, s) >= 0.45), 'loin du chemin');
    for (const o of [lay.boss, lay.chest, lay.portal]) assert.ok(dist(o, s) >= 0.6);
  }
  assert.equal(L.scatter(0, 1).length, 0);
  assert.ok(L.scatter(999, 1).length <= 80);
});

test('saut en arc : anticipation tassée, étirement en l\'air, tassement à l\'atterrissage, arrivée exacte', () => {
  const lay = L.layout(5, 0), A = lay.points[3], B = lay.points[4];
  const prep = L.jumpAt(A, B, L.JUMP.prep * 0.8);
  assert.equal(prep.phase, 'prep'); assert.ok(prep.sy < 1 && prep.sxz > 1, 'compression avant le saut');
  const mid = L.jumpAt(A, B, L.JUMP.prep + L.JUMP.air / 2);
  assert.equal(mid.phase, 'air'); assert.ok(mid.sy > 1 && mid.sxz < 1, 'étirement en l\'air');
  assert.ok(mid.y > Math.max(A.y, B.y) + 0.2, 'arc au-dessus des deux points');
  const land = L.jumpAt(A, B, L.JUMP.prep + L.JUMP.air + 0.001);
  assert.equal(land.phase, 'land'); assert.equal(land.landed, true); assert.ok(land.sy < 1, 'tassement à l\'atterrissage');
  const end = L.jumpAt(A, B, L.JUMP_DUR + 1);
  assert.equal(end.phase, 'done'); assert.equal(end.x, B.x); assert.equal(end.z, B.z); assert.equal(end.y, B.y); assert.equal(end.sy, 1);
  // Volume à peu près conservé et facteurs bornés tout au long du saut
  for (let t = 0; t <= L.JUMP_DUR; t += 0.02) { const j = L.jumpAt(A, B, t); assert.ok(j.sy >= 0.62 && j.sy <= 1.3); assert.ok(Math.abs(j.sy * j.sxz * j.sxz - 1) < 0.01); }
  assert.ok(L.JUMP_DUR < 1, 'saut court');
});

test('suite de sauts : un par nœud, 4 au plus, dans les deux sens', () => {
  assert.equal(L.hopPlan(2, 2).length, 0);
  assert.equal(JSON.stringify(L.hopPlan(0, 3)), '[[0,1],[1,2],[2,3]]');
  assert.equal(JSON.stringify(L.hopPlan(3, 1)), '[[3,2],[2,1]]');
  const long = L.hopPlan(0, 9);
  assert.equal(long.length, 4); assert.equal(long[0][0], 0); assert.equal(long[3][1], 9);
  for (let i = 1; i < long.length; i++) assert.equal(long[i][0], long[i - 1][1]);
});

test('effets : pièces déterministes qui jaillissent, caméra qui tourne et revient, cinématique du boss de 2 s', () => {
  const c = L.coinBurst(8, 3);
  assert.equal(c.length, 8); assert.ok(c.every((v) => v.vy > 1.5));
  assert.equal(JSON.stringify(c), JSON.stringify(L.coinBurst(8, 3)));
  assert.equal(L.coinBurst(99, 1).length, 24); assert.equal(L.coinBurst(-1, 1).length, 0);
  const base = { x: 0, y: 2, z: 7 }, center = { x: 1, y: 0.5, z: 0 };
  assert.deepEqual({ ...L.orbitCam(0, center, base) }, { ...base, w: 0 });
  const half = L.orbitCam(0.5, center, base);
  assert.ok(half.w === 1 && Math.hypot(half.x - center.x, half.z - center.z) > 2, 'tourne autour du héros');
  assert.equal(L.orbitCam(1, center, base).w, 0);
  assert.equal(L.BOSS_CINE, 2);
  assert.equal(L.bossCine(0).focus, 0);
  assert.equal(L.bossCine(1).focus, 1);
  assert.equal(L.bossCine(0.6).burst, false); assert.equal(L.bossCine(1.1).burst, true);
  assert.ok(L.bossCine(1.05).flash > 0);
  assert.equal(L.bossCine(2).done, true);
});

test('autour de l\'île : eau, lave, mer de nuages ou espace selon l\'univers et la région', () => {
  assert.equal(L.surroundOf('space', 'nebula'), 'space');
  assert.equal(L.surroundOf('trail', 'canyon'), 'lava');
  assert.equal(L.surroundOf('trail', 'mesa'), 'lava');
  assert.equal(L.surroundOf('tower', 'belvedere'), 'void');
  assert.equal(L.surroundOf('classic', 'clearing'), 'void');
  assert.equal(L.surroundOf('classic', 'terrace'), 'water');
  assert.equal(L.surroundOf('garden', 'lily_pond'), 'water');
  assert.equal(L.surroundOf('tower', undefined), 'water');
  const U = loadLS(['app/univers.js']).Univers;
  const kinds = new Set();
  for (const p of U.PRESETS) for (const w of p.worlds) kinds.add(L.surroundOf(p.metaphor, w.biome));
  for (const k of ['water', 'lava', 'void', 'space']) assert.ok(kinds.has(k), k + ' utilisé par au moins une région');
});

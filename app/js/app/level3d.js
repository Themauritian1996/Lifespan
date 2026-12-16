/* Lifespan — logique pure du niveau 3D en diorama (tâche L1). Aucun accès à WebGL ni au DOM : testable sous Node.
   LS.Level3D décrit l'île flottante en paliers, le chemin de niveau (départ → 1 nœud par mission du jour → drapeau d'arrivée),
   la place du boss et du coffre, le décor dispersé, l'état du héros selon les missions faites et les courbes d'animation
   (saut en arc avec compression-étirement, gerbe de pièces, rotation de caméra, cinématique du boss).
   Direction artistique originale : aucun élément repris d'un jeu existant. Chargé avant scene3d.js. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const METAPHORS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const MAX_NODES = 8;

  /* ---- Île en paliers : trois plateaux elliptiques au contour irrégulier, du bas (avant) vers le haut (arrière droit) ---- */
  const TIERS = [
    { x: 0, z: 0, rx: 4.4, rz: 2.5, top: 0, seed: 1 },
    { x: 1.3, z: -0.75, rx: 2.7, rz: 1.45, top: 0.36, seed: 2 },
    { x: 2.55, z: -1.15, rx: 1.4, rz: 0.88, top: 0.72, seed: 3 }
  ];
  const SEA_Y = -0.32; // niveau de l'eau, de la lave ou de la mer de nuages autour de l'île
  // Rayon relatif du bord (≈ 0,89 à 1,11) selon l'angle : contour organique, partagé par le maillage et le calcul de hauteur.
  function edgeR(seed, a) { return 1 + 0.07 * Math.sin(3 * a + seed * 1.7) + 0.04 * Math.sin(7 * a + seed * 2.9); }
  // < 1 : dans le plateau ; 1 : sur le bord ; > 1 : dehors.
  function tierDist(t, x, z) {
    const dx = (x - t.x) / t.rx, dz = (z - t.z) / t.rz;
    return Math.hypot(dx, dz) / edgeR(t.seed, Math.atan2(dz, dx));
  }
  // Hauteur du sol en (x, z) et numéro du palier (−1 = hors de l'île).
  function groundAt(x, z) {
    let tier = -1;
    for (let i = 0; i < TIERS.length; i++) if (tierDist(TIERS[i], +x || 0, +z || 0) <= 1) tier = i;
    return { y: tier < 0 ? SEA_Y : TIERS[tier].top, tier };
  }
  const heightAt = (x, z) => groundAt(x, z).y;

  // Autour de l'île : eau, lave, mer de nuages (vide) ou espace, selon l'univers et la région.
  function surroundOf(metaphor, biome) {
    const b = String(biome || '');
    if (metaphor === 'space') return 'space';
    if (/canyon|mesa|volcan|lava|ember|forge/.test(b)) return 'lava';
    if (/summit|belvedere|overlook|citadel|crest|zenith|sky/.test(b)) return 'void';
    if (metaphor === 'classic') return /terrace|pool/.test(b) ? 'water' : 'void';
    return 'water';
  }

  /* ---- Chemin de niveau : courbe douce (Catmull-Rom) qui serpente vers le haut, paramétrée par la longueur ---- */
  const CTRL = [[-3.35, 0.95], [-2.15, 1.3], [-0.95, 1.0], [0.05, 0.5], [0.85, 0.3], [1.5, -0.25], [2.1, -0.72]];
  function cr(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function rawPath(s) {
    const n = CTRL.length - 1, f = clamp(s, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    const P = (k) => CTRL[clamp(k, 0, n)];
    return [cr(P(i - 1)[0], P(i)[0], P(i + 1)[0], P(i + 2)[0], t), cr(P(i - 1)[1], P(i)[1], P(i + 1)[1], P(i + 2)[1], t)];
  }
  const ARC = (() => {
    const N = 120, acc = [0]; let prev = rawPath(0);
    for (let k = 1; k <= N; k++) { const p = rawPath(k / N); acc.push(acc[k - 1] + Math.hypot(p[0] - prev[0], p[1] - prev[1])); prev = p; }
    return { N, acc, len: acc[N] };
  })();
  // Point du chemin à la fraction u (0..1) de sa longueur.
  function pathAt(u) {
    const target = clamp(+u || 0, 0, 1) * ARC.len, a = ARC.acc;
    let k = 1; while (k < ARC.N && a[k] < target) k++;
    const seg = a[k] - a[k - 1] || 1, s = ((k - 1) + (target - a[k - 1]) / seg) / ARC.N;
    const p = rawPath(s);
    return { x: r3(p[0]), z: r3(p[1]), y: heightAt(p[0], p[1]) };
  }
  const nodeCount = (total) => clamp(Math.floor(+total || 0), 0, MAX_NODES);

  // Position du héros : 0 = départ, k = k-ième nœud, n + 1 = drapeau d'arrivée (toutes les missions faites).
  function heroIndex(done, total) {
    const t = Math.max(0, Math.floor(+total || 0)), d = clamp(Math.floor(+done || 0), 0, t), n = nodeCount(t);
    if (!t) return 0;
    if (d >= t) return n + 1;
    return t <= MAX_NODES ? d : Math.floor((d * n) / t);
  }
  // État du héros selon les missions faites : où il se tient, combien de nœuds sont allumés, sa pose de repos.
  function heroState(done, total) {
    const n = nodeCount(total), index = heroIndex(done, total), atGoal = n > 0 && index === n + 1;
    return { index, nodes: n, lit: Math.min(n, index), atGoal, progress: n ? r3(Math.min(1, index / (n + 1))) : 0, pose: atGoal ? 'proud' : index > 0 ? 'ready' : 'idle' };
  }

  const BOSS_AT = { x: 3.4, z: -1.2 }, CHEST_AT = { x: -1.6, z: 0.05 }, PORTAL_AT = { x: 2.1, z: -0.72 };
  // Description complète du niveau : points du chemin (départ, nœuds, arrivée), pierres de liaison, boss, coffre.
  function layout(total, done) {
    const n = nodeCount(total), hs = heroState(done, total), points = [];
    for (let i = 0; i <= n + 1; i++) {
      const u = i / (n + 1), p = pathAt(u);
      points.push({ i, u: r3(u), x: p.x, y: p.y, z: p.z, kind: i === 0 ? 'start' : i === n + 1 ? 'goal' : 'node', lit: i > 0 && i <= n && i <= hs.lit });
    }
    // Pierres de liaison régulières entre les points (jamais sur un nœud)
    const stones = [], gap = 0.3;
    for (let k = 0; k < points.length - 1; k++) {
      const a = points[k].u, b = points[k + 1].u, len = (b - a) * ARC.len, m = Math.max(0, Math.floor(len / gap) - 1);
      for (let j = 1; j <= m; j++) {
        const p = pathAt(a + ((b - a) * j) / (m + 1));
        if (Math.hypot(p.x - points[k].x, p.z - points[k].z) < 0.32 || Math.hypot(p.x - points[k + 1].x, p.z - points[k + 1].z) < 0.32) continue;
        stones.push({ x: p.x, y: p.y, z: p.z, done: k < hs.index });
      }
    }
    const g = (o) => ({ x: o.x, z: o.z, y: heightAt(o.x, o.z) });
    return { nodes: n, hero: hs, points, stones, boss: g(BOSS_AT), chest: g(CHEST_AT), portal: g(PORTAL_AT), length: r3(ARC.len) };
  }

  // Emplacements de décor : sur l'île, loin du chemin, du boss, du coffre et des bords (déterministe selon la graine).
  function scatter(count, seed, opts) {
    const o = opts || {}, out = [], want = clamp(Math.floor(+count || 0), 0, 80), s = +seed || 0;
    const minPath = o.minPath == null ? 0.48 : o.minPath, margin = o.margin == null ? 0.9 : o.margin, spread = o.spread == null ? 0.34 : o.spread;
    const path = []; for (let k = 0; k <= 40; k++) path.push(pathAt(k / 40));
    const keep = [BOSS_AT, CHEST_AT, PORTAL_AT, ...(o.avoid || [])];
    for (let k = 0; k < 600 && out.length < want; k++) {
      const x = -4.4 + hash(s * 31 + k * 3 + 1) * 8.8, z = -2.6 + hash(s * 31 + k * 3 + 2) * 5.1;
      const g = groundAt(x, z);
      if (g.tier < 0 || tierDist(TIERS[g.tier], x, z) > margin) continue;
      // Pas trop près du bord d'un palier supérieur (falaise)
      if (TIERS.some((t, i) => i > g.tier && Math.abs(tierDist(t, x, z) - 1) < 0.12)) continue;
      if (path.some((p) => Math.hypot(p.x - x, p.z - z) < minPath)) continue;
      if (keep.some((p) => Math.hypot(p.x - x, p.z - z) < 0.62)) continue;
      if (out.some((p) => Math.hypot(p.x - x, p.z - z) < spread)) continue;
      out.push({ x: r3(x), y: g.y, z: r3(z), tier: g.tier, r: r3(hash(s * 7 + k)) });
    }
    return out;
  }

  /* ---- Courbes d'animation ---- */
  const JUMP = { prep: 0.13, air: 0.5, land: 0.2 };
  const JUMP_DUR = JUMP.prep + JUMP.air + JUMP.land;
  const ease = (k) => k * k * (3 - 2 * k);
  // Saut en arc de a vers b au temps t (s) depuis le début : position, phase et facteurs de compression-étirement.
  function jumpAt(a, b, t) {
    const T = Math.max(0, +t || 0), dy = (b.y || 0) - (a.y || 0), dist = Math.hypot(b.x - a.x, b.z - a.z);
    const peak = 0.34 + Math.max(0, dy) * 0.9 + dist * 0.12;
    let phase, u = 0, sy = 1;
    if (T < JUMP.prep) { phase = 'prep'; const k = T / JUMP.prep; sy = 1 - 0.26 * Math.sin(k * Math.PI / 2); }
    else if (T < JUMP.prep + JUMP.air) { phase = 'air'; u = (T - JUMP.prep) / JUMP.air; sy = 1 + 0.22 * Math.sin(u * Math.PI) - 0.06 * u; }
    else if (T < JUMP_DUR) { phase = 'land'; u = 1; const k = (T - JUMP.prep - JUMP.air) / JUMP.land; sy = 1 - 0.3 * Math.exp(-k * 4) * Math.cos(k * Math.PI * 2.2); }
    else { phase = 'done'; u = 1; sy = 1; }
    const e = phase === 'air' ? ease(u) : u;
    const y = (a.y || 0) + dy * e + (phase === 'air' ? 4 * peak * u * (1 - u) : 0);
    sy = clamp(sy, 0.62, 1.3);
    return { phase, u: r3(u), x: r3(a.x + (b.x - a.x) * e), y: r3(y), z: r3(a.z + (b.z - a.z) * e), sy: r3(sy), sxz: r3(1 / Math.sqrt(sy)), landed: phase === 'land' || phase === 'done', peak: r3(peak) };
  }
  // Suite de sauts d'un point à un autre (un saut par nœud traversé, au plus 4 pour rester court).
  function hopPlan(from, to) {
    const a = Math.max(0, Math.floor(+from || 0)), b = Math.max(0, Math.floor(+to || 0));
    if (a === b) return [];
    const dir = b > a ? 1 : -1, n = Math.abs(b - a), out = [];
    if (n <= 4) { for (let i = a; i !== b; i += dir) out.push([i, i + dir]); return out; }
    const step = n / 4; let prev = a;
    for (let k = 1; k <= 4; k++) { const nx = k === 4 ? b : a + dir * Math.round(step * k); out.push([prev, nx]); prev = nx; }
    return out;
  }
  // Gerbe de pièces (déterministe) : vitesse initiale de chaque pièce.
  function coinBurst(n, seed) {
    const k = clamp(Math.floor(+n || 0), 0, 24), s = +seed || 0, out = [];
    for (let i = 0; i < k; i++) {
      const a = (i / Math.max(1, k)) * Math.PI * 2 + hash(s + i) * 0.6, sp = 0.55 + hash(s + i + 17) * 0.55;
      out.push({ vx: r3(Math.cos(a) * sp), vy: r3(2.1 + hash(s + i + 5) * 1.1), vz: r3(Math.sin(a) * sp * 0.8), spin: r3(6 + hash(s + i + 9) * 8) });
    }
    return out;
  }
  // Rotation de caméra autour d'un point (montée de niveau) : k de 0 à 1, entrée et sortie douces.
  const ORBIT_DUR = 2.6;
  function orbitCam(k, center, base) {
    const u = clamp(+k || 0, 0, 1), c = center || { x: 0, y: 0, z: 0 }, b = base || { x: 0, y: 2, z: 7 };
    const w = Math.sin(u * Math.PI), ang = ease(u) * Math.PI * 2, r = 3.2, h = 1.4;
    const ox = c.x + Math.sin(ang) * r, oz = c.z + Math.cos(ang) * r, oy = c.y + h;
    return { x: r3(b.x + (ox - b.x) * w), y: r3(b.y + (oy - b.y) * w), z: r3(b.z + (oz - b.z) * w), w: r3(w) };
  }
  // Cinématique du boss vaincu (2 s) : regard sur le boss, tremblement, éclat, retour.
  const BOSS_CINE = 2;
  function bossCine(t) {
    const T = Math.max(0, +t || 0), k = clamp(T / BOSS_CINE, 0, 1);
    const focus = k < 0.2 ? ease(k / 0.2) : k > 0.8 ? ease((1 - k) / 0.2) : 1;
    const shake = k > 0.15 && k < 0.55 ? Math.sin(T * 60) * 0.06 * (1 - (k - 0.15) / 0.4) : 0;
    const flash = k >= 0.5 && k < 0.7 ? 1 - (k - 0.5) / 0.2 : 0;
    return { k: r3(k), focus: r3(focus), shake: r3(shake), flash: r3(flash), burst: k >= 0.5, done: T >= BOSS_CINE };
  }
  // Coffre du jour : fermé, prêt à ouvrir (brille) ou ouvert.
  function chestState(chest) {
    const c = chest && typeof chest === 'object' ? chest : null;
    if (!c) return 'closed';
    return c.opened ? 'open' : c.ready ? 'ready' : 'closed';
  }

  LS.Level3D = {
    METAPHORS, MAX_NODES, TIERS, SEA_Y, JUMP, JUMP_DUR, ORBIT_DUR, BOSS_CINE,
    edgeR, tierDist, groundAt, heightAt, surroundOf, pathAt, nodeCount, heroIndex, heroState, layout, scatter,
    jumpAt, hopPlan, coinBurst, orbitCam, bossCine, chestState
  };
})(typeof window !== 'undefined' ? window : globalThis);

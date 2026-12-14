/* Lifespan — scène 3D temps réel (tâche S). Contrat : docs/CONTRATS-UI-3D.md.
   LS.Scene3D = { supported(), mount(el, state, opts) → { update(state), pose(name), destroy() }, logic, stats() }.
   Three.js r149 (window.THREE, chargé localement). Logique pure en tête (testée dans tests/scene3d.test.mjs, sans WebGL),
   rendu ensuite. scene.js choisit la 3D ou garde son repli 2D ; perte de contexte WebGL → opts.onLost() (repli 2D). */
(function (root) {
  const LS = (root.LS = root.LS || {});

  /* ---------- Logique pure ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const METAPHORS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const RANK_MAX = 8;
  const normStage = (s) => { const v = +s; return isFinite(v) ? clamp(v, 0, RANK_MAX) : 0; };

  // 3D, 2D ou rien : 3D seulement si WebGL est disponible, que les animations ne sont pas réduites et que le contexte n'a pas été perdu.
  function rendererChoice(o) {
    const x = o || {};
    if (x.hidden) return 'none';
    return x.supported && !x.reduced && !x.lost ? '3d' : '2d';
  }

  // Description du décor 3D selon la métaphore et le stage (rang + fraction, 0..8). Tout grandit avec le stage.
  function decor3d(metaphor, stage) {
    const m = METAPHORS.includes(metaphor) ? metaphor : 'classic';
    const s = normStage(stage), r = Math.floor(s), f = s - r, g = s / RANK_MAX;
    let d;
    if (m === 'tower') d = { floors: 2 + r, partial: r >= RANK_MAX ? 0 : Math.round(f * 100) / 100, banners: Math.min(4, Math.floor((r + 1) / 2)), torches: Math.min(4, 1 + Math.floor(r / 2)), roof: r >= 4, flag: r >= 6 };
    else if (m === 'trail') d = { summit: Math.round((1.3 + 0.16 * s) * 100) / 100, stones: 24, reached: Math.round(24 * g), peaks: 6 + Math.floor(r / 2), trees: Math.min(10, 3 + r), camp: r < 2 ? 'tent' : r < 6 ? 'hamlet' : 'village', cabins: [0, 0, 1, 1, 2, 2, 3, 3, 4][r], flag: r >= RANK_MAX };
    else if (m === 'space') d = { planet: Math.round((0.8 + 0.06 * s) * 100) / 100, orbits: Math.min(5, 1 + Math.floor(r / 2)), modules: Math.min(9, 1 + r), panels: Math.min(4, Math.ceil(r / 2)), dish: r >= 3, ring: r >= 4, stars: 140 + r * 20 };
    else if (m === 'garden') d = { flowers: Math.min(40, 6 + Math.round(s * 4)), trees: Math.min(5, 1 + Math.floor((r + 1) / 2)), treeScale: Math.round((0.6 + 0.05 * s) * 100) / 100, blossom: r >= 2, pond: r >= 3, lantern: r >= 4, torii: r >= 6 };
    else d = { pillars: Math.min(10, 3 + r), pillarH: Math.round((0.5 + 0.12 * s) * 100) / 100, tiers: 1 + Math.floor(r / 2), crystal: Math.round((0.22 + 0.035 * s) * 100) / 100, rings: 1 + (r >= 4 ? 1 : 0) + (r >= 7 ? 1 : 0), dome: r >= 6, beacon: r >= RANK_MAX };
    d.metaphor = m; d.stage = Math.round(s * 100) / 100; d.rank = r; d.growth = Math.round(g * 1000) / 1000;
    return d;
  }
  // Phrase française décrivant le décor (traduite par en-scene.js) : complète l'aria-label de la scène.
  function decorLabel(d) {
    const x = d && d.metaphor ? d : decor3d('classic', 0), pl = (n, a, b) => n + ' ' + (n > 1 ? b : a);
    if (x.metaphor === 'tower') return 'Décor : tour de ' + pl(x.floors, 'étage', 'étages');
    if (x.metaphor === 'trail') return 'Décor : sentier de montagne, ' + Math.round(x.growth * 100) + ' % du chemin';
    if (x.metaphor === 'space') return 'Décor : planète avec ' + pl(x.orbits, 'orbite', 'orbites');
    if (x.metaphor === 'garden') return 'Décor : jardin de ' + pl(x.flowers, 'fleur', 'fleurs') + ' et ' + pl(x.trees, 'arbre', 'arbres');
    return 'Décor : arène lumineuse à ' + pl(x.pillars, 'pilier', 'piliers');
  }

  // Qualité : 1 = normale (densité de pixels ≤ 2), 0 = réduite (densité 1, moitié moins de particules).
  const QUALITY = [{ name: 'low', dprCap: 1, particles: 0.5 }, { name: 'high', dprCap: 2, particles: 1 }];
  const SLOW_MS = 33, SLOW_RUN = 8, PAUSE_MS = 250;
  function pixelRatioFor(level, dpr) {
    const q = QUALITY[clamp(Math.floor(+level || 0), 0, QUALITY.length - 1)], d = +dpr > 0 ? +dpr : 1;
    return Math.min(q.dprCap, d, 2);
  }
  // Une image de plus : après SLOW_RUN images de suite au-delà de 33 ms, on baisse d'un cran. Les pauses (> 250 ms) sont ignorées.
  function perfStep(p, frameMs) {
    const q = { level: p && p.level != null ? p.level : QUALITY.length - 1, slow: (p && p.slow) || 0, changed: false };
    const ms = +frameMs;
    if (!(ms > 0) || ms > PAUSE_MS) return q;
    q.slow = ms > SLOW_MS ? q.slow + 1 : 0;
    if (q.slow >= SLOW_RUN && q.level > 0) { q.level -= 1; q.slow = 0; q.changed = true; }
    return q;
  }
  // Particules d'ambiance en 3D : selon le type, l'intensité (0 → aucune), la largeur et la qualité. Plafonné à P3_MAX.
  const P3_BASE = { bubbles: 14, sparks: 20, dust: 18, stars: 10, petals: 16 }, P3_MAX = 64;
  function particles3d(kind, intensity, width, level) {
    const b = P3_BASE[kind], i = +intensity || 0;
    if (!b || i <= 0) return 0;
    const w = clamp((+width || 360) / 420, 0.8, 1.6), q = QUALITY[clamp(Math.floor(level == null ? 1 : +level), 0, 1)].particles;
    return Math.min(P3_MAX, Math.max(1, Math.round(b * (i >= 2 ? 2 : 1) * w * q)));
  }
  // Astre et lumière selon l'heure et la météo (mêmes plages que scene.js).
  function celestial(hour) {
    const h0 = +hour, h = isFinite(h0) ? ((h0 % 24) + 24) % 24 : 12;
    if (h >= 6 && h < 20) return { body: 'sun', p: (h - 6) / 14 };
    return { body: 'moon', p: (((h - 20) + 24) % 24) / 10 };
  }
  function timeOfDay(hour) {
    const h0 = +hour; if (!isFinite(h0)) return 'day';
    const h = ((h0 % 24) + 24) % 24;
    return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 18 ? 'day' : h >= 18 && h < 21 ? 'dusk' : 'night';
  }
  function lightOf(hour, wx, metaphor) {
    const cel = celestial(hour), tod = timeOfDay(hour), w = wx || { kind: 'clear', veil: 0 };
    const a = Math.PI * clamp(cel.p, 0, 1);
    const dir = [-Math.cos(a) * 0.9, 0.12 + Math.sin(a) * 0.5, -1];
    let key = cel.body === 'sun' ? (tod === 'day' ? 0.95 : 0.7) : 0.42;
    let ambient = tod === 'day' ? 0.62 : tod === 'night' ? 0.46 : 0.52;
    if (metaphor === 'space') { ambient = Math.min(ambient, 0.42); key = Math.max(key, 0.6); }
    const veil = w.kind === 'overcast' ? clamp(+w.veil || 0, 0, 1) : 0;
    key *= 1 - veil * 0.6; ambient *= 1 - veil * 0.2;
    const golden = w.kind === 'golden';
    if (golden) key += 0.15;
    const fogNear = metaphor === 'space' ? 40 : veil ? 7 + (1 - veil) * 9 : 16, fogFar = metaphor === 'space' ? 120 : veil ? 24 + (1 - veil) * 14 : 48;
    return { body: cel.body, p: cel.p, tod, dir, key: Math.round(key * 1000) / 1000, ambient: Math.round(ambient * 1000) / 1000, golden, veil, fogNear, fogFar, night: tod === 'night' || metaphor === 'space', space: metaphor === 'space' };
  }
  // Cadrage : distance de caméra pour que le décor utile (±3,9 unités) tienne à l'horizontale, quel que soit le format.
  const FOV = 36;
  function cameraFit(aspect) {
    const a = +aspect > 0 ? +aspect : 16 / 9, t = Math.tan((FOV / 2) * Math.PI / 180);
    return { fov: FOV, dist: Math.round(clamp(3.9 / (t * a), 6.4, 14) * 100) / 100 };
  }
  // Flottement doux + parallaxe (px, py ∈ [-1, 1]) : décalage de la caméra par rapport à sa position de repos.
  function cameraSway(t, px, py) {
    const s = +t || 0, x = clamp(+px || 0, -1, 1), y = clamp(+py || 0, -1, 1);
    return { x: Math.sin(s * 0.21) * 0.25 + x * 0.6, y: Math.sin(s * 0.17 + 1) * 0.12 - y * 0.3, z: Math.sin(s * 0.13) * 0.15 };
  }
  // Marqueurs des tâches du jour : une rangée devant la scène, `lit` premiers allumés.
  function markerLayout(slots, lit) {
    const n = clamp(Math.floor(+slots || 0), 0, 6), l = clamp(Math.floor(+lit || 0), 0, n);
    const step = n > 1 ? Math.min(0.85, 4.4 / (n - 1)) : 0, out = [];
    for (let i = 0; i < n; i++) out.push({ x: Math.round(((i - (n - 1) / 2) * step - 0.2) * 1000) / 1000, z: 1.35, lit: i < l });
    return out;
  }

  const logic = { METAPHORS, RANK_MAX, QUALITY, SLOW_MS, SLOW_RUN, P3_MAX, rendererChoice, decor3d, decorLabel, pixelRatioFor, perfStep, particles3d, celestial, timeOfDay, lightOf, cameraFit, cameraSway, markerLayout };

  /* ---------- Rendu (navigateur + Three.js) ---------- */
  let supportCache = null;
  function supported() {
    if (supportCache != null) return supportCache;
    let ok = false;
    try {
      if (root.THREE && root.THREE.WebGLRenderer && root.document && root.WebGLRenderingContext) {
        const c = root.document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        ok = !!gl;
        if (gl) { const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
      }
    } catch (e) { ok = false; }
    supportCache = ok;
    return ok;
  }

  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const hexRgb = (h, d) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return d; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const WHITE = [255, 255, 255], NIGHT = [14, 20, 46];
  const SKINS = ['#f7dcc8', '#ebc29f', '#d29a6e', '#b0744b', '#8a5634', '#5e3b25'];
  const DEF_P = { top: [40, 60, 110], bot: [120, 150, 190], far: [90, 110, 130], mid: [80, 100, 110], ground: [60, 80, 70], groundDeep: [30, 40, 40], body: [140, 140, 150], bodyLight: [180, 180, 190], bodyDeep: [80, 80, 90], ink: [240, 240, 240], accent: [255, 59, 48], warn: [255, 194, 71], good: [84, 227, 156], muted: [140, 140, 146], text: [243, 243, 240], star: [255, 245, 220], dark: true };
  const POSE_MS = { cheer: 1.5, victory: 2.5 };
  let current = null; // dernière scène montée (pour stats())

  function mount(el, state, opts) {
    const T3 = root.THREE, o = opts || {}, doc = root.document;
    const canvas = doc.createElement('canvas');
    canvas.className = 'sc-3d'; canvas.setAttribute('aria-hidden', 'true');
    const dpr0 = root.devicePixelRatio || 1;
    const renderer = new T3.WebGLRenderer({ canvas, antialias: dpr0 < 2, alpha: false, powerPreference: 'default' });
    el.insertBefore(canvas, el.firstChild);
    const scene = new T3.Scene(), camera = new T3.PerspectiveCamera(FOV, 16 / 9, 0.1, 160);
    const hemi = new T3.HemisphereLight(0xffffff, 0x333333, 0.6), sun = new T3.DirectionalLight(0xffffff, 0.8);
    scene.add(hemi, sun, sun.target);
    // Géométries partagées (une seule fois par montage)
    const G = {
      box: new T3.BoxGeometry(1, 1, 1), cyl: new T3.CylinderGeometry(1, 1, 1, 10), cyl8: new T3.CylinderGeometry(1, 1, 1, 8), cylT: new T3.CylinderGeometry(0.78, 1, 1, 10),
      cone: new T3.ConeGeometry(1, 1, 8), cone4: new T3.ConeGeometry(1, 1, 4), cone7: new T3.ConeGeometry(1, 1, 7), sphere: new T3.SphereGeometry(1, 14, 10),
      cap: new T3.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), ico: new T3.IcosahedronGeometry(1, 0), ico2: new T3.IcosahedronGeometry(1, 2), octa: new T3.OctahedronGeometry(1, 0),
      ring: new T3.TorusGeometry(1, 0.012, 4, 72), rim: new T3.TorusGeometry(1, 0.03, 4, 72), torus: new T3.TorusGeometry(1, 0.08, 6, 28), circle: new T3.CircleGeometry(1, 28)
    };
    const self = { alive: true, lost: false, raf: 0, last: 0, t: 0, visible: true, perf: { level: 1, slow: 0 }, frameMs: 16, frames: 0, px: 0, py: 0, tx: 0, ty: 0, refreshAt: 30, poseName: 'idle', poseT: 0, key: '', fxKey: '', st: null, W: 0, H: 0 };
    let world = null, fxGroup = null, mats = new Map(), xres = [], anims = [], hero = null, particles = null, clouds = null, skyTex = null;
    const dummy = new T3.Object3D();
    const col = (c) => new T3.Color(c[0] / 255, c[1] / 255, c[2] / 255);

    function M(c, x0) {
      const x = x0 || {}, k = c.map(Math.round).join(',') + JSON.stringify(x);
      if (mats.has(k)) return mats.get(k);
      const m = x.basic ? new T3.MeshBasicMaterial({ color: col(c) }) : new T3.MeshPhongMaterial({ color: col(c), flatShading: true, shininess: x.shiny || 6, specular: 0x161616 });
      if (x.glow && !x.basic) { m.emissive = col(c); m.emissiveIntensity = x.glow; }
      if (x.opacity != null) { m.transparent = true; m.opacity = x.opacity; m.depthWrite = false; }
      if (x.wire) m.wireframe = true;
      if (x.add) m.blending = T3.AdditiveBlending;
      if (x.side) m.side = T3.DoubleSide;
      if (x.nofog) m.fog = false;
      mats.set(k, m); return m;
    }
    function mesh(geo, mat, x, y, z, sx, sy, sz, parent) {
      const m = new T3.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); (parent || world).add(m); return m;
    }
    function instanced(geo, mat, list, parent) { // list : [{ x, y, z, sx, sy, sz, ry, c }]
      const im = new T3.InstancedMesh(geo, mat, Math.max(1, list.length));
      im.count = list.length;
      list.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); dummy.scale.set(p.sx, p.sy == null ? p.sx : p.sy, p.sz == null ? p.sx : p.sz); dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        if (p.c) im.setColorAt(i, col(p.c));
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      (parent || world).add(im); return im;
    }
    function texDot() {
      const c = doc.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32); const t = new T3.CanvasTexture(c); xres.push(t); return t;
    }

    /* Relief du sol selon la métaphore */
    const R_PLANET = 7;
    function groundY(m, x, z) {
      if (m === 'space') return Math.sqrt(Math.max(0, R_PLANET * R_PLANET - x * x - z * z)) - R_PLANET;
      if (m === 'trail') { const k = clamp((-z - 1.2) / 2.8, 0, 1), s = k * k * (3 - 2 * k); return s * ((-z - 1.2) * 0.12 + 0.35 * Math.sin(x * 0.8) + 0.2 * Math.cos(x * 1.7 + z)) + 0.05 * Math.sin(x * 2.1) * Math.cos(z * 1.7); }
      return 0;
    }

    /* ---- Décors ---- */
    const HX = -0.9, HZ = 0.3, LX = 1.9, LZ = -0.9;
    function flag(x, y, z, h, P) {
      mesh(G.cyl, M(P.bodyDeep), x, y + h / 2, z, 0.025, h, 0.025);
      const f = mesh(G.box, M(P.accent, { side: 1 }), x + 0.2, y + h - 0.12, z, 0.4, 0.22, 0.02);
      anims.push((t) => { f.rotation.y = Math.sin(t * 3 + x) * 0.25; });
    }
    function flame(x, y, z, s, P, parent) {
      const f = mesh(G.cone, M(mix(P.warn, P.accent, 0.25), { basic: 1 }), x, y + s * 0.5, z, s * 0.35, s, s * 0.35, parent);
      const ph = hash(x * 13 + z * 7) * 6;
      anims.push((t) => { const k = 1 + Math.sin(t * 9 + ph) * 0.12; f.scale.y = s * k; f.position.y = y + s * k * 0.5; });
      return f;
    }
    function farRing(geo, mat, n, rMin, rMax, sMin, sMax, yOff, m) {
      const list = [];
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.06 + 0.88 * (i + hash(i + 3) * 0.6) / n), rr = rMin + hash(i + 9) * (rMax - rMin), s = sMin + hash(i + 21) * (sMax - sMin);
        const x = -Math.cos(a) * rr * 1.5, z = -Math.sin(a) * rr - 2;
        list.push({ x, y: m === 'space' ? 0.6 + hash(i + 30) * 3.2 : groundY(m, x, z) + yOff * s, z, sx: s * (0.8 + hash(i) * 0.5), sy: s, ry: hash(i + 5) * 3 });
      }
      return instanced(geo, mat, list);
    }
    const BUILD = {
      classic(d, P) {
        mesh(G.cyl, M(P.ground), 0, -0.2, 0, 3.4, 0.4, 3.4);
        const under = mesh(G.cone7, M(P.groundDeep), 0, -1.1, 0, 3.3, 1.4, 3.3); under.rotation.x = Math.PI;
        const ring = mesh(G.rim, M(P.accent, { basic: 1 }), 0, 0.01, 0, 3.4, 3.4, 0.5); ring.rotation.x = Math.PI / 2;
        const n = d.pillars;
        for (let i = 0; i < n; i++) {
          const a = Math.PI * (0.06 + 0.88 * (n > 1 ? i / (n - 1) : 0.5)), x = Math.cos(a) * 2.95, z = -Math.sin(a) * 2.5 - 0.2, h = d.pillarH * (0.85 + 0.3 * hash(i));
          mesh(G.cyl8, M(P.body), x, h / 2, z, 0.11, h, 0.11);
          const orb = mesh(G.sphere, M(i % 2 ? P.warn : P.accent, { basic: 1 }), x, h + 0.12, z, 0.09);
          anims.push((t) => { orb.position.y = h + 0.12 + Math.sin(t * 1.6 + i) * 0.04; });
        }
        let y = 0;
        for (let i = 0; i < d.tiers; i++) { const r = 0.55 - i * 0.08, h = 0.28; mesh(G.cylT, M(i % 2 ? P.bodyLight : P.body), LX, y + h / 2, LZ, r, h, r); y += h; }
        const cr = mesh(G.octa, M(P.accent, { glow: 0.55, shiny: 60 }), LX, y + d.crystal + 0.2, LZ, d.crystal * 0.8, d.crystal * 1.3, d.crystal * 0.8);
        const cy = y + d.crystal + 0.2;
        anims.push((t) => { cr.rotation.y = t * 0.6; cr.position.y = cy + Math.sin(t * 1.2) * 0.06; });
        for (let i = 1; i < d.rings; i++) {
          const rg = mesh(G.ring, M(mix(P.accent, WHITE, 0.3), { basic: 1 }), LX, cy, LZ, 0.55 + i * 0.25);
          anims.push((t) => { rg.rotation.x = Math.PI / 2 + Math.sin(t * 0.5 + i) * 0.5; rg.rotation.y = t * 0.4 * (i % 2 ? 1 : -1); });
        }
        if (d.dome) mesh(G.ico, M(P.accent, { wire: 1, basic: 1, opacity: 0.35 }), LX, 0.2, LZ, 1.05);
        if (d.beacon) mesh(G.cyl, M(P.accent, { basic: 1, opacity: 0.22, add: 1 }), LX, cy + 4, LZ, 0.09, 8, 0.09);
        farRing(G.ico, M(P.far), 12, 13, 19, 0.35, 0.9, 1.6, 'classic');
      },
      tower(d, P) {
        mesh(G.circle, M(P.ground), 0, 0, 0, 40).rotation.x = -Math.PI / 2;
        const fh = Math.min(0.5, 2.6 / (d.floors + 0.8)), win = M(mix(P.warn, WHITE, 0.2), { basic: 1 });
        mesh(G.cyl8, M(P.bodyDeep), LX, 0.06, LZ, 0.78, 0.12, 0.78);
        let r = 0.62;
        for (let i = 0; i < d.floors; i++) {
          r = 0.62 - i * 0.012;
          mesh(G.cyl8, M(i % 2 ? P.bodyLight : P.body), LX, 0.12 + fh * i + fh / 2, LZ, r, fh * 0.96, r);
          mesh(G.box, win, LX, 0.12 + fh * i + fh * 0.5, LZ + r * 0.93, 0.12, fh * 0.42, 0.05);
        }
        const top = 0.12 + fh * d.floors;
        if (d.partial > 0.04) mesh(G.cyl8, M(P.accent, { opacity: 0.35 }), LX, top + (fh * d.partial) / 2, LZ, r * 0.98, fh * d.partial, r * 0.98);
        const top2 = top + (d.partial > 0.04 ? fh * d.partial : 0);
        if (d.roof) mesh(G.cone, M(mix(P.accent, P.bodyDeep, 0.25)), LX, top2 + 0.36, LZ, r * 1.25, 0.72, r * 1.25);
        else for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; mesh(G.box, M(P.body), LX + Math.cos(a) * r * 0.85, top2 + 0.08, LZ + Math.sin(a) * r * 0.85, 0.16, 0.16, 0.16); }
        if (d.flag) flag(LX, top2 + (d.roof ? 0.6 : 0.1), LZ, 0.7, P);
        for (let i = 0; i < d.banners; i++) { const a = -0.7 + i * 0.5; mesh(G.box, M(P.accent), LX + Math.sin(a) * (r + 0.02), 0.12 + fh * (d.floors - 1 - i * 1.3) + fh * 0.1, LZ + Math.cos(a) * (r + 0.02), 0.14, fh * 0.75, 0.02).rotation.y = a; }
        for (let i = 0; i < d.torches; i++) { const x = LX + (i % 2 ? 1 : -1) * (1 + Math.floor(i / 2) * 0.45); mesh(G.cyl, M(P.bodyDeep), x, 0.22, LZ + 0.6, 0.025, 0.44, 0.025); flame(x, 0.44, LZ + 0.6, 0.16, P); }
        farRing(G.cone7, M(P.far), 12, 10, 16, 2, 4.5, 0.5, 'tower');
        farRing(G.cone7, M(P.mid), 8, 6, 9, 0.8, 1.6, 0.5, 'tower');
      },
      trail(d, P) {
        const geo = new T3.PlaneGeometry(44, 26, 30, 18); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -6);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setY(i, groundY('trail', pos.getX(i), pos.getZ(i)));
        geo.computeVertexNormals(); xres.push(geo);
        mesh(geo, M(P.ground), 0, 0, 0, 1);
        const mx = 3.2, mz = -9.5, by = groundY('trail', mx, mz) - 0.3, h = d.summit + 0.6, rb = 3.4;
        mesh(G.cone7, M(P.mid), mx, by + h / 2, mz, rb, h, rb);
        mesh(G.cone7, M(mix(WHITE, P.ink, 0.2)), mx, by + h - h * 0.15, mz, rb * 0.3 + 0.02, h * 0.3 + 0.01, rb * 0.3 + 0.02);
        const stones = [], start = [HX + 0.5, HZ - 0.8], foot = [mx - 0.2, mz + rb * 0.95];
        for (let i = 0; i < d.stones; i++) {
          let x, y, z; const u = i / (d.stones - 1);
          if (u < 0.3) { const k = u / 0.3; x = start[0] + (foot[0] - start[0]) * k + Math.sin(k * 5) * 0.3; z = start[1] + (foot[1] - start[1]) * k; y = groundY('trail', x, z) + 0.03; }
          else { const k = (u - 0.3) / 0.7, yy = k * h * 0.93, rr = rb * (1 - k * 0.93) + 0.05, ph = Math.sin(k * Math.PI * 4) * 0.75; x = mx + Math.sin(ph) * rr; z = mz + Math.cos(ph) * rr; y = by + yy + 0.03; }
          stones.push({ x, y, z, sx: 0.13, sy: 0.05, sz: 0.1, ry: u * 9, c: i < d.reached ? mix(P.warn, WHITE, 0.15) : mix(P.muted, P.ground, 0.4) });
        }
        instanced(G.box, M(WHITE), stones);
        const trees = [];
        for (let i = 0; i < d.trees; i++) { const side = i % 2 ? 1 : -1, x = side * (3 + hash(i + 2) * 3.5), z = -0.8 - hash(i + 4) * 3.5, s = 0.5 + hash(i + 6) * 0.4; trees.push({ x, y: groundY('trail', x, z) + s * 0.6, z, sx: s * 0.35, sy: s * 1.2 }); }
        instanced(G.cone7, M(mix(P.good, P.groundDeep, 0.55)), trees);
        farRing(G.cone7, M(P.far), d.peaks, 14, 20, 3, 6, 0.4, 'trail');
        if (d.camp === 'tent') mesh(G.cone4, M(P.accent), LX, 0.28, LZ + 0.3, 0.45, 0.56, 0.45).rotation.y = Math.PI / 4;
        for (let i = 0; i < d.cabins; i++) {
          const x = LX - 0.3 + (i % 2) * 0.75, z = LZ - 0.1 - Math.floor(i / 2) * 0.7, y = groundY('trail', x, z);
          mesh(G.box, M(i % 2 ? P.body : P.bodyLight), x, y + 0.16, z, 0.48, 0.32, 0.4);
          const rf = mesh(G.cone4, M(mix(P.accent, P.bodyDeep, 0.3)), x, y + 0.45, z, 0.4, 0.26, 0.36); rf.rotation.y = Math.PI / 4;
          if (d.camp === 'village' && i === 3) mesh(G.cone4, M(P.body), x, y + 0.85, z, 0.12, 0.6, 0.12);
        }
        flame(LX + 0.5, groundY('trail', LX + 0.5, LZ + 0.9), LZ + 0.9, 0.2, P);
        if (d.flag) flag(mx, by + h - 0.05, mz, 0.6, P);
      },
      space(d, P) {
        mesh(G.ico2, M(mix(P.ground, P.muted, 0.25)), 0, -R_PLANET, 0, R_PLANET);
        const craters = [];
        for (let i = 0; i < 7; i++) { const x = -3.6 + hash(i + 40) * 7.2, z = -2.6 + hash(i + 41) * 3.6; if (Math.abs(x - HX) < 0.6 && Math.abs(z - HZ) < 0.6) continue; craters.push({ x, y: groundY('space', x, z) + 0.005, z, sx: 0.18 + hash(i) * 0.25, sy: 0.04 }); }
        instanced(G.cyl, M(P.groundDeep), craters);
        const pc = [-4.2, 2.9, -13], pr = 2.1 * d.planet;
        mesh(G.sphere, M(mix(P.accent, P.bodyDeep, 0.35), { shiny: 20 }), pc[0], pc[1], pc[2], pr);
        if (d.ring) { const rg = mesh(G.torus, M(mix(P.accent, WHITE, 0.4), { opacity: 0.7 }), pc[0], pc[1], pc[2], pr * 1.7, pr * 1.7, 0.25); rg.rotation.set(1.25, 0.25, 0); }
        for (let i = 0; i < d.orbits; i++) {
          const rr = pr * 2.1 + i * 0.75, tilt = 1.2 + i * 0.08;
          const ring = mesh(G.ring, M(mix(P.ink, P.accent, 0.3), { basic: 1, opacity: 0.35 }), pc[0], pc[1], pc[2], rr); ring.rotation.set(tilt, 0.2, 0);
          const moon = mesh(G.sphere, M(mix(P.muted, WHITE, 0.4)), 0, 0, 0, 0.16 + hash(i) * 0.12);
          const sp = 0.35 / (1 + i * 0.5), ph = hash(i + 11) * 6;
          const v = new T3.Vector3();
          anims.push((t) => { const a = t * sp + ph; v.set(Math.cos(a) * rr, Math.sin(a) * rr, 0).applyEuler(ring.rotation); moon.position.set(pc[0] + v.x, pc[1] + v.y, pc[2] + v.z); });
        }
        const base = groundY('space', LX, LZ);
        for (let i = 0; i < d.modules; i++) {
          const cx = i % 3, cy = Math.floor(i / 3), x = LX - 0.45 + cx * 0.45, y = base + 0.22 + cy * 0.34;
          const m = mesh(G.cyl, M(i % 2 ? P.bodyLight : mix(WHITE, P.body, 0.3), { shiny: 30 }), x, y, LZ, 0.15, 0.42, 0.15); m.rotation.z = Math.PI / 2;
        }
        const topY = base + 0.22 + Math.ceil(d.modules / 3) * 0.34;
        for (let i = 0; i < d.panels; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(i / 2); mesh(G.box, M(mix([60, 110, 200], P.accent, 0.2), { shiny: 60 }), LX + side * 1.05, base + 0.3 + row * 0.36, LZ, 0.55, 0.24, 0.02); }
        if (d.dish) { const ds = mesh(G.cone, M(mix(WHITE, P.body, 0.2), { side: 1 }), LX + 0.4, topY + 0.15, LZ, 0.25, 0.14, 0.25); ds.rotation.z = 2.6; anims.push((t) => { ds.rotation.y = Math.sin(t * 0.3) * 0.8; }); }
        const bl = mesh(G.sphere, M(P.accent, { basic: 1 }), LX - 0.45, topY + 0.05, LZ, 0.05);
        anims.push((t) => { bl.visible = Math.sin(t * 4) > -0.2; });
        farRing(G.ico, M(mix(P.groundDeep, P.muted, 0.3)), 8, 10, 15, 0.4, 1.2, 0.2, 'space');
      },
      garden(d, P) {
        mesh(G.circle, M(P.ground), 0, 0, 0, 40).rotation.x = -Math.PI / 2;
        const flowers = [], stems = [], pal = [P.accent, P.warn, mix(P.accent, WHITE, 0.55), [244, 160, 190], mix(P.good, WHITE, 0.5)];
        for (let i = 0, k = 0; flowers.length < d.flowers && k < 200; k++) {
          const x = -4.4 + hash(k * 3 + 1) * 8.8, z = -2.8 + hash(k * 3 + 2) * 4.2;
          if (Math.hypot(x - HX, z - HZ) < 0.55 || Math.hypot(x - LX, z - LZ) < 0.6 || z > 1.35) continue;
          const h = 0.12 + hash(k + 7) * 0.12;
          stems.push({ x, y: h / 2, z, sx: 0.012, sy: h });
          flowers.push({ x, y: h + 0.03, z, sx: 0.06 + hash(k) * 0.03, ry: k, c: pal[i++ % pal.length] });
        }
        instanced(G.cyl, M(mix(P.good, P.groundDeep, 0.4)), stems);
        instanced(G.ico, M(WHITE), flowers);
        const spots = [[2.9, -1.7], [-2.8, -1.9], [0.7, -2.9], [-1.7, -3.2], [3.9, -0.4]];
        const crown = d.blossom ? M([244, 170, 196]) : M(mix(P.good, P.groundDeep, 0.3)), trunk = M([110, 78, 58]);
        for (let i = 0; i < d.trees; i++) {
          const [x, z] = spots[i], s = d.treeScale * (0.9 + hash(i) * 0.3);
          mesh(G.cylT, trunk, x, (0.9 * s) / 2, z, 0.08 * s, 0.9 * s, 0.08 * s);
          const c = mesh(G.ico, crown, x, 0.9 * s + 0.25 * s, z, 0.55 * s, 0.45 * s, 0.55 * s);
          anims.push((t) => { c.rotation.y = Math.sin(t * 0.5 + i) * 0.08; });
        }
        if (d.pond) { const p = mesh(G.circle, M(mix([80, 140, 200], P.accent, 0.1), { shiny: 80 }), 3.0, 0.012, 0.6, 0.95, 0.6, 1); p.rotation.x = -Math.PI / 2; }
        if (d.lantern) {
          mesh(G.box, M(P.bodyLight), LX - 0.5, 0.05, LZ, 0.26, 0.1, 0.26); mesh(G.cyl8, M(P.bodyLight), LX - 0.5, 0.25, LZ, 0.05, 0.32, 0.05);
          mesh(G.box, M(mix(P.warn, WHITE, 0.2), { basic: 1 }), LX - 0.5, 0.48, LZ, 0.17, 0.15, 0.17); mesh(G.cone4, M(P.body), LX - 0.5, 0.64, LZ, 0.2, 0.16, 0.2).rotation.y = Math.PI / 4;
        }
        if (d.torii) {
          const red = M(mix([200, 60, 50], P.accent, 0.25)), tx = 0.3, tz = -2.5;
          mesh(G.cyl, red, tx - 0.5, 0.55, tz, 0.05, 1.1, 0.05); mesh(G.cyl, red, tx + 0.5, 0.55, tz, 0.05, 1.1, 0.05);
          mesh(G.box, red, tx, 1.14, tz, 1.4, 0.08, 0.1); mesh(G.box, red, tx, 0.94, tz, 1.15, 0.05, 0.06);
        }
        farRing(G.ico, M(mix(P.good, P.far, 0.6)), 14, 8, 13, 0.8, 1.8, 0.1, 'garden');
      }
    };

    /* ---- Héros low-poly ---- */
    function buildHero(m, P, h, rank) {
      const hr = h || {}, skin = hexRgb(SKINS[hr.skin] || SKINS[2], [210, 154, 110]), hair = hexRgb(hr.hairColor, [74, 47, 29]), main = hexRgb(hr.main, P.accent);
      const bw = hr.body === 'a' ? 0.9 : hr.body === 'c' ? 1.14 : 1;
      const root3 = new T3.Group(), rig = new T3.Group(); root3.add(rig);
      const gy = groundY(m, HX, HZ); root3.position.set(HX, gy, HZ); root3.rotation.y = 0.35;
      const shadow = mesh(G.circle, M([0, 0, 0], { basic: 1, opacity: 0.28 }), 0, 0.012, 0, 0.32, 0.32, 1, root3); shadow.rotation.x = -Math.PI / 2;
      let pants = mix(main, [30, 30, 40], 0.55), torsoC = main, sleeve = main;
      if (m === 'classic') { torsoC = mix(WHITE, main, 0.12); sleeve = torsoC; }
      else if (m === 'tower') { torsoC = mix(P.muted, WHITE, 0.35); sleeve = mix(P.muted, WHITE, 0.2); }
      else if (m === 'space') { torsoC = mix(WHITE, P.muted, 0.15); sleeve = torsoC; pants = mix(WHITE, P.muted, 0.3); }
      const legs = [];
      for (const s of [-1, 1]) { const p = new T3.Group(); p.position.set(s * 0.08 * bw, 0.46, 0); rig.add(p); mesh(G.cyl, M(pants), 0, -0.22, 0, 0.065 * bw, 0.44, 0.07, p); mesh(G.box, M(mix(pants, [20, 20, 20], 0.5)), 0, -0.44, 0.03, 0.1, 0.05, 0.16, p); legs.push(p); }
      const torso = mesh(G.cylT, M(torsoC, { shiny: m === 'tower' ? 50 : 6 }), 0, 0.7, 0, 0.21 * bw, 0.5, 0.15 * bw, rig);
      if (m === 'classic') mesh(G.box, M(main), 0, 0.76, 0.13 * bw, 0.07, 0.3, 0.02, rig);
      if (m === 'tower') for (const s of [-1, 1]) mesh(G.sphere, M(main, { shiny: 40 }), s * 0.2 * bw, 0.92, 0, 0.09, 0.06, 0.09, rig);
      if (m === 'trail') mesh(G.cone, M(main), 0, 0.78, 0, 0.32 * bw, 0.4, 0.25 * bw, rig);
      if (m === 'space') mesh(G.box, M(mix(P.body, main, 0.3)), 0, 0.74, -0.17 * bw, 0.26 * bw, 0.32, 0.12, rig);
      if (m === 'garden') mesh(G.cyl, M(mix(P.accent, P.bodyDeep, 0.2)), 0, 0.62, 0, 0.2 * bw, 0.07, 0.16 * bw, rig);
      const head = new T3.Group(); head.position.set(0, 1.08, 0); rig.add(head);
      mesh(G.sphere, M(skin), 0, 0, 0, 0.16, 0.17, 0.16, head);
      for (const s of [-1, 1]) mesh(G.sphere, M([30, 26, 30], { basic: 1 }), s * 0.055, 0.015, 0.145, 0.022, 0.026, 0.015, head);
      const hm = M(hair), style = hr.hair || 'short';
      if (style !== 'none' && m !== 'space') {
        const cap = mesh(G.cap, hm, 0, 0.01, -0.01, 0.172, 0.18, 0.172, head); cap.rotation.x = -0.25;
        if (style === 'long') mesh(G.box, hm, 0, -0.12, -0.09, 0.3, 0.3, 0.08, head);
        if (style === 'bun') mesh(G.sphere, hm, 0, 0.16, -0.1, 0.075, 0.075, 0.075, head);
        if (style === 'curly') for (let i = 0; i < 5; i++) { const a = (i / 4) * Math.PI - Math.PI / 2; mesh(G.ico, hm, Math.sin(a) * 0.15, 0.1 - Math.abs(Math.sin(a)) * 0.08, -0.04 - Math.cos(a) * 0.06, 0.07, 0.07, 0.07, head); }
        if (style === 'braid') for (let i = 0; i < 3; i++) mesh(G.sphere, hm, 0, -0.07 - i * 0.09, -0.15 - i * 0.015, 0.045, 0.05, 0.045, head);
      }
      if (m === 'trail') { mesh(G.cyl, M(mix(P.warn, [90, 60, 40], 0.6)), 0, 0.12, 0, 0.27, 0.02, 0.27, head); mesh(G.cylT, M(mix(P.warn, [90, 60, 40], 0.5)), 0, 0.19, 0, 0.12, 0.13, 0.12, head); }
      if (m === 'tower') mesh(G.cap, M(mix(P.muted, WHITE, 0.4), { shiny: 50 }), 0, 0.045, -0.02, 0.185, 0.17, 0.185, head).rotation.x = -0.45;
      if (m === 'space') mesh(G.sphere, M(mix(WHITE, P.accent, 0.15), { opacity: 0.28, shiny: 90 }), 0, 0, 0, 0.25, 0.25, 0.25, head);
      const arms = [];
      for (const s of [-1, 1]) {
        const p = new T3.Group(); p.position.set(s * 0.24 * bw, 0.92, 0); rig.add(p);
        const thick = m === 'garden' ? 0.075 : 0.052;
        mesh(G.cyl, M(sleeve), 0, -0.2, 0, thick, 0.4, thick, p); mesh(G.sphere, M(skin), 0, -0.42, 0, 0.055, 0.055, 0.055, p);
        arms.push(p);
      }
      // Accessoire de l'univers, seulement s'il est débloqué pour le rang (LS.Hero.unlocked)
      let gearOn = false;
      try { const id = hr.gear && hr.gear[m]; gearOn = !!(id && LS.Hero && LS.Hero.unlocked && LS.Hero.unlocked(m, rank).includes(id)); } catch (e) { gearOn = false; }
      if (gearOn) {
        const a = arms[1];
        if (m === 'classic') mesh(G.cone, M(P.accent, { glow: 0.5 }), 0, -0.5, 0.06, 0.06, 0.14, 0.06, a);
        else if (m === 'tower') mesh(G.box, M(mix(WHITE, P.muted, 0.3), { shiny: 80 }), 0, -0.62, 0.05, 0.03, 0.4, 0.02, a);
        else if (m === 'trail') mesh(G.cyl, M([120, 84, 52]), 0, -0.42, 0.05, 0.02, 0.9, 0.02, a);
        else if (m === 'space') mesh(G.sphere, M(P.accent, { basic: 1 }), 0, -0.5, 0.07, 0.05, 0.05, 0.05, a);
        else mesh(G.cone, M(P.accent, { side: 1 }), 0, -0.52, 0.06, 0.12, 0.02, 0.12, a);
      }
      const aura = mesh(G.torus, M(P.warn, { basic: 1, opacity: 0.0, add: 1 }), 0, 0.03, 0, 0.45, 0.45, 0.4, root3); aura.rotation.x = Math.PI / 2;
      world.add(root3);
      return { root: root3, rig, torso, head, arms, legs, shadow, aura, gy };
    }
    function stepHero(t) {
      if (!hero) return;
      const b = Math.sin(t * 2.2), name = self.poseName, k = name === 'idle' ? 1 : clamp((t - self.poseT) / POSE_MS[name], 0, 1);
      if (name !== 'idle' && k >= 1) self.poseName = 'idle';
      let jump = 0, armA = 0.12 + 0.03 * b, spin = 0, aura = 0;
      if (self.poseName === 'cheer') { jump = Math.abs(Math.sin(k * Math.PI * 3)) * 0.18 * (1 - k * 0.6); armA = 2.5 + Math.sin(t * 16) * 0.25; }
      else if (self.poseName === 'victory') { jump = Math.max(0, Math.sin(Math.min(1, k * 2) * Math.PI)) * 0.35; spin = k < 0.4 ? (k / 0.4) * Math.PI * 2 : 0; armA = 2.7; aura = Math.sin(k * Math.PI); }
      hero.rig.position.y = jump + 0.008 * b;
      hero.rig.rotation.y = spin;
      hero.torso.scale.y = 0.5 * (1 + 0.025 * b);
      hero.head.rotation.z = Math.sin(t * 0.7) * 0.05; hero.head.position.y = 1.08 + 0.006 * b;
      hero.arms[0].rotation.z = -armA; hero.arms[1].rotation.z = armA;
      hero.legs[0].rotation.x = jump ? 0.3 : 0; hero.legs[1].rotation.x = jump ? -0.2 : 0;
      const ss = 0.32 * (1 - jump * 0.9); hero.shadow.scale.set(ss, ss, 1);
      hero.aura.material.opacity = Math.max(self.golden ? 0.18 : 0, aura * 0.7); hero.aura.scale.setScalar(0.45 + aura * 0.4);
    }

    /* ---- Marqueurs, série, ciel, nuages, particules ---- */
    function buildMarkers(m, st, P) {
      const on = M(mix(P.warn, P.accent, 0.3), { basic: 1 }), off = M(mix(P.muted, P.ground, 0.4)), ped = M(P.body);
      const geo = m === 'tower' || m === 'trail' ? G.cone : m === 'garden' ? G.sphere : G.octa;
      markerLayout(st.slots, st.lit).forEach((p, i) => {
        const y = groundY(m, p.x, p.z);
        mesh(G.cyl8, ped, p.x, y + 0.06, p.z, 0.09, 0.12, 0.09);
        const it = mesh(geo, p.lit ? on : off, p.x, y + 0.24, p.z, 0.07, geo === G.cone ? 0.16 : 0.09, 0.07);
        if (p.lit) anims.push((t) => { it.position.y = y + 0.24 + Math.sin(t * 2 + i) * 0.03; it.rotation.y = t * 1.5; });
      });
      for (let i = 0; i < 7; i++) {
        const x = -3.3 + i * 0.3, z = -0.6, y = groundY(m, x, z);
        if (i < st.streakLit) flame(x, y, z, 0.22, P);
        else mesh(G.sphere, M(mix(P.ink, P.ground, 0.5)), x, y + 0.04, z, 0.045);
      }
    }
    function skyTexture(P, L) {
      const c = doc.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d');
      const css = (a) => 'rgb(' + a.map(Math.round).join(',') + ')';
      let top = P.top, bot = P.bot;
      if (L.space) { top = mix(top, [6, 8, 22], 0.6); bot = mix(bot, [6, 8, 22], 0.35); }
      if (L.golden && !L.night) bot = mix(bot, P.warn, 0.18);
      const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, css(top)); gr.addColorStop(0.75, css(bot)); gr.addColorStop(1, css(bot));
      g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
      const t = new T3.CanvasTexture(c); return t;
    }
    function buildSky(m, st, P, L) {
      if (skyTex) skyTex.dispose();
      skyTex = skyTexture(P, L); scene.background = skyTex;
      scene.fog = new T3.Fog(col(P.bot), L.fogNear, L.fogFar);
      hemi.color = col(mix(mix(P.top, WHITE, 0.55), P.warn, L.golden ? 0.25 : 0)); hemi.groundColor = col(mix(P.ground, NIGHT, 0.4)); hemi.intensity = L.ambient;
      const warm = L.body === 'sun' ? (L.tod === 'day' ? mix(WHITE, P.warn, L.golden ? 0.45 : 0.12) : mix(P.warn, P.accent, 0.3)) : [170, 190, 255];
      sun.color = col(warm); sun.intensity = L.key;
      sun.position.set(L.dir[0] * 10, Math.max(2.5, L.dir[1] * 10 + 3), 6); sun.target.position.set(0, 0, 0);
      const d = new T3.Vector3(L.dir[0], L.dir[1], L.dir[2]).normalize().multiplyScalar(60);
      if (!(m === 'space' && L.body === 'moon')) {
        const bc = L.body === 'sun' ? mix(mix([255, 214, 120], WHITE, L.tod === 'day' ? 0.35 : 0), P.accent, L.tod === 'day' ? 0 : 0.25) : mix(WHITE, P.warn, 0.1);
        mesh(G.sphere, M(bc, { basic: 1, nofog: 1, opacity: L.veil ? 1 - L.veil : 1 }), d.x, d.y + 3, d.z, L.body === 'sun' ? 2.2 : 1.6);
        const halo = new T3.Sprite(new T3.SpriteMaterial({ map: dotTex, color: col(bc), transparent: true, opacity: (L.golden ? 0.75 : 0.45) * (1 - L.veil * 0.6), depthWrite: false, fog: false }));
        halo.position.set(d.x, d.y + 3, d.z); halo.scale.setScalar(L.golden ? 22 : 14); world.add(halo); xres.push(halo.material);
      }
      if (L.night || L.tod !== 'day') {
        const n = m === 'space' ? decor3d('space', st.stage).stars : L.tod === 'night' ? 120 : 40, arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const a = hash(i + 1) * Math.PI * 1.1 - 0.05, e = 0.05 + hash(i + 2) * 0.9, r = 70; arr[i * 3] = -Math.cos(a) * r * Math.cos(e); arr[i * 3 + 1] = Math.sin(e) * r * 0.7 + 2; arr[i * 3 + 2] = -Math.sin(a) * r * Math.cos(e) - 10; }
        const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(arr, 3)); xres.push(geo);
        const mat = new T3.PointsMaterial({ color: col(P.star), size: 2.2, sizeAttenuation: false, transparent: true, opacity: L.veil ? 0.4 : 0.9, depthWrite: false, fog: false, map: dotTex });
        xres.push(mat); world.add(new T3.Points(geo, mat));
      }
      clouds = null;
      if (m !== 'space') {
        const n = st.wx ? st.wx.clouds : 2, list = [], base = [];
        for (let i = 0; i < n; i++) {
          const cx = -9 + hash(i + 50) * 18, cy = 3.2 + hash(i + 51) * 1.6, cz = -7 - hash(i + 52) * 4, s = 0.5 + hash(i + 53) * 0.5;
          for (const [ox, oy, sx] of [[0, 0, 1], [-0.7, -0.15, 0.7], [0.75, -0.1, 0.8]]) { base.push({ i, ox: ox * s * 1.4, y: cy + oy * s, z: cz, sx: sx * s, cx }); list.push({ x: cx + ox * s * 1.4, y: cy + oy * s, z: cz, sx: sx * s * 1.2, sy: sx * s * 0.55 }); }
        }
        const cc = L.night ? mix(P.top, WHITE, 0.25) : mix(P.bot, WHITE, 0.6);
        const im = instanced(G.ico2, M(cc, { opacity: st.wx && st.wx.kind === 'overcast' ? 0.85 : 0.7 }), list);
        clouds = { im, base };
      }
    }
    function stepClouds(t) {
      if (!clouds) return;
      clouds.base.forEach((b, k) => {
        const span = 22, x = ((b.cx + 11 + t * (0.12 + b.i * 0.03)) % span + span) % span - 11 + b.ox;
        dummy.position.set(x, b.y, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(b.sx * 1.2, b.sx * 0.55, b.sx * 1.2); dummy.updateMatrix(); clouds.im.setMatrixAt(k, dummy.matrix);
      });
      clouds.im.instanceMatrix.needsUpdate = true;
    }
    const dotTex = texDot();
    function buildParticles(st, P, L) {
      if (fxGroup) { scene.remove(fxGroup); disposeTree(fxGroup); }
      fxGroup = new T3.Group(); scene.add(fxGroup); particles = null;
      const fx = st.fx || {};
      let kind = fx.particles;
      const n = particles3d(kind, fx.intensity, self.W, self.perf.level);
      if (!n) return;
      if (kind === 'petals' && L.night) kind = 'fireflies';
      const pos = new Float32Array(n * 3), vel = [];
      const conf = {
        bubbles: { c: mix(P.accent, WHITE, 0.55), s: 0.13, o: 0.55, add: false },
        sparks: { c: mix(P.warn, P.accent, 0.3), s: 0.07, o: 0.95, add: true },
        dust: { c: mix(P.muted, P.warn, 0.3), s: 0.06, o: 0.6, add: false },
        stars: { c: mix(WHITE, P.warn, 0.2), s: 0.12, o: 0.95, add: true },
        petals: { c: mix([244, 170, 196], P.accent, 0.2), s: 0.1, o: 0.9, add: false },
        fireflies: { c: mix(P.warn, P.good, 0.4), s: 0.09, o: 0.95, add: true }
      }[kind];
      if (!conf) return;
      const reset = (i, first) => {
        const x = -5 + Math.random() * 10, z = -3 + Math.random() * 5;
        let y = kind === 'petals' ? 3.2 + Math.random() * (first ? -3 : 0.6) : kind === 'stars' ? 1.4 + Math.random() * 2.4 : kind === 'dust' || kind === 'fireflies' ? 0.1 + Math.random() * 1.4 : (first ? Math.random() * 3 : -0.1);
        pos[i * 3] = x; pos[i * 3 + 1] = y + groundY(st.metaphor, x, z) * (kind === 'stars' ? 0 : 1); pos[i * 3 + 2] = z;
        vel[i] = { vx: kind === 'dust' ? 0.15 + Math.random() * 0.2 : (Math.random() - 0.5) * 0.1, vy: kind === 'bubbles' ? 0.25 + Math.random() * 0.25 : kind === 'sparks' ? 0.5 + Math.random() * 0.5 : kind === 'petals' ? -(0.2 + Math.random() * 0.2) : 0, ph: Math.random() * 6, y0: pos[i * 3 + 1] };
      };
      for (let i = 0; i < n; i++) reset(i, true);
      const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
      const mat = new T3.PointsMaterial({ color: col(conf.c), size: conf.s, map: dotTex, transparent: true, opacity: conf.o, depthWrite: false, blending: conf.add ? T3.AdditiveBlending : T3.NormalBlending });
      const pts = new T3.Points(geo, mat); fxGroup.add(pts);
      particles = { pts, pos, vel, n, kind, reset, mat, o: conf.o };
    }
    function stepParticles(t, dt) {
      const p = particles; if (!p) return;
      for (let i = 0; i < p.n; i++) {
        const v = p.vel[i], j = i * 3;
        if (p.kind === 'stars') continue;
        if (p.kind === 'fireflies') { p.pos[j] += Math.sin(t * 0.7 + v.ph) * dt * 0.3; p.pos[j + 1] = v.y0 + Math.sin(t * 1.3 + v.ph) * 0.2; continue; }
        p.pos[j] += (v.vx + (p.kind === 'petals' || p.kind === 'bubbles' ? Math.sin(t * 1.5 + v.ph) * 0.15 : 0)) * dt;
        p.pos[j + 1] += v.vy * dt;
        if (p.pos[j + 1] > 4.2 || p.pos[j + 1] < -0.6 || p.pos[j] > 5.5) p.reset(i, false);
      }
      if (p.kind === 'stars' || p.kind === 'fireflies') p.mat.opacity = p.o * (0.65 + 0.35 * Math.sin(t * 2.3));
      else p.pts.geometry.attributes.position.needsUpdate = true;
      if (p.kind === 'fireflies') p.pts.geometry.attributes.position.needsUpdate = true;
    }

    /* ---- Construction / libération ---- */
    function disposeTree(g) {
      g.traverse((o) => { if (o.geometry && !o.isSprite && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); });
    }
    function disposeWorld() {
      if (world) { scene.remove(world); disposeTree(world); }
      mats.forEach((m) => m.dispose()); mats = new Map();
      xres.forEach((r) => { if (r && r !== dotTex && r.dispose) r.dispose(); }); xres = [];
      world = null; hero = null; clouds = null; anims = [];
    }
    function palOf(st) { const c = st && st.colors; return c && c.top ? Object.assign({}, DEF_P, c) : DEF_P; }
    function build(st) {
      disposeWorld();
      world = new T3.Group(); scene.add(world);
      const m = METAPHORS.includes(st.metaphor) ? st.metaphor : 'classic', P = palOf(st), L = lightOf(st.hour, st.wx, m), d = decor3d(m, st.stage);
      self.golden = L.golden; self.decor = d;
      buildSky(m, st, P, L);
      try { BUILD[m](d, P); } catch (e) { /* décor partiel plutôt qu'une scène vide */ }
      buildMarkers(m, st, P);
      hero = buildHero(m, P, st.hero, st.rank);
      buildParticles(st, P, L);
      self.fxKey = fxKeyOf(st);
    }
    const fxKeyOf = (st) => [st.fx && st.fx.particles, st.fx && st.fx.intensity, self.perf.level, Math.round(self.W / 100), timeOfDay(st.hour) === 'night'].join('|');
    function keyOf(st) {
      const P = palOf(st), w = st.wx || {};
      return [st.metaphor, Math.round(normStage(st.stage) * 20), st.slots, st.lit, st.streakLit, JSON.stringify(st.hero || null), w.kind, w.clouds, w.veil, timeOfDay(st.hour), Math.round(celestial(st.hour).p * 20),
        [P.top, P.bot, P.ground, P.accent, P.body].map((c) => c.map(Math.round).join(',')).join(';')].join('|');
    }

    /* ---- Taille, caméra, boucle ---- */
    function size() {
      const w = Math.max(160, Math.round(el.clientWidth || 320)), h = w < 420 ? 220 : 244;
      const pr = pixelRatioFor(self.perf.level, root.devicePixelRatio || 1);
      if (w === self.W && h === self.H && pr === self.pr) return;
      self.W = w; self.H = h; self.pr = pr;
      renderer.setPixelRatio(pr); renderer.setSize(w, h, false); canvas.style.height = h + 'px';
      const fit = cameraFit(w / h); camera.aspect = w / h; camera.fov = fit.fov; self.dist = fit.dist; camera.updateProjectionMatrix();
    }
    function placeCamera() {
      self.px += (self.tx - self.px) * 0.06; self.py += (self.ty - self.py) * 0.06;
      const s = cameraSway(self.t, self.px, self.py), m = self.st && self.st.metaphor;
      const ty = m === 'tower' ? 1.25 : m === 'space' ? 0.7 : 0.95;
      camera.position.set(0.3 + s.x, ty + 1.25 + s.y, (self.dist || 7) + s.z);
      camera.lookAt(0.3, ty - 0.1, -0.4);
    }
    function render() { placeCamera(); renderer.render(scene, camera); }
    const running = () => self.alive && !self.lost && self.visible && !(doc.hidden);
    function frame(now) {
      self.raf = 0;
      if (!running()) { self.last = 0; return; }
      if (!el.isConnected) { api.destroy(); return; }
      const ms = self.last ? now - self.last : 16; self.last = now;
      self.perf = perfStep(self.perf, ms);
      if (ms < PAUSE_MS) { self.frameMs = self.frameMs * 0.9 + ms * 0.1; self.frames++; }
      if (self.perf.changed) { size(); if (self.st) buildParticles(self.st, palOf(self.st), lightOf(self.st.hour, self.st.wx, self.st.metaphor)); self.fxKey = fxKeyOf(self.st); }
      const dt = Math.min(0.05, ms / 1000); self.t += dt;
      if (self.t > self.refreshAt) { self.refreshAt = self.t + 30; if (typeof o.refresh === 'function') { try { api.update(o.refresh()); } catch (e) { /* heure suivante */ } } }
      for (let i = 0; i < anims.length; i++) anims[i](self.t, dt);
      stepHero(self.t); stepClouds(self.t); stepParticles(self.t, dt);
      try { render(); } catch (e) { fail(); return; }
      self.raf = root.requestAnimationFrame(frame);
    }
    function start() { if (!self.raf && running()) { self.last = 0; self.raf = root.requestAnimationFrame(frame); } }
    function stop() { if (self.raf) root.cancelAnimationFrame(self.raf); self.raf = 0; }

    const onMove = (e) => { const r = el.getBoundingClientRect(); if (!r.width) return; self.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); self.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1); };
    const onLeave = () => { self.tx = 0; self.ty = 0; };
    const onVis = () => { if (doc.hidden) stop(); else start(); };
    function cleanup(force) {
      self.alive = false; stop();
      if (self.ro) self.ro.disconnect(); if (self.io) self.io.disconnect();
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave); el.removeEventListener('pointercancel', onLeave);
      doc.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onLost, false);
      try {
        disposeWorld();
        if (fxGroup) { disposeTree(fxGroup); scene.remove(fxGroup); fxGroup = null; }
        Object.values(G).forEach((g) => g.dispose()); dotTex.dispose(); if (skyTex) skyTex.dispose();
        renderer.dispose(); if (force) renderer.forceContextLoss();
      } catch (e) { /* déjà libéré */ }
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      if (current === self) current = null;
    }
    function fail() { if (!self.alive) return; self.lost = true; cleanup(false); if (typeof o.onLost === 'function') root.setTimeout(() => o.onLost(), 0); }
    function onLost(e) { if (e && e.preventDefault) e.preventDefault(); fail(); }
    canvas.addEventListener('webglcontextlost', onLost, false);
    el.addEventListener('pointermove', onMove, { passive: true }); el.addEventListener('pointerleave', onLeave); el.addEventListener('pointercancel', onLeave);
    doc.addEventListener('visibilitychange', onVis);
    if (root.ResizeObserver) { self.ro = new root.ResizeObserver(() => { if (!self.alive) return; size(); if (self.st && fxKeyOf(self.st) !== self.fxKey) { buildParticles(self.st, palOf(self.st), lightOf(self.st.hour, self.st.wx, self.st.metaphor)); self.fxKey = fxKeyOf(self.st); } if (!self.raf) { try { render(); } catch (e) { fail(); } } }); self.ro.observe(el); }
    if (root.IntersectionObserver) { self.io = new root.IntersectionObserver((es) => { self.visible = es.some((x) => x.isIntersecting); if (self.visible) start(); else stop(); }); self.io.observe(el); }

    const api = {
      update(st) {
        if (!self.alive || !st) return;
        self.st = st;
        const k = keyOf(st);
        if (k !== self.key) { self.key = k; build(st); }
        else if (fxKeyOf(st) !== self.fxKey) { buildParticles(st, palOf(st), lightOf(st.hour, st.wx, st.metaphor)); self.fxKey = fxKeyOf(st); }
        if (!self.raf) { try { render(); } catch (e) { fail(); return; } }
        start();
      },
      pose(name) { if (!self.alive || !POSE_MS[name]) return; self.poseName = name; self.poseT = self.t; start(); },
      destroy() { if (self.alive) cleanup(true); },
      // Mesure (essais) : n images rendues d'affilée, attente de la carte graphique comprise → ms par image.
      bench(n) {
        if (!self.alive) return null;
        const gl = renderer.getContext(), k = Math.max(1, Math.min(240, +n || 60)), t0 = root.performance.now();
        for (let i = 0; i < k; i++) { self.t += 1 / 60; for (let j = 0; j < anims.length; j++) anims[j](self.t, 1 / 60); stepHero(self.t); stepClouds(self.t); stepParticles(self.t, 1 / 60); render(); }
        gl.finish(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return Math.round(((root.performance.now() - t0) / k) * 100) / 100;
      },
      stats() {
        let objects = 0; scene.traverse((x) => { if (x.isMesh || x.isPoints || x.isSprite) objects++; });
        return { objects, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, quality: QUALITY[self.perf.level].name, pixelRatio: self.pr, frameMs: Math.round(self.frameMs * 10) / 10, fps: Math.round(1000 / Math.max(1, self.frameMs)), frames: self.frames, decor: self.decor, alive: self.alive, running: !!self.raf, visible: self.visible };
      }
    };
    self.api = api; current = self;
    size(); placeCamera();
    api.update(state);
    return api;
  }

  LS.Scene3D = { supported, mount, logic, stats: () => (current && current.api ? current.api.stats() : null), bench: (n) => (current && current.api ? current.api.bench(n) : null) };
})(typeof window !== 'undefined' ? window : globalThis);

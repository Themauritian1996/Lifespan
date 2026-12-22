/* Lifespan — Le Voyage : le simulateur raconté comme un petit film peint (écran Simuler, emplacement « sim-voyage »).
   Une vie = une année de saisons. Deux silhouettes marchent côte à côte : en transparence, les habitudes d'aujourd'hui ;
   en couleur, celles du simulateur. Chaque réglage change le décor : air (tabac, pollution), vent (stress), fleurs (bonheur), amis (liens), allure (mouvement).
   Les âges viennent tels quels du moteur (E.evaluate) : âge attendu et années en bonne santé sont des moyennes, jamais des dates. */
(function (root) {
  const LS = (root.LS = root.LS || {}), APP = (LS.app = LS.app || {}), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const PXY = 0.17, PLAY_S = 26; // largeur d'une année (part de la hauteur) ; durée du film

  /* ---------- Logique pure (testée sous Node) ---------- */
  // État d'une personne à l'âge a : 'forme' avant la fin des années en bonne santé, 'doux' ensuite, 'repos' au-delà de l'âge attendu.
  const phaseAt = (a, p) => (a >= p.le ? 'repos' : a >= p.hale ? 'doux' : 'forme');
  function vitalityAt(a, p) { if (a < p.hale) return clamp(1 - Math.max(0, a - 45) * 0.006, 0.75, 1); return clamp(0.72 - 0.42 * ((a - p.hale) / Math.max(1, p.le - p.hale)), 0.3, 0.72); }
  function pathOf(ev, now) { const hale = clamp(+ev.haleTotal || now, now, 118), le = clamp(+ev.leTotal || now, now, 119); return { hale: Math.min(hale, le), le, gap: (+ev.riskAge || now) - (+ev.age || now) }; }
  // Ambiance du décor à partir des valeurs simulées ; toutes les sorties sont bornées, valeurs manquantes tolérées.
  function moodOf(q, ev) {
    const n = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d), v = q || {}, e = ev || {};
    return { veil: Math.round(clamp((v.smoke === 'current' ? 0.32 : 0) + (n(v.pm25, 8) - 8) * 0.012, 0, 0.5) * 100) / 100, wind: Math.round(clamp(0.35 + n(e.stress, 5) * 0.2, 0.35, 2.2) * 100) / 100, bloom: Math.round(clamp((n(e.happy, 6) - 3.5) / 3.2, 0.2, 1.6) * 4) / 4, friends: n(v.social, 5) >= 7 ? 2 : n(v.social, 5) >= 4 ? 1 : 0, run: n(v.mvpa, 0) >= 150 };
  }
  const rangeOf = (now, A, B) => ({ min: Math.floor(now), max: Math.max(Math.floor(now) + 2, Math.min(120, Math.ceil(Math.max(A.le, B.le)) + 3)) });
  LS.voyageLogic = { phaseAt, vitalityAt, pathOf, moodOf, rangeOf };
  if (!APP.slot || !root.document) return;

  const { esc } = APP, f1 = (x) => APP.f1(x), T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const still = () => !!(APP.reducedMotion && APP.reducedMotion());
  const PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor"/></svg>';
  let last = null, inst = null;

  function make(el, prof) {
    const A = LS.Anime; if (!A || !A.vista || !A.person || !last || last.prof.id !== prof.id) { el.innerHTML = ''; return null; }
    el.innerHTML = `<section class="tile vy" aria-label="Le Voyage">
      <div class="vy-stage"><canvas role="img"></canvas><div class="vy-film" hidden><div class="vy-main"></div><div class="vy-haze"></div><div class="vy-mini"><div class="vy-minifilm"></div><span>Aujourd'hui</span></div></div><div class="vy-cap"><b data-vy="age"></b><span data-vy="season"></span></div></div>
      <div class="vy-body">
        <div class="vy-ctl"><button type="button" class="vy-play" data-vy-play aria-label="Lancer le voyage">${PLAY}</button>
          <div class="vy-track"><div class="vy-lines" aria-hidden="true"><i class="a"><u></u></i><i class="b"><u></u></i></div><input type="range" step="0.1" aria-label="Âge dans le voyage"></div></div>
        <p class="vy-say" data-vy="say" aria-live="off"></p>
        <div class="vy-key"><span class="a"><i></i><span>Aujourd'hui</span><b data-vy="ka"></b></span><span class="b"><i></i><span>Simulé</span><b data-vy="kb"></b></span></div>
        <p class="vy-note">Trait plein : années en bonne santé. Trait clair : jusqu'à l'âge attendu. Ce sont des moyennes, pas des dates.</p>
      </div></section>`;
    const cv = el.querySelector('canvas'), g = cv.getContext('2d'), rg = el.querySelector('input'), out = (k) => el.querySelector(`[data-vy="${k}"]`), btn = el.querySelector('[data-vy-play]'), lines = [...el.querySelectorAll('.vy-lines i')];
    const now = last.evBase.age || 40, I = { alive: true, el, age: now, W: 0, H: 0, d: Math.min(2, root.devicePixelRatio || 1), V: {}, raf: 0, last: 0, t: 0, playing: false, moving: 0, phase: 0, cheer: -9, A: null, B: null, mood: null, base: null, haleB: null, vis: true, parts: [], bloomKey: null, note: null };
    const hero = () => { const p = APP.active && APP.active(); return (p && p.game && p.game.hero && LS.Hero && LS.Hero.clean(p.game.hero)) || (LS.Hero && LS.Hero.DEFAULT) || {}; };
    const uni = LS.sceneLogic ? LS.sceneLogic.normMetaphor(APP.universe ? APP.universe() : null) : 'classic', rank = (() => { try { return Math.floor((APP.rankInfo(prof.xp).index || 0) / 2); } catch (e) { return 1; } })();
    const TONE = { spring: 'dawn', summer: 'day', autumn: 'dusk', winter: 'night' }, NAMES = { spring: 'Le printemps', summer: "L'été", autumn: "L'automne", winter: "L'hiver" }, ORDER = ['spring', 'summer', 'autumn', 'winter'], EDGE = [36, 56, 74];
    function size() { const w = Math.max(240, Math.round(cv.parentNode.clientWidth || 340)), h = w < 480 ? Math.round(clamp(w * 0.74, 236, 290)) : w < 800 ? 320 : 380; if (w === I.W && h === I.H) return false; I.W = w; I.H = h; cv.width = Math.round(w * I.d); cv.height = Math.round(h * I.d); cv.style.height = h + 'px'; Object.values(I.V).forEach((v) => v.free()); I.V = {}; return true; }
    function vista(s) { if (!I.V[s]) I.V[s] = A.vista({ W: I.W, H: I.H, dpr: Math.min(I.d, 1.5), season: s, tone: TONE[s], metaphor: uni, rank, seed: 40 + ORDER.indexOf(s) * 9, bloom: I.mood.bloom, now: still() }); return I.V[s]; }
    // Plans rendus : la saison de l'âge choisi, au rythme de la personne simulée ; en médaillon, les habitudes d'aujourd'hui.
    // Retourne vrai si le film est affiché (le dessin s'arrête alors).
    const fm = { box: el.querySelector('.vy-film'), main: el.querySelector('.vy-main'), mini: el.querySelector('.vy-minifilm'), haze: el.querySelector('.vy-haze'), key: '', a: null, b: null, bad: false };
    const rate = (p) => { const ph = phaseAt(I.age, p); return ph === 'repos' ? 0.45 : ph === 'doux' ? 0.7 : p === I.B && I.mood.run && I.age < 66 ? 1.25 : 1; };
    function film() {
      const F = LS.Film, sn = A.seasonOfAge(I.age), p = F && !fm.bad ? F.pick('voyage/' + sn) : null; if (!p) { fm.box.hidden = true; [fm.a, fm.b].forEach((x) => x && x.destroy()); fm.a = fm.b = null; fm.key = ''; return false; }
      const fail = () => { fm.bad = true; film(); I.kick(); }; fm.box.hidden = false;
      if (fm.key !== sn) { const old = fm.a, n = F.mount(fm.main, p, { still: still(), onFail: fail }); if (!n) { fm.bad = true; return film(); } fm.a = n; if (old) { fm.main.appendChild(n.node); n.node.classList.add('in'); setTimeout(() => old.destroy(), 900); } if (fm.b) fm.b.destroy(); fm.b = null; fm.key = sn; }
      const two = !!last.changed.length; if (two && !fm.b) fm.b = F.mount(fm.mini, p, { still: still() }); if (!two && fm.b) { fm.b.destroy(); fm.b = null; } fm.box.querySelector('.vy-mini').hidden = !two;
      if (fm.a && 'playbackRate' in fm.a.node) fm.a.node.playbackRate = rate(I.B); if (fm.b) { if ('playbackRate' in fm.b.node) fm.b.node.playbackRate = rate(I.A); fm.b.node.style.filter = phaseAt(I.age, I.A) === 'forme' ? '' : 'saturate(0.55)'; }
      fm.haze.style.opacity = String(I.mood.veil * 1.3); return true;
    }
    // Texte de l'instant, sans jargon et sans jamais parler de mort
    function say() {
      const a = I.age, pa = phaseAt(a, I.A), pb = phaseAt(a, I.B), yrs = I.B.hale - I.A.hale, same = !last.changed.length;
      if (same) return pb === 'forme' ? 'Des années en bonne santé devant toi. Change une habitude plus bas et regarde le paysage répondre.' : pb === 'doux' ? 'Le pas ralentit un peu. Change une habitude plus bas pour prolonger la belle saison.' : "Le temps de souffler : c'est l'âge attendu, en moyenne. Beaucoup continuent la route.";
      if (pb === 'forme' && pa === 'forme') return yrs > 0.05 ? 'Les deux chemins avancent ensemble. Leur écart se creuse plus loin.' : 'Les deux chemins avancent ensemble.';
      if (pb === 'forme') return 'Avec ces changements, le pas reste vif ici. Avec les habitudes d\'aujourd\'hui, il a déjà ralenti.';
      if (pa === 'forme') return 'Avec ce scénario, le pas ralentit plus tôt. Essaie un autre réglage.';
      if (pb === 'repos' && pa === 'repos') return "Le temps de souffler : c'est l'âge attendu, en moyenne. Beaucoup continuent la route.";
      if (pa === 'repos') return 'Encore du chemin : ces années-là viennent de tes nouvelles habitudes.';
      return 'Le pas est plus doux, mais la route continue.';
    }
    function texts() {
      const y = Math.floor(I.age + 0.0001), s = A.seasonOfAge(I.age), sentence = T(say()); out('age').textContent = T(y + ' ans'); out('season').textContent = T(NAMES[s]); out('say').textContent = sentence; rg.value = String(I.age); rg.setAttribute('aria-valuetext', T(y + ' ans') + '. ' + sentence);
      I.film = film(); cv.style.visibility = I.film ? 'hidden' : ''; cv.setAttribute('aria-label', T(NAMES[s]) + ', ' + T(y + ' ans') + '. ' + sentence);
    }
    function ruler() {
      const r = I.R, pc = (x) => clamp(((x - r.min) / (r.max - r.min)) * 100, 0, 100); [I.A, I.B].forEach((p, i) => { lines[i].style.width = pc(p.le) + '%'; lines[i].firstChild.style.width = clamp((pc(p.hale) / Math.max(0.01, pc(p.le))) * 100, 0, 100) + '%'; });
      out('ka').textContent = T(f1(last.evBase.leTotal) + ' ans'); out('kb').textContent = T(f1(last.ev.leTotal) + ' ans');
    }
    I.sync = () => {
      const m = moodOf(last.q, last.ev), prev = I.B; I.A = pathOf(last.evBase, now); I.B = pathOf(last.ev, now); I.R = rangeOf(now, I.A, I.B); I.mood = m; rg.min = I.R.min; rg.max = I.R.max; I.age = clamp(I.age, now, I.R.max);
      el.querySelector('.vy').classList.toggle('same', !last.changed.length);
      if (I.bloomKey != null && I.bloomKey !== m.bloom) { clearTimeout(I.tm); I.tm = setTimeout(() => { if (!I.alive) return; Object.values(I.V).forEach((v) => v.free()); I.V = {}; I.kick(); }, 500); } I.bloomKey = m.bloom;
      // Le héros saute de joie quand un réglage ajoute des années en bonne santé
      if (prev && !still() && I.B.hale - prev.hale > 0.15) { I.cheer = I.t; I.note = { t: I.t, s: '+' + f1(I.B.hale - prev.hale) }; for (let i = 0; i < 16; i++) I.parts.push({ x: I.W * 0.5, y: I.H * 0.6, vx: (Math.random() - 0.5) * 170, vy: -50 - Math.random() * 110, l: 1.4 + Math.random() * 0.6, r: Math.random() * 6, c: ['#ffd3de', '#ffe08a', '#ffffff', '#a8dcc0'][i % 4] }); }
      ruler(); texts(); I.kick();
    };
    function sign(x, y, s, label, sim) { // petit panneau de bois
      const st = getComputedStyle(document.documentElement); g.strokeStyle = '#6d4a3b'; g.lineWidth = s * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 0.9); g.stroke(); g.font = '700 ' + Math.max(12, Math.round(s * 0.23)) + 'px ' + (st.getPropertyValue('--f-body') || 'sans-serif'); const w = g.measureText(label).width + s * 0.32; A.form(g, A.hex(sim ? '#f3cf7d' : '#e5dccb'), s * 0.6, () => g.roundRect(x - w / 2, y - s * 1.12, w, s * 0.42, s * 0.08)); g.fillStyle = '#4a3337'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x, y - s * 0.9); g.textAlign = 'start';
    }
    function friend(i) { return [{ skin: 3, hair: 'curly', hairColor: '#33241f', main: '#d98a3d', body: 'b' }, { skin: 0, hair: 'long', hairColor: '#a5502f', main: '#7d9b4e', body: 'a' }][i]; }
    function actors(V) {
      const { W, H, age, A: pa, B: pb, mood, t } = I, py = H * PXY, hh = H * 0.43, y = V.pathY + H * 0.012, cx = W * 0.5, same = !last.changed.length, X = (a) => cx + (a - age) * py * 1.0, stillN = still(), walking = I.moving > 0, h = hero();
      const signs = [[pa.hale, 'Pas plus doux', 0], [pa.le, 'Âge attendu', 0]]; if (!same) signs.push([pb.hale, 'Pas plus doux', 1], [pb.le, 'Âge attendu', 1]);
      signs.sort((a, b) => a[2] - b[2]).forEach(([a, l, k]) => { const x = X(a) + hh * 0.42; if (x > -80 && x < W + 80) sign(x, V.pathY - H * (k ? 0.03 : 0.045), H * (k ? 0.24 : 0.19), Math.round(a) + ' · ' + T(l), k || same); });
      const who = (p, ghost, dx) => {
        const ph = phaseAt(age, p), rest = ph === 'repos', x = rest ? X(p.le) + dx : cx + dx, vit = vitalityAt(age, p); if (x < -hh * 1.4 || x > W + hh) return;
        if (rest) { A.tree(g, x - hh * 0.32, V.pathY - H * 0.045, H * 0.6, (V.season === 'winter' ? ['#fff0f4', '#f1c3d3', '#b98aa6'] : V.S.leaf).map((c) => A.toned(c, V.T, 0.6)), 63, {}); if (!ghost) A.SPIRITS.slice(0, 4).forEach((id, i) => A.spirit(g, id, x + Math.cos(t * 0.3 + i * 1.6) * hh * 0.85, V.pathY - hh * (0.55 + 0.35 * Math.sin(t * 0.4 + i * 2)), H * 0.09, stillN ? 0 : t + i)); }
        g.save(); if (ghost) g.globalAlpha = 0.5; const cheer = !ghost && t - I.cheer < 1.1;
        A.person(g, { x, y: y - (ghost ? H * 0.02 : 0), h: hh * (ghost ? 0.96 : 1), t: t + (ghost ? 0.7 : 0), phase: I.phase * (ghost ? 1 : 1) + (ghost ? 0.9 : 0), pose: rest ? 'sit' : cheer ? 'cheer' : walking ? (!ghost && mood.run && ph === 'forme' && age < 66 ? 'run' : 'walk') : 'idle', hero: ghost ? Object.assign({}, h, { main: '#9fb0b8' }) : h, age, muscle: clamp((((ghost ? last.base : last.q) || {}).strength || 0) / 120, 0, 1) * (age < 60 ? 1 : 0.7) * 0.9, stoop: clamp((age + p.gap * 0.7 - 66) / 32, 0, 0.75) * (ph === 'forme' ? 0.55 : 1), build: 1 + clamp(((ghost ? I.bmiA : I.bmiB) - 22.5) / 22, -0.16, 0.5), vitality: vit, wind: mood.wind, metaphor: uni, still: stillN }); g.restore();
      };
      const nf = mood.friends; for (let i = nf - 1; i >= 0; i--) if (phaseAt(age, pb) !== 'repos') A.person(g, { x: cx - hh * (0.62 + i * 0.52) - (same ? 0 : hh * 0.1), y: y - H * 0.016, h: hh * (0.95 - i * 0.03), t: t + 1 + i, phase: I.phase + 1.2 + i, pose: walking ? 'walk' : 'idle', hero: friend(i), age: age - 3 + i * 5, stoop: clamp((age - 70) / 34, 0, 0.6), wind: mood.wind, metaphor: 'plain', still: stillN });
      if (!same) who(pa, true, -hh * (nf ? 0.34 : 0.5)); who(pb, false, same ? 0 : hh * 0.12);
      if (I.note && t - I.note.t < 2.2) { const k = (t - I.note.t) / 2.2, s0 = I.note.s + ' ' + T('an(s) en santé'), s = LS.i18n && LS.i18n.plural ? LS.i18n.plural(s0) : s0; g.save(); g.globalAlpha = clamp((1 - k) * 2, 0, 1); g.font = '700 15px ' + getComputedStyle(document.documentElement).getPropertyValue('--f-body'); g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#fffdf6'; const yy = V.pathY - hh * 1.12 - k * 18; g.strokeText(s, cx, yy); g.fillStyle = '#2f7048'; g.fillText(s, cx, yy); g.restore(); }
    }
    const buf = document.createElement('canvas');
    function draw(dt) {
      if (!I.B || !I.W) return; const { W, H, d, age, t, mood } = I, k = ORDER.indexOf(A.seasonOfAge(age)), cam = (age - now) * H * PXY; let to = -1, mixK = 0;
      EDGE.forEach((e, i) => { const u = (age - (e - 1.6)) / 3.2; if (u > 0 && u < 1) { to = i + 1; mixK = u; } }); const from = to >= 0 ? to - 1 : k, sun = { x: clamp(0.14 + ((age - 18) / 80) * 0.7, 0.12, 0.88), y: 0.2 + Math.pow(Math.abs((age - 50) / 50), 2) * 0.12 };
      const one = (G2, s) => { const V = vista(ORDER[s]); if (!V.ready) { V.step(); V.step(); } V.draw(G2, { cam, t, wind: mood.wind, veil: mood.veil, sun: Object.assign({ moon: ORDER[s] === 'winter' }, sun), actors: G2 === g ? () => actors(V) : null }); return V; };
      g.setTransform(d, 0, 0, d, 0, 0); const V = one(g, from);
      if (to >= 0) { if (buf.width !== cv.width || buf.height !== cv.height) { buf.width = cv.width; buf.height = cv.height; } const b = buf.getContext('2d'); b.setTransform(d, 0, 0, d, 0, 0); const V2 = one(b, to); g.save(); g.globalAlpha = V2.ready ? mixK : 0; g.drawImage(buf, 0, 0, W, H); g.restore(); actors(V); }
      else if (I.playing && V.ready && from < 3 && EDGE[from] - age < 9) { const n = vista(ORDER[from + 1]); if (!n.ready) n.step(); } // peint la saison suivante d'avance
      if (LS.SceneAnime && !still()) { const sn = ORDER[to >= 0 && mixK > 0.5 ? to : from]; if (I.mk !== sn) { I.mk = sn; I.motes = []; for (let i = 0; i < (sn === 'winter' ? 20 : 13); i++) I.motes.push({ x: Math.random() * W, y: Math.random() * H * 0.9, vx: -10 - mood.wind * 12, vy: sn === 'summer' ? -2 : 12, r: 0, vr: 1, p: Math.random() * 6, s: sn === 'winter' ? 2 : 3.4 }); } LS.SceneAnime.motes(g, I.motes, W, H, t, dt, { spring: 'petals', summer: 'bubbles', autumn: 'dust', winter: 'stars' }[sn], V.T); }
      I.parts = I.parts.filter((p) => (p.l -= dt) > 0); I.parts.forEach((p) => { p.vy += 130 * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.save(); g.globalAlpha = clamp(p.l, 0, 1); g.translate(p.x, p.y); g.rotate(p.r + t * 3); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, 4.6, 2.6, 0, 0, 7); g.fill(); g.restore(); });
    }
    function loop(n) {
      I.raf = 0; if (!I.alive) return; if (!el.isConnected) { I.destroy(); return; } const dt = I.last ? Math.min(0.05, (n - I.last) / 1000) : 0.016; I.last = n; I.t += dt;
      if (I.playing) { I.age += (dt * Math.max(8, I.R.max - now)) / PLAY_S; I.moving = 0.3; if (I.age >= I.R.max) { I.age = I.R.max; I.play(false); } if (Math.floor(I.age * 4) !== I.lt) { I.lt = Math.floor(I.age * 4); texts(); } }
      if (I.moving > 0) { I.moving -= dt; const hh = I.H * 0.43, v = I.playing ? (Math.max(8, I.R.max - now) / PLAY_S) * I.H * PXY : I.H * 0.35; I.phase += ((v * dt) / (hh * 0.4)) * Math.PI; }
      try { if (!I.film) draw(dt); } catch (e) { console.error('voyage', e); I.destroy(); el.innerHTML = ''; return; } if (I.vis && !document.hidden && (!I.film || I.playing)) I.raf = requestAnimationFrame(loop); else I.last = 0;
    }
    I.kick = () => { if (!I.alive) return; if (still()) { I.t = 1.4; if (!I.film) draw(0); return; } if (I.film && !I.playing) return; if (!I.raf && I.vis && !document.hidden) { I.last = 0; I.raf = requestAnimationFrame(loop); } };
    I.play = (on) => { I.playing = on; if (on) I.last = 0; btn.innerHTML = on ? PAUSE : PLAY; btn.setAttribute('aria-label', T(on ? 'Mettre en pause' : 'Lancer le voyage')); btn.classList.toggle('on', on); if (on) I.kick(); else texts(); };
    I.destroy = () => { I.alive = false; [fm.a, fm.b].forEach((x) => x && x.destroy()); clearTimeout(I.tm); if (I.raf) cancelAnimationFrame(I.raf); ro.disconnect(); if (io) io.disconnect(); document.removeEventListener('visibilitychange', I.kick); Object.values(I.V).forEach((v) => v.free()); if (inst === I) inst = null; };
    const bmi = (v) => { const p = v || {}; return p.weight && p.height ? p.weight / Math.pow(p.height / 100, 2) : 23; }; const sync0 = I.sync; I.sync = () => { I.bmiA = bmi(last.base); I.bmiB = bmi(last.q); sync0(); };
    btn.addEventListener('click', () => { if (still()) { I.age = I.age >= I.R.max - 0.2 ? now : Math.min(I.R.max, (Math.floor(I.age / 5) + 1) * 5); texts(); I.kick(); return; } if (!I.playing && I.age >= I.R.max - 0.2) I.age = now; I.play(!I.playing); });
    rg.addEventListener('input', () => { const a = parseFloat(rg.value) || now; I.play(false); I.age = clamp(a, now, I.R.max); I.moving = 0.35; texts(); I.kick(); });
    const ro = new ResizeObserver(() => { if (I.alive && size()) I.kick(); }); let io = null; if (root.IntersectionObserver) { io = new IntersectionObserver((e) => { I.vis = e[e.length - 1].isIntersecting; if (I.vis) I.kick(); }); io.observe(cv); } document.addEventListener('visibilitychange', I.kick);
    size(); I.sync(); ro.observe(cv.parentNode); return I;
  }
  APP.on('sim', (d) => { last = d; if (inst && inst.alive) inst.sync(); });
  let keep = null;
  APP.slot('sim-voyage', (el, prof) => { if (inst) { keep = { id: prof.id, age: inst.age }; inst.destroy(); } try { inst = make(el, prof); if (inst && keep && keep.id === prof.id) { inst.age = keep.age; inst.sync(); } } catch (e) { console.error('voyage', e); el.innerHTML = ''; } });
  APP.voyage = { get state() { return inst; } };
})(typeof window !== 'undefined' ? window : globalThis);

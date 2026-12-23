/* Lifespan — suivi des objectifs, partie pure (LS.Suivi) : gestes par jour et par section, mois, séries, semaines, jours de semaine.
   Lit seulement ce qui existe déjà (LS.Quest.gestures) ; n'écrit rien. Testé dans tests/suivi.test.mjs. */
(function (root) {
  const LS = (root.LS = root.LS || {}), own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
  // vars : variables du modèle qui vont avec la section (modifier, simuler)
  const SECTIONS = [
    { id: 'bouger', name: 'Bouger', scene: 'marche', scenes: ['marche', 'course', 'velo', 'etirement'], vars: ['mvpa', 'steps', 'sitting', 'vo2max'] },
    { id: 'force', name: 'Se renforcer', scene: 'force', scenes: ['force'], vars: ['strength', 'grip'] },
    { id: 'manger', name: 'Bien manger', scene: 'legumes', scenes: ['repas', 'legumes', 'eau'], vars: ['fv', 'wg', 'ssb', 'upf', 'meat', 'weight'] },
    { id: 'dormir', name: 'Dormir', scene: 'sommeil', scenes: ['sommeil', 'ecran'], vars: ['sleep', 'insomnia'] },
    { id: 'calme', name: 'Calme', scene: 'calme', scenes: ['calme', 'nature', 'journal'], vars: ['stress', 'meditation', 'nature'] },
    { id: 'liens', name: 'Liens', scene: 'ami', scenes: ['ami'], vars: ['lonely', 'social'] },
    { id: 'sante', name: 'Santé', scene: 'tension', scenes: ['tabac', 'tension'], vars: ['smoke', 'alcohol', 'sbp', 'ldl'] }
  ], BY = {}; SECTIONS.forEach((s) => s.scenes.forEach((x) => { BY[x] = s.id; }));
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), noon = (k) => new Date(k + 'T12:00:00');
  const shift = (k, n) => { const d = noon(k); d.setDate(d.getDate() + n); return dk(d); }, dow = (k) => (noon(k).getDay() + 6) % 7, isDay = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k);
  const sectionOf = (scene) => (own(BY, scene) ? BY[scene] : 'bouger');
  // Titres connus : quêtes, missions et objectifs du jour ; un ancien objectif disparu garde le nom de sa scène
  function names(prof, items) {
    const m = {}; (Array.isArray(prof.quests) ? prof.quests : []).forEach((q) => { if (q) m['q:' + q.id] = q.title; });
    const c = prof.game && prof.game.missions && prof.game.missions.custom; (Array.isArray(c) ? c : []).forEach((x) => { if (x) m['m:' + x.id] = x.title; });
    (items || []).forEach((i) => { if (i && i.key) m[i.key] = i.label; }); return m;
  }
  // { jour: [{ key, grade, scene, sec, label }] }
  function log(prof, items) {
    const Q = LS.Quest, S = LS.Scenes, out = {}, nm = names(prof, items), memo = {}; if (!Q || !S || !prof) return out;
    Q.gestureDays(prof).forEach((d) => {
      const g = Q.gestures(prof, d), l = Object.keys(g).map((k) => {
        if (!own(memo, k)) { const label = own(nm, k) ? nm[k] : '', scene = S.of(prof, { key: k, label, varId: k.replace(/^(m:p:|lv:)/, '') }); memo[k] = { key: k, scene, sec: sectionOf(scene), label: label || (S.get(scene) || {}).name || '' }; }
        return Object.assign({ grade: g[k] }, memo[k]);
      }); if (l.length) out[d] = l;
    }); return out;
  }
  const only = (L, sec) => { if (!sec || sec === 'tout') return L; const o = {}; Object.keys(L).forEach((d) => { const l = L[d].filter((x) => x.sec === sec); if (l.length) o[d] = l; }); return o; };
  // Semaines du mois, du lundi au dimanche ; out = jour d'un autre mois
  function month(y, m) { const f = dk(new Date(y, m, 1, 12)), n = new Date(y, m + 1, 0).getDate(), a = shift(f, -dow(f)), w = Math.ceil((dow(f) + n) / 7); return Array.from({ length: w * 7 }, (_, i) => { const d = shift(a, i); return { d, n: +d.slice(8), out: +d.slice(5, 7) !== m + 1 }; }); }
  // Série : jours d'affilée ; un jour gelé ne casse rien ; aujourd'hui encore vide non plus
  function streaks(L, today, frozen) {
    const f = frozen || {}, has = (d) => own(L, d); let now = 0, d = has(today) ? today : shift(today, -1); while (has(d) || own(f, d)) { if (has(d)) now++; d = shift(d, -1); }
    let best = 0, run = 0, prev = ''; Object.keys(L).filter(isDay).sort().forEach((k) => { let gap = prev ? shift(prev, 1) : k; while (prev && gap < k && own(f, gap)) gap = shift(gap, 1); run = gap === k ? run + 1 : 1; best = Math.max(best, run); prev = k; }); return { now, best: Math.max(best, now) };
  }
  function stats(L, today, y, m, frozen) {
    const pre = (yy, mm) => dk(new Date(yy, mm, 1, 12)).slice(0, 7), of = (p, max) => Object.keys(L).filter((d) => d.startsWith(p) && (!max || +d.slice(8) <= max)), cur = pre(y, m), here = today.startsWith(cur), a = of(cur), sum = (l) => l.reduce((s, d) => s + L[d].length, 0);
    const before = of(pre(y, m - 1), here ? +today.slice(8) : 0), wd = Array(7).fill(0), seen = Array(7).fill(0); const start = Object.keys(L).sort()[0] || today; for (let i = 0; i < 84; i++) { const d = shift(today, -i); if (d < start) break; seen[dow(d)]++; if (own(L, d)) wd[dow(d)]++; }
    const mon = shift(today, -dow(today)), weeks = Array.from({ length: 12 }, (_, i) => { const s = shift(mon, -7 * (11 - i)); let n = 0; for (let j = 0; j < 7; j++) { const d = shift(s, j); if (own(L, d)) n += L[d].length; } return { d: s, n }; });
    return { active: a.length, days: here ? +today.slice(8) : new Date(y, m + 1, 0).getDate(), total: sum(a), before: sum(before), weekday: wd.map((n, i) => (seen[i] ? n / seen[i] : 0)), weeks, streak: streaks(L, today, frozen) };
  }
  // Objectifs de la section, les plus tenus d'abord, sur les 30 derniers jours
  function goals(L, today) { const from = shift(today, -29), m = {}; Object.keys(L).forEach((d) => { if (d < from || d > today) return; L[d].forEach((x) => { const o = m[x.key] || (m[x.key] = { key: x.key, label: x.label, scene: x.scene, full: 0, part: 0 }); if (x.grade === 3) o.full++; else o.part++; }); }); return Object.values(m).sort((a, b) => b.full + b.part / 2 - a.full - a.part / 2); }
  LS.Suivi = { SECTIONS, sectionOf, log, only, month, streaks, stats, goals, shift, dow };
})(typeof window !== 'undefined' ? window : globalThis);

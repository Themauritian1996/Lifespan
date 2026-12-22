/* Lifespan — graphiques SVG légers (courbes temporelles, survie, anneaux, courbes dose-réponse). */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function niceTicks(min, max, n) {
    const span = max - min || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || 10 * mag;
    const out = [];
    for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }
  const MONTHS = LS.i18n && LS.i18n.lang === 'en' ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const fmtDate = (d) => MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  const fmtDateShort = (d) => MONTHS[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
  let uid = 0;

  /* Tracé lissé monotone (Fritsch–Carlson) : la courbe passe par les points sans jamais les dépasser. */
  function smooth(pts) {
    const n = pts.length, f = (v) => v.toFixed(1);
    if (!n) return '';
    let d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    const dx = [], sl = [], t = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; sl[i] = dx[i] ? (pts[i + 1][1] - pts[i][1]) / dx[i] : 0; }
    for (let i = 0; i < n; i++) {
      const a = sl[i - 1], b = sl[i];
      if (a === undefined) t[i] = b || 0;
      else if (b === undefined) t[i] = a;
      else if (a * b <= 0) t[i] = 0;
      else { const w1 = 2 * dx[i] + dx[i - 1], w2 = dx[i] + 2 * dx[i - 1]; t[i] = (w1 + w2) / (w1 / a + w2 / b); }
    }
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      d += 'C' + f(pts[i][0] + h) + ' ' + f(pts[i][1] + t[i] * h) + ' ' + f(pts[i + 1][0] - h) + ' ' + f(pts[i + 1][1] - t[i + 1] * h) + ' ' + f(pts[i + 1][0]) + ' ' + f(pts[i + 1][1]);
    }
    return d;
  }
  // Aire sous une courbe : dégradé qui s'efface vers la base.
  function areaSvg(pts, color, base) {
    if (pts.length < 2) return '';
    const id = 'ch-a' + (++uid);
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${color};stop-opacity:.24"/><stop offset="1" style="stop-color:${color};stop-opacity:.02"/></linearGradient></defs>` +
      `<path class="ch-area" d="${smooth(pts)}L${pts[pts.length - 1][0].toFixed(1)} ${base.toFixed(1)}L${pts[0][0].toFixed(1)} ${base.toFixed(1)}Z" fill="url(#${id})"/>`;
  }

  /* Courbes : cfg = { series:[{label, color, dash, dots, points:[{x,y}]}], xType:'time'|'num', yFmt, xFmt, marker:{x,label}, height } */
  function line(el, cfg) {
    const draw = () => {
      const W = Math.max(280, el.clientWidth || 600), H = cfg.height || 260;
      const narrow = W < 560;
      const m = { l: 36, r: cfg.noDirect ? 12 : narrow ? 46 : 100, t: cfg.marker ? 26 : 12, b: 28 };
      const all = cfg.series.flatMap((s) => s.points);
      if (!all.length) { el.innerHTML = '<p class="muted small">Pas encore de données.</p>'; return; }
      const X = (p) => (cfg.xType === 'time' ? +p.x : p.x);
      let x0 = Math.min(...all.map(X)), x1 = Math.max(...all.map(X));
      if (cfg.marker) { x0 = Math.min(x0, +cfg.marker.x); x1 = Math.max(x1, +cfg.marker.x); }
      if (x0 === x1) x1 = x0 + 1;
      let y0 = cfg.yMin != null ? cfg.yMin : Math.min(...all.map((p) => p.y)), y1 = cfg.yMax != null ? cfg.yMax : Math.max(...all.map((p) => p.y));
      const pad = (y1 - y0) * 0.12 || 1; if (cfg.yMin == null) y0 -= pad; if (cfg.yMax == null) y1 += pad;
      const sx = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
      const sy = (v) => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
      const yt = niceTicks(y0, y1, 3);
      const yFmt = cfg.yFmt || ((v) => v.toFixed(0));
      let xt;
      if (cfg.xType === 'time') {
        const spanM = (x1 - x0) / (30.44 * 864e5), every = spanM > 60 ? 12 : spanM > 24 ? 6 : spanM > 8 ? 3 : 1;
        xt = []; const d = new Date(x0); d.setDate(1); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() + 1);
        while (+d <= x1) { if (d.getMonth() % every === 0 || every === 1) xt.push(+d); d.setMonth(d.getMonth() + 1); }
        const maxT = Math.max(2, Math.floor((W - m.l - m.r) / 90));
        while (xt.length > maxT) xt = xt.filter((_, i) => i % 2 === 0);
      } else xt = niceTicks(x0, x1, narrow ? 4 : 6);
      const xFmt = cfg.xFmt || (cfg.xType === 'time' ? (v) => fmtDateShort(new Date(v)) : (v) => v.toFixed(0));
      let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.aria || '')}">`;
      s += '<g class="axis">';
      yt.forEach((v) => { s += `<line class="grid-line" x1="${m.l}" x2="${W - m.r}" y1="${sy(v)}" y2="${sy(v)}"/><text x="${m.l - 8}" y="${sy(v) + 3.5}" text-anchor="end">${esc(yFmt(v))}</text>`; });
      xt.forEach((v) => { s += `<text x="${sx(v)}" y="${H - 8}" text-anchor="middle">${esc(xFmt(v))}</text>`; });
      s += '</g>';
      if (cfg.marker) {
        const mx = sx(+cfg.marker.x), anchor = mx < m.l + 45 ? 'start' : mx > W - m.r - 45 ? 'end' : 'middle';
        s += `<line class="today" x1="${mx}" x2="${mx}" y1="${m.t - 6}" y2="${H - m.b}"/><text class="lbl today-lbl" x="${mx}" y="${m.t - 12}" text-anchor="${anchor}">${esc(cfg.marker.label || '')}</text>`;
      }
      if (cfg.band) {
        const b = cfg.band.points;
        if (b.length > 1) {
          const up = b.map((p) => `${sx(X(p))},${sy(p.hi)}`).join(' '), dn = b.slice().reverse().map((p) => `${sx(X(p))},${sy(p.lo)}`).join(' ');
          s += `<polygon points="${up} ${dn}" style="fill:${cfg.band.color};opacity:.12"/>`;
        }
      }
      const labels = [];
      const xy = (se) => se.points.map((p) => [sx(X(p)), sy(p.y)]);
      // Série principale : celle qui demande une aire, sinon la dernière en trait plein.
      const main = cfg.series.find((se) => se.area && se.points.length > 1) || cfg.series.slice().reverse().find((se) => !se.dash && se.points.length > 1);
      if (main) s += areaSvg(xy(main), main.color, H - m.b);
      cfg.series.forEach((se) => {
        if (!se.points.length) return;
        s += `<path class="ch-line" d="${smooth(xy(se))}" fill="none" style="stroke:${se.color}" stroke-width="${se.dash ? 2.2 : 3}" stroke-linejoin="round" stroke-linecap="round" ${se.dash ? 'stroke-dasharray="2 7"' : ''}/>`;
        if (se.dots) se.points.forEach((p) => { s += `<circle cx="${sx(X(p))}" cy="${sy(p.y)}" r="3.5" style="fill:${se.color};stroke:var(--surface)" stroke-width="2"/>`; });
        const last = se.points[se.points.length - 1];
        s += `<circle cx="${sx(X(last))}" cy="${sy(last.y)}" r="5" style="fill:${se.color};stroke:var(--surface)" stroke-width="2.5"/>`;
        if (!cfg.noDirect && X(last) >= x1 - (x1 - x0) * 0.02) labels.push({ y: sy(last.y), x: sx(X(last)), text: se.label, val: yFmt(last.y) });
      });
      // Étiquettes de bout de série : écartées pour ne jamais se chevaucher, gardées dans le cadre.
      const gap = narrow ? 16 : 30;
      labels.sort((a, b) => a.y - b.y);
      for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < gap) labels[i].y = labels[i - 1].y + gap;
      for (let i = labels.length - 1, max = H - m.b - (narrow ? 2 : 12); i >= 0; i--, max -= gap) if (labels[i].y > max) labels[i].y = max;
      labels.forEach((l) => {
        const x = W - m.r + 10;
        s += narrow ? `<text class="lbl val" x="${x}" y="${l.y + 4}">${esc(l.val)}</text>`
          : `<text class="lbl" x="${x}" y="${l.y - 2}">${esc(l.text)}</text><text class="lbl val" x="${x}" y="${l.y + 13}">${esc(l.val)}</text>`;
      });
      s += `<line class="xh" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" style="stroke:var(--line-strong)" stroke-width="1.5" visibility="hidden"/><g class="xd"></g>`;
      s += `<rect class="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent"/>`;
      s += '</svg>';
      el.innerHTML = s + '<div class="tooltip" hidden></div>';
      const svg = el.querySelector('svg'), tip = el.querySelector('.tooltip'), xh = el.querySelector('.xh');
      const hit = el.querySelector('.hit');
      const xd = el.querySelector('.xd');
      const hide = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); if (xd) xd.innerHTML = ''; };
      let away = null;
      const at = (se, xv) => {
        const p = se.points; if (!p.length) return null;
        if (xv <= X(p[0])) return X(p[0]) - xv < (x1 - x0) * 0.03 ? p[0].y : null;
        if (xv >= X(p[p.length - 1])) return xv - X(p[p.length - 1]) < (x1 - x0) * 0.03 ? p[p.length - 1].y : null;
        for (let i = 1; i < p.length; i++) if (xv <= X(p[i])) { const t = (xv - X(p[i - 1])) / (X(p[i]) - X(p[i - 1])); return p[i - 1].y + t * (p[i].y - p[i - 1].y); }
        return null;
      };
      // Alternative texte du graphique (lecteurs d'écran, clavier) : tableau masqué visuellement, une ligne par graduation.
      const yTipF = cfg.yTip || yFmt;
      el.insertAdjacentHTML('beforeend', '<table class="sr-only"><caption>' + esc(cfg.aria || '') + '</caption><thead><tr><th scope="col"></th>' + cfg.series.map((se) => '<th scope="col">' + esc(se.label) + '</th>').join('') + '</tr></thead><tbody>' +
        xt.map((v) => '<tr><th scope="row">' + esc(xFmt(v)) + '</th>' + cfg.series.map((se) => { const y = at(se, v); return '<td>' + (y == null ? '—' : esc(yTipF(y))) + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table>');
      const move = (ev) => {
        const r = svg.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width) * W;
        const xv = x0 + ((px - m.l) / (W - m.l - m.r)) * (x1 - x0);
        const rows = cfg.series.map((se) => ({ se, v: at(se, xv) })).filter((o) => o.v != null);
        if (!rows.length) { hide(); return; }
        xh.setAttribute('x1', px); xh.setAttribute('x2', px); xh.setAttribute('visibility', 'visible');
        if (xd) xd.innerHTML = rows.map((o) => `<circle cx="${px}" cy="${sy(o.v)}" r="5" style="fill:var(--surface);stroke:${o.se.color}" stroke-width="3"/>`).join('');
        // Au toucher, l'infobulle reste affichée jusqu'à un toucher ailleurs.
        if (ev.pointerType === 'touch' && !away && root.document && root.document.addEventListener) {
          away = (e) => { if (e.target !== hit) { hide(); root.document.removeEventListener('pointerdown', away); away = null; } };
          root.document.addEventListener('pointerdown', away);
        }
        tip.hidden = false;
        tip.innerHTML = `<div class="t">${esc(cfg.xType === 'time' ? fmtDate(new Date(xv)) : (cfg.xTip || xFmt)(xv))}</div>` + rows.map((o) => `<div class="r"><span><i class="sw" style="background:${o.se.color}"></i>${esc(o.se.label)}</span> <b>${esc((cfg.yTip || yFmt)(o.v))}</b></div>`).join('');
        const left = (px / W) * r.width;
        tip.style.left = Math.max(80, Math.min(r.width - 80, left)) + 'px';
        tip.style.top = Math.max(56, (Math.min(...rows.map((o) => sy(o.v))) / H) * r.height) + 'px';
      };
      hit.addEventListener('pointermove', move);
      hit.addEventListener('pointerdown', move);
      hit.addEventListener('pointerleave', (ev) => { if (!ev || ev.pointerType !== 'touch') hide(); });
    };
    draw();
    el._draw = draw; // toujours la dernière configuration, même après une rotation
    if (!el._ro) { el._ro = new ResizeObserver(() => { if (el.clientWidth !== el._w) { el._w = el.clientWidth; el._draw(); } }); el._ro.observe(el); }
    el._w = el.clientWidth;
  }

  /* Anneau plein à bouts ronds : frac 0–1, piste douce, repère facultatif */
  function ring(frac, opts) {
    opts = opts || {};
    const R = 43, color = opts.color || 'var(--text)', f = Math.max(0, Math.min(1, +frac || 0));
    let s = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ring-track" cx="50" cy="50" r="${R}" fill="none" style="stroke:var(--surface-3)" stroke-width="10"/>`;
    if (f > 0.004) s += `<circle class="ring-arc" cx="50" cy="50" r="${R}" fill="none" pathLength="100" style="stroke:${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(f * 100).toFixed(2)} 100" transform="rotate(-90 50 50)"/>`;
    if (opts.marker != null) {
      const a = opts.marker * Math.PI * 2 - Math.PI / 2;
      s += `<circle class="ring-marker" cx="${(50 + Math.cos(a) * R).toFixed(2)}" cy="${(50 + Math.sin(a) * R).toFixed(2)}" r="5.5" style="fill:var(--surface);stroke:var(--accent)" stroke-width="3"/>`;
    }
    return s + '</svg>';
  }

  /* Courbe dose-réponse (mortalité) d'une variable, avec marqueur de la valeur du profil */
  function doseCurve(v, profile, outcome) {
    outcome = outcome || 'm';
    if (!v.lhr || v.kind) return '';
    const W = 340, H = 110, m = { l: 34, r: 10, t: 10, b: 22 };
    const lo = v.min, hi = v.max, N = 60, pts = [];
    for (let i = 0; i <= N; i++) {
      const x = lo + ((hi - lo) * i) / N;
      const p = Object.assign({}, profile, { [v.id]: x });
      if (v.id === 'hba1c') { p.hba1c = x; }
      let y;
      try { y = Math.exp(v.lhr(x, p)[outcome] || 0); } catch (e) { y = 1; }
      pts.push([x, y]);
    }
    let y0 = Math.min(0.5, ...pts.map((p) => p[1])), y1 = Math.max(1.5, ...pts.map((p) => p[1]));
    y0 = Math.max(0.2, Math.floor(y0 * 10) / 10); y1 = Math.min(4, Math.ceil(y1 * 10) / 10);
    const sx = (x) => m.l + ((x - lo) / (hi - lo)) * (W - m.l - m.r);
    const sy = (y) => m.t + (1 - (Math.log(Math.min(Math.max(y, y0), y1)) - Math.log(y0)) / (Math.log(y1) - Math.log(y0))) * (H - m.t - m.b);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe dose-réponse : ${esc(v.label)}"><g class="axis">`;
    [...new Set([y0, 1, y1])].filter((t) => t === 1 || Math.abs(Math.log(t)) > 0.12).forEach((t) => { s += `<line class="grid-line" x1="${m.l}" x2="${W - m.r}" y1="${sy(t)}" y2="${sy(t)}" ${t === 1 ? 'style="stroke:var(--line-strong)"' : ''}/><text x="${m.l - 6}" y="${sy(t) + 3.5}" text-anchor="end">${t.toFixed(t === 1 ? 1 : 2).replace('.', ',')}</text>`; });
    niceTicks(lo, hi, 4).forEach((t) => { s += `<text x="${sx(t)}" y="${H - 6}" text-anchor="middle">${t}</text>`; });
    s += '</g>';
    const xyd = pts.map((p) => [sx(p[0]), sy(p[1])]);
    s += areaSvg(xyd, 'var(--accent)', H - m.b) + `<path class="ch-line" d="${smooth(xyd)}" fill="none" style="stroke:var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    const val = profile[v.id];
    if (val != null && typeof val === 'number') {
      const yv = Math.exp(v.lhr(val, profile)[outcome] || 0);
      s += `<circle cx="${sx(Math.min(hi, Math.max(lo, val)))}" cy="${sy(yv)}" r="6" style="fill:var(--surface);stroke:var(--text)" stroke-width="3"/>`;
    }
    return s + '</svg>';
  }

  LS.charts = { line, ring, doseCurve, fmtDate, fmtDateShort, niceTicks, esc };
})(window);

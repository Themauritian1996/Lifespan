/* Lifespan — monstres et héros vivants : une image peinte, déformée en direct (WebGL) par des « os » doux.
   Rien ne tourne au repos : l'image est fixe, le calcul ne part que pour une réaction, puis s'arrête.
   LS.Puppet.has(id) ; LS.Puppet.mount(el, id, { ratio, still, onReady, onFail }) → { node, hit(force), poke(), set(ratio), busy(), destroy() } ou null.
   Les fiches (mesures et mouvements propres à chacun) sont dans puppet-rigs.js. */
(function (root) {
  const LS = (root.LS = root.LS || {}), W = 1280, H = 720, NB = 8, NL = 6, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const RIGS = {}, has = (id) => Object.prototype.hasOwnProperty.call(RIGS, id), DUR = { hit: 3.1, poke: 2.9, vigueur: 1.5, force: 1.5, vitalite: 1.5, esprit: 1.5, calme: 1.5, lien: 1.5 };
  // Courbes utiles aux fiches : ressort amorti, cloche entre deux instants, départ et arrivée doux
  const M = { spring: (t, d, w) => (t <= 0 ? 0 : Math.exp(-d * t) * Math.cos(w * t)), wob: (t, d, w) => (t <= 0 ? 0 : Math.exp(-d * t) * Math.sin(w * t)), bell: (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI)), ease: (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, clamp };
  // Coup : montée très courte, puis ressort. Même forme pour tous, réglée par chaque fiche.
  M.kick = (t, d, w, up) => { const u = up || 0.05; return t <= 0 ? 0 : t < u ? t / u : M.spring(t - u, d, w); };
  const blank = () => ({ x: 0, y: 0, s: 1, b: 0, hx: 0, hy: 0, hr: 0, lid: 0, lid2: null, jaw: 0, flash: 0, fl: -1, B: {}, wx: 0, wy: 0, wp: 0, L: [] });
  const bone = (p, n) => p.B[n] || (p.B[n] = { x: 0, y: 0, r: 0, sx: 1, sy: 1 });
  function weak(p, R, k) { if (R.weak && k > 0) R.weak(p, k, (n) => bone(p, n)); return p; }
  const level = (r) => 1 - clamp(r == null ? 1 : +r || 0, 0, 1);
  function rest(id, ratio) { return weak(blank(), RIGS[id], level(ratio)); }
  function pose(id, kind, t, ratio, force, from) {
    const R = RIGS[id]; if (!kind || t >= DUR[kind]) return rest(id, ratio);
    const k1 = level(ratio), k0 = level(from == null ? ratio : from), p = weak(blank(), R, k0 + (k1 - k0) * M.ease((t - 0.25) / 1.1)), f = clamp(force == null ? 1 : force, 0.3, 1), out = 1 - M.ease((t - DUR[kind] + (DUR[kind] < 2 ? 0.35 : 0.7)) / (DUR[kind] < 2 ? 0.35 : 0.7));
    const L0 = p.L.slice(); R[kind](p, t, f, out, (n) => bone(p, n), M); const back = M.ease((t - DUR[kind] + 0.4) / 0.4); // les lueurs reviennent en douceur à celles du repos
    for (let i = 0; i < NL; i++) if (p.L[i] || L0[i]) p.L[i] = (p.L[i] || 0) + ((L0[i] || 0) - (p.L[i] || 0)) * back; if (kind === 'hit') { p.flash = Math.max(p.flash, 1 - t / 0.13); p.fl = t; } return p;
  }

  /* ---------- WebGL ---------- */
  const VS = `attribute vec2 a;uniform vec4 B;uniform vec4 R;uniform vec3 D;uniform vec2 F;uniform vec2 N;uniform vec4 U;uniform vec4 Z[${NB}];uniform vec4 V[${NB}];uniform vec4 O[${NB}];uniform vec4 WZ;uniform vec4 WV;varying vec2 p;
    float zone(vec2 q,vec4 z){return 1.0-smoothstep(0.5,1.0,length((q-z.xy)/z.zw));}
    void main(){p=mix(U.xy,U.zw,a);vec2 q=p;if(D.z>0.0){vec2 m=vec2(0.0);
      for(int i=0;i<${NB};i++){if(Z[i].z>0.0){float w=zone(p,Z[i]);if(w>0.0){float r=V[i].z*w;vec2 v=(p-V[i].xy)*mix(vec2(1.0),O[i].zw,w);m+=V[i].xy+vec2(cos(r)*v.x-sin(r)*v.y,sin(r)*v.x+cos(r)*v.y)+O[i].xy*w-p;}}}
      if(WZ.z>0.0){float w=zone(p,WZ);m+=w*vec2(WV.x*sin(p.y*WV.w+WV.z),WV.y*sin(p.x*WV.w+WV.z*0.8+1.3));}q+=m;
      float w=smoothstep(F.x,F.y,p.y);
      if(D.z>1.5){float h=smoothstep(N.x,N.y,q.y);vec2 c=vec2(D.x,N.x);float r=R.z*h;vec2 v=q-c;q=c+vec2(cos(r)*v.x-sin(r)*v.y,sin(r)*v.x+cos(r)*v.y)+R.xy*h;}
      vec2 c=vec2(D.x,F.x);q=c+(q-c)*mix(1.0,B.z,w);q.x+=(q.x-c.x)*0.011*B.w*w;q.y-=4.5*B.w*w;q+=B.xy*w;}
      gl_Position=vec4(q.x/640.0-1.0,1.0-q.y/360.0,0.0,1.0);}`;
  const FS = `precision highp float;uniform sampler2D T;uniform vec4 X;uniform vec4 G;uniform float G2;uniform float HU;uniform vec4 E0;uniform vec4 E1;uniform vec4 S0;uniform vec4 S1;uniform vec2 M;uniform float Y[17];uniform float C;uniform vec4 L[${NL}];uniform vec3 LC;uniform vec4 FZ;varying vec2 p;
    vec4 tx(vec2 q){return texture2D(T,(q-X.xy)/(X.zw-X.xy));}
    vec4 eye(vec4 c,vec4 e,vec4 k0,float lid,vec2 q){vec2 d=(q-e.xy)/e.zw;float r=dot(d,d);if(r>1.25||lid<=0.01)return c;float l=e.y-e.w+2.0*e.w*lid+e.w*0.24*(d.x*d.x-0.5)*(1.0-lid);if(HU>0.5)l=e.y-e.w*0.95+lid*1.3*e.w+e.w*mix(0.35,-0.4,lid)*d.x*d.x;
      float t=clamp((q.y-(e.y-e.w))/(2.0*e.w),0.0,1.0);vec4 s=tx(k0.xy+vec2(d.x*k0.z,t*k0.w));s.rgb=s.rgb/max(s.a,0.3)*(HU>0.5?1.0:0.92-0.16*t);float k=(1.0-smoothstep(0.86,1.25,r))*max(1.0-smoothstep(l-0.8,l+0.8,q.y),HU*smoothstep(0.6,0.8,lid));
      c.rgb=mix(c.rgb,s.rgb*c.a,k);float n=(1.0-smoothstep(0.7+HU,1.4+HU*1.6+e.w*0.05,abs(q.y-l)))*(1.0-smoothstep(0.7,1.05,r-HU*0.1));c.rgb=mix(c.rgb,vec3(0.1,0.06,0.06)*c.a,n*0.85);return c;}
    void main(){vec2 q=p;float hole=0.0,edge=0.0;
      if(C>0.5&&G.y>0.01&&M.y>0.0){float f=(q.x-M.x)/M.y,m=0.0,w=0.0;for(int i=0;i<17;i++){float k=max(0.0,1.0-abs(f-float(i)));m+=Y[i]*k;w+=k;}
        if(w>0.0&&f>0.0&&f<16.0){m/=w;float u=(f-8.0)/8.0,g=G.y*23.0*(1.0-u*u);if(q.y>m){if(q.y<m+g){hole=1.0;edge=(q.y-m)/max(g,0.01);}else if(q.y<G.w){float D=G.w-m;q.y=(q.y-G.w*g/D)/(1.0-g/D);}}}}
      vec4 c=tx(q);if(hole>0.5)c=vec4(mix(vec3(0.09,0.035,0.03),vec3(0.42,0.17,0.14),smoothstep(0.45,1.0,edge)),1.0)*c.a;
      if(C>0.5){c=eye(c,E0,S0,G.x,q);c=eye(c,E1,S1,G2,q);}
      if(C>=-0.5){float b=smoothstep(0.42,0.9,max(c.r,max(c.g,c.b)));for(int i=0;i<${NL};i++){if(L[i].z>0.0){vec2 d=(q-L[i].xy)/L[i].z;float w=exp(-dot(d,d)*2.2),k=L[i].w;c.rgb=k>0.0?c.rgb*(1.0+k*b*w)+LC*k*w*w*0.3*c.a:c.rgb*(1.0+k*w*mix(0.35,0.9,b));}}}
      if(G.z>0.0&&C>=0.0){float w=FZ.z>0.0?1.0-smoothstep(0.0,1.0,length((q-FZ.xy)/FZ.zw)):1.0;c.rgb=mix(c.rgb,vec3(1.0,0.95,0.82)*c.a,G.z*0.6*w);}gl_FragColor=c;}`;
  // Débris : points à trajectoire calculée. m = 0 éclat, 1 bulle, 2 étincelle, 3 plume, 4 volute de brume
  const PV = `attribute vec4 a;uniform float t;uniform float f;uniform float z;uniform vec4 b;uniform vec4 g;varying float k;varying float s;void main(){float n=fract(a.w*7.3),u=max(0.0,t-a.w*0.12);vec2 q=mix(b.xy,b.zw,a.xy)+vec2(cos(a.z),sin(a.z))*g.y*(0.45+0.55*n)*f*u*(1.0-0.22*u)+vec2(sin(u*4.0+a.w*6.0)*g.w*u,g.x*u*u);
      s=a.w*6.28+u*(g.w>1.0?1.5:7.0);k=(1.0-smoothstep(1.0,1.5,u))*step(0.001,u);gl_PointSize=z*g.z*(0.55+0.95*fract(a.w*5.1));gl_Position=vec4(q.x/640.0-1.0,1.0-q.y/360.0,0.0,1.0);}`;
  const PF = `precision mediump float;uniform vec3 c;uniform float m;varying float k;varying float s;void main(){vec2 d=gl_PointCoord-0.5;float l=length(d);if(k<=0.0)discard;
      if(m>3.5){float w=(1.0-smoothstep(0.1,0.5,l))*0.42*k;gl_FragColor=vec4(c*w,w);return;}
      if(m>0.5&&m<1.5){if(l>0.48)discard;float w=(0.28+0.72*smoothstep(0.3,0.44,l)+0.9*(1.0-smoothstep(0.03,0.1,length(d-vec2(-0.17,-0.17)))))*k;gl_FragColor=vec4(c*min(w,1.0),min(w,1.0));return;}
      if(m>1.5&&m<2.5){float w=(1.0-smoothstep(0.0,0.5,l));w=w*w*k;gl_FragColor=vec4(mix(c,vec3(1.0),w*0.7)*w,w*0.25);return;}
      d=vec2(cos(s)*d.x-sin(s)*d.y,(sin(s)*d.x+cos(s)*d.y)*(m>2.5?3.4:2.1));float r=m>2.5?length(d):abs(d.x)+abs(d.y);if(r>0.5)discard;vec3 q=r>0.36?c*0.35:c;gl_FragColor=vec4(q*k,k);}`;
  function prog(g, v, f) {
    const p = g.createProgram(); [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]].forEach(([k, s]) => { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); });
    g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('lien'); const u = {}; return { p, u: (k) => (k in u ? u[k] : (u[k] = g.getUniformLocation(p, k))) };
  }

  function mount(el, id, o) {
    if (!has(id) || !root.document || !el) return null; const op = o || {}, R = RIGS[id], doc = root.document, cv = doc.createElement('canvas'); let g = null;
    cv.className = 'mon-live'; cv.setAttribute('aria-hidden', 'true'); const big = (el.clientWidth || 360) * Math.min(2, root.devicePixelRatio || 1) > 1000; cv.width = big ? W : 960; cv.height = big ? H : 540;
    try { g = cv.getContext('webgl', { alpha: false, antialias: true, preserveDrawingBuffer: true }); } catch (e) { g = null; } if (!g) return null;
    let alive = true, ready = false, raf = 0, act = null, ratio = op.ratio == null ? 1 : op.ratio, P, Q, mesh, bits, tex = [], out = () => {};
    const fail = () => { if (!alive) return; api.destroy(); if (op.onFail) op.onFail(); };
    const NX = 64, NY = 44, count = NX * NY * 6, parts = R.layers || ['fond', 'corps'], names = Object.keys(R.bones || {});
    function setup(imgs) {
      P = prog(g, VS, FS); Q = prog(g, PV, PF); const v = [];
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = i / NX, b = j / NY, c = (i + 1) / NX, d = (j + 1) / NY; v.push(a, b, c, b, a, d, a, d, c, b, c, d); }
      mesh = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, mesh); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.STATIC_DRAW);
      const n = [], r = (i, k) => { const x = Math.sin((i + 1) * 12.9898 * k) * 43758.5453; return x - Math.floor(x); }; for (let i = 0; i < 40; i++) n.push(r(i, 1), r(i, 2), -Math.PI * (0.08 + 0.84 * r(i, 3)), r(i, 4));
      bits = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, bits); g.bufferData(g.ARRAY_BUFFER, new Float32Array(n), g.STATIC_DRAW);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); tex = imgs.map((im) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]].forEach(([k, x]) => g.texParameteri(g.TEXTURE_2D, k, x)); return t; });
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.enableVertexAttribArray(0);
      const u = P.u, eyes = R.eyes || [[0, 0, 1, 1], [0, 0, 1, 1]], skin = R.skin || [[0, 0, 0, 0], [0, 0, 0, 0]], Z = new Float32Array(NB * 4), V = new Float32Array(NB * 4), O = new Float32Array(NB * 4), LI = new Float32Array(NL * 4), F = R.stand || [900, 890];
      names.forEach((k, i) => Z.set(R.bones[k].slice(0, 4), i * 4));
      out = (p, force) => {
        g.viewport(0, 0, cv.width, cv.height); g.useProgram(P.p); g.bindBuffer(g.ARRAY_BUFFER, mesh); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
        names.forEach((k, i) => { const b = p.B[k], r0 = R.bones[k]; V.set([r0[4], r0[5], b ? b.r : 0, 0], i * 4); O.set(b ? [b.x, b.y, b.sx, b.sy] : [0, 0, 1, 1], i * 4); }); LI.fill(0); (R.lights || []).slice(0, NL).forEach((l, i) => LI.set([l[0], l[1], l[2], p.L[i] || 0], i * 4));
        g.uniform4f(u('B'), p.x, p.y, p.s, p.b); g.uniform4f(u('R'), p.hx, p.hy, p.hr, 0); g.uniform2f(u('F'), F[0], F[1]); g.uniform2f(u('N'), R.neck ? R.neck[0] : 0, R.neck ? R.neck[1] : 1); g.uniform4fv(u('Z[0]'), Z); g.uniform4fv(u('V[0]'), V); g.uniform4fv(u('O[0]'), O);
        g.uniform4fv(u('WZ'), R.wave ? R.wave.slice(0, 4) : [0, 0, 0, 0]); g.uniform4f(u('WV'), p.wx, p.wy, p.wp, R.wave ? R.wave[4] : 0); g.uniform4f(u('G'), clamp(p.lid, 0, 1), p.jaw, clamp(p.flash, 0, 1), R.chin || 0); g.uniform1f(u('HU'), R.human ? 1 : 0); g.uniform1f(u('G2'), clamp(p.lid2 == null ? p.lid : p.lid2, 0, 1));
        g.uniform4fv(u('E0'), eyes[0]); g.uniform4fv(u('E1'), eyes[1]); g.uniform4fv(u('S0'), skin[0]); g.uniform4fv(u('S1'), skin[1]); g.uniform2f(u('M'), R.mouth ? R.mouth[0] : 0, R.mouth ? R.mouth[1] : 0); g.uniform1fv(u('Y[0]'), new Float32Array(R.mouth ? R.mouth[2] : 17)); g.uniform4fv(u('L[0]'), LI); g.uniform3fv(u('LC'), R.glow || [0, 0, 0]); g.uniform4fv(u('FZ'), parts.length === 1 ? R.halo || [640, 330, 380, 360] : [0, 0, 0, 0]);
        const full = [0, 0, W, H], n = parts.length, eyeOn = n > 2 ? 2 : 1; parts.forEach((k, i) => { const b = i === 2 ? R.head : full; g.bindTexture(g.TEXTURE_2D, tex[i]); g.uniform4fv(u('X'), b); g.uniform4fv(u('U'), b); g.uniform3f(u('D'), R.cx || 640, 0, i); g.uniform1f(u('C'), i === 0 ? -1 : i === eyeOn ? 1 : 0); g.drawArrays(g.TRIANGLES, 0, count); });
        if (n === 1) { g.uniform4fv(u('X'), full); g.uniform4fv(u('U'), full); g.uniform3f(u('D'), R.cx || 640, 0, 1); g.uniform1f(u('C'), 1); g.drawArrays(g.TRIANGLES, 0, count); }
        const b = R.bits; if (b && p.fl >= 0 && p.fl < 1.7) { const q = Q.u, s = [[430, -1, 13, 0], [-150, 150, 26, 14], [120, 520, 16, 6], [70, 250, 30, 60], [-30, 210, 130, 20]][b.kind]; g.useProgram(Q.p); g.bindBuffer(g.ARRAY_BUFFER, bits); g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0); g.uniform1f(q('t'), p.fl); g.uniform1f(q('f'), 0.6 + 0.5 * force); g.uniform1f(q('z'), cv.width / W); g.uniform1f(q('m'), b.kind); g.uniform4fv(q('b'), b.box); g.uniform4f(q('g'), s[0], b.speed || (s[1] < 0 ? 430 : s[1]), b.size || s[2], s[3]); g.uniform3fv(q('c'), b.color); g.drawArrays(g.POINTS, 0, Math.round((b.n || 34) * force)); }
      };
    }
    const step = (now) => { raf = 0; if (!alive || !act) return; if (!cv.isConnected) { api.destroy(); return; } if (act.t0 == null) act.t0 = now; const t = (now - act.t0) / 1000; out(pose(id, act.kind, t, ratio, act.force, act.from), act.force); if (t >= DUR[act.kind]) { const f = act.done; act = null; if (f) f(); } else raf = root.requestAnimationFrame(step); };
    const go = (kind, force, from, done) => { if (!alive || !ready || op.still) return false; act = { kind, force, from, done, t0: null }; if (!raf) raf = root.requestAnimationFrame(step); return true; };
    const api = { node: cv, busy: () => !!act, ready: () => ready,
      hit(force, from, done) { return go('hit', force == null ? 1 : force, from == null ? ratio : from, done); }, poke(done) { return go('poke', 1, null, done); }, play(kind, done) { return typeof R[kind] === 'function' && DUR[kind] ? go(kind, 1, null, done) : false; },
      // Pose à un instant donné, sans boucle (essais et vignettes)
      at(kind, t, force) { if (ready && alive) out(pose(id, kind, t, ratio, force, null), force == null ? 1 : force); },
      set(r) { if (r === ratio) return; if (act && act.from == null) act.from = ratio; ratio = r; if (ready && alive && !act) out(rest(id, ratio), 1); },
      destroy() { if (!alive) return; alive = false; if (raf) root.cancelAnimationFrame(raf); raf = 0; act = null; cv.remove(); const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
    cv.addEventListener('webglcontextlost', () => fail());
    Promise.all(parts.map((k) => new Promise((ok, no) => { const i = new root.Image(); i.onload = () => ok(i); i.onerror = no; i.src = R.src + k + '.webp'; }))).then((imgs) => {
      if (!alive) return; setup(imgs); ready = true; out(rest(id, ratio), 1); el.appendChild(cv); if (op.onReady) op.onReady(api);
    }).catch(fail);
    return api;
  }
  LS.Puppet = { has, mount, pose, rest, DUR, RIGS, NB, NL };
})(typeof window !== 'undefined' ? window : globalThis);

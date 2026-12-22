/* Lifespan — monstres vivants : une image peinte découpée en calques (décor, corps, tête), déformée en direct (WebGL).
   Rien ne tourne au repos : l'image est fixe, le calcul ne part que pour une réaction, puis s'arrête.
   LS.Puppet.has(id) ; LS.Puppet.mount(el, id, { ratio, still, onReady, onFail }) → { node, hit(force), poke(), set(ratio), busy(), destroy() } ou null. */
(function (root) {
  const LS = (root.LS = root.LS || {}), W = 1280, H = 720, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  /* Mesures en pixels de l'image 1280 × 720. feet/hip : sol fixe → corps mobile. neck : base et haut du cou.
     eyes : [x, y, rx, ry], brow : haut de la peau au-dessus de l'œil. mouth : hauteur de la bouche à x0, x0 + dx… ; chin : bas de la mâchoire. */
  const RIGS = {
    rouille: { src: 'assets/film/viv-rouille-', head: [560, 140, 724, 444], cx: 641, feet: 612, hip: 430, neck: [432, 300],
      eyes: [[600, 184, 16, 12.5], [686, 183, 15.5, 12.5]], brow: 160, mouth: [578, 8, [241, 234, 232, 232, 227, 220, 221, 226, 228, 222, 219, 224, 228, 229, 231, 235, 241]], chin: 300, flake: [0.62, 0.3, 0.13] }
  };
  const has = (id) => Object.prototype.hasOwnProperty.call(RIGS, id);

  /* ---------- Poses : fonctions pures du temps (secondes) ---------- */
  const DUR = { hit: 3.1, poke: 2.9 };
  const spring = (t, d, w) => (t <= 0 ? 0 : Math.exp(-d * t) * Math.cos(w * t)), bell = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI)), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  // Au repos : plus il est affaibli, plus il s'affaisse et ferme les yeux
  function rest(ratio) { const k = 1 - clamp(ratio == null ? 1 : +ratio || 0, 0, 1); return { x: 0, y: 9 * k, s: 1, b: 0, hx: 0, hy: 30 * k, hr: 0.03 * k, lid: 0.5 * k, jaw: 0, flash: 0, fl: -1 }; }
  function pose(kind, t, ratio, force, from) {
    const p = rest(ratio); if (!kind || t >= DUR[kind]) return p;
    const f = clamp(force == null ? 1 : force, 0.3, 1), q = rest(from == null ? ratio : from), m = ease((t - 0.25) / 1.1), out = 1 - ease((t - DUR[kind] + 0.7) / 0.7);
    ['y', 'hy', 'hr', 'lid'].forEach((k) => { p[k] = q[k] + (p[k] - q[k]) * m; }); // l'affaissement suit les PV perdus
    p.b = Math.sin(t * 4.4) * out * (kind === 'hit' ? ease((t - 0.7) / 0.6) : 1);
    if (kind === 'hit') {
      const u = t - 0.05, kick = u <= 0 ? t / 0.05 : spring(u, 4.6, 9), head = u - 0.05 <= 0 ? clamp(t / 0.1, 0, 1) : spring(u - 0.05, 3.9, 8);
      p.x += 26 * f * kick; p.y += 15 * f * Math.abs(kick); p.s -= 0.045 * f * Math.max(0, kick); p.hx += 27 * f * head; p.hy -= 20 * f * head; p.hr += 0.16 * f * head;
      p.lid = Math.max(p.lid, 1 - ease((t - 0.42) / 0.22), bell(t, 1.35, 1.62)); p.jaw = f * Math.max(bell(t, 0.02, 0.75), 0.35 * bell(t, 1.7, 2.4)); p.flash = Math.max(0, 1 - t / 0.13); p.fl = t;
    } else {
      const r = bell(t, 0.55, 1.75); p.hy -= 26 * ease(t / 0.45) * out - 8 * r; p.hx += 9 * Math.sin(t * 2.3) * out; p.hr += 0.05 * Math.sin(t * 2.3 + 0.8) * out + 0.012 * Math.sin(t * 46) * r;
      p.lid = Math.max(p.lid * (1 - 0.7 * out * ease(t / 0.4)), bell(t, 0.12, 0.36), bell(t, 2.0, 2.24)); p.jaw = r; p.y -= 5 * r; p.s += 0.02 * r;
    }
    return p;
  }

  /* ---------- WebGL ---------- */
  const VS = `attribute vec2 a;uniform vec4 B;uniform vec4 R;uniform vec3 D;uniform vec2 F;uniform vec2 N;uniform vec4 U;varying vec2 p;varying float o;
    void main(){p=mix(U.xy,U.zw,a);vec2 q=p;float w=0.0;if(D.z>0.0){w=smoothstep(F.x,F.y,q.y);
      if(D.z>1.5){float h=smoothstep(N.x,N.y,q.y);vec2 c=vec2(D.x,N.x);float r=R.z*h;vec2 v=q-c;q=c+vec2(cos(r)*v.x-sin(r)*v.y,sin(r)*v.x+cos(r)*v.y)+R.xy*h;}
      vec2 c=vec2(D.x,F.x);q=c+(q-c)*mix(1.0,B.z,w);q.x+=(q.x-c.x)*0.011*B.w*w;q.y-=4.5*B.w*w;q+=B.xy*w;}
      o=w;gl_Position=vec4(q.x/640.0-1.0,1.0-q.y/360.0,0.0,1.0);}`;
  const FS = `precision highp float;uniform sampler2D T;uniform vec4 X;uniform vec4 G;uniform vec4 E0;uniform vec4 E1;uniform vec2 M;uniform float Y[17];uniform float K;uniform float C;varying vec2 p;varying float o;
    vec4 tx(vec2 q){return texture2D(T,(q-X.xy)/(X.zw-X.xy));}
    vec4 eye(vec4 c,vec4 e,vec2 q){vec2 d=(q-e.xy)/e.zw;float r=dot(d,d);if(r>1.25||G.x<=0.01)return c;float l=e.y-e.w+2.0*e.w*G.x+3.0*(d.x*d.x-0.5)*(1.0-G.x);
      float t=(q.y-(e.y-e.w))/(2.0*e.w);vec4 s=tx(vec2(e.x+sign(642.0-e.x)*7.0+d.x*7.0,K+clamp(t,0.0,1.0)*9.0));s.rgb=s.rgb/max(s.a,0.3)*(0.9-0.16*t);float k=(1.0-smoothstep(0.86,1.25,r))*(1.0-smoothstep(l-0.8,l+0.8,q.y));
      c.rgb=mix(c.rgb,s.rgb*c.a,k);float n=(1.0-smoothstep(0.7,1.9,abs(q.y-l)))*(1.0-smoothstep(0.7,1.05,r));c.rgb=mix(c.rgb,vec3(0.13,0.07,0.05)*c.a,n*0.85);return c;}
    void main(){vec2 q=p;float hole=0.0,edge=0.0;
      if(C>0.5&&G.y>0.01){float f=(q.x-M.x)/M.y,m=0.0,w=0.0;for(int i=0;i<17;i++){float k=max(0.0,1.0-abs(f-float(i)));m+=Y[i]*k;w+=k;}
        if(w>0.0&&f>0.0&&f<16.0){m/=w;float u=(f-8.0)/8.0,g=G.y*23.0*(1.0-u*u);if(q.y>m){if(q.y<m+g){hole=1.0;edge=(q.y-m)/max(g,0.01);}else if(q.y<G.w){float D=G.w-m;q.y=(q.y-G.w*g/D)/(1.0-g/D);}}}}
      vec4 c=tx(q);if(hole>0.5)c=vec4(mix(vec3(0.09,0.035,0.03),vec3(0.42,0.17,0.14),smoothstep(0.45,1.0,edge)),1.0)*c.a;
      if(C>0.5){c=eye(c,E0,q);c=eye(c,E1,q);}
      if(G.z>0.0&&C>=0.0)c.rgb=mix(c.rgb,vec3(1.0,0.95,0.82)*c.a,G.z*0.62);gl_FragColor=c;}`;
  // Éclats de rouille : quelques points, trajectoires calculées
  const PV = `attribute vec4 a;uniform float t;uniform float f;uniform float z;varying float k;varying float s;void main(){float u=max(0.0,t-a.w*0.08);vec2 q=a.xy+vec2(cos(a.z),sin(a.z))*(190.0+240.0*fract(a.w*7.3))*f*u*(1.0-0.22*u)+vec2(0.0,430.0*u*u);q.y=min(q.y,640.0+36.0*fract(a.w*3.7));
      s=a.w*6.28+u*7.0;k=1.0-smoothstep(1.0,1.5,u);gl_PointSize=z*(7.0+13.0*fract(a.w*5.1));gl_Position=vec4(q.x/640.0-1.0,1.0-q.y/360.0,0.0,1.0);}`;
  const PF = `precision mediump float;uniform vec3 c;varying float k;varying float s;void main(){vec2 d=gl_PointCoord-0.5;d=vec2(cos(s)*d.x-sin(s)*d.y,(sin(s)*d.x+cos(s)*d.y)*2.1);float r=abs(d.x)+abs(d.y);if(r>0.5||k<=0.0)discard;vec3 q=r>0.36?c*0.35:c;gl_FragColor=vec4(q*k,k);}`;
  function prog(g, v, f) {
    const p = g.createProgram(); [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]].forEach(([k, s]) => { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); });
    g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('lien'); return new Proxy({ p }, { get: (o, k) => (k in o ? o[k] : (o[k] = g.getUniformLocation(p, k))) });
  }

  function mount(el, id, o) {
    if (!has(id) || !root.document || !el) return null; const op = o || {}, R = RIGS[id], doc = root.document, cv = doc.createElement('canvas'); let g = null;
    cv.className = 'mon-live'; cv.setAttribute('aria-hidden', 'true'); const big = (el.clientWidth || 360) * Math.min(2, root.devicePixelRatio || 1) > 1000; cv.width = big ? W : 960; cv.height = big ? H : 540;
    try { g = cv.getContext('webgl', { alpha: false, antialias: true, preserveDrawingBuffer: true }); } catch (e) { g = null; } if (!g) return null;
    let alive = true, ready = false, raf = 0, act = null, ratio = op.ratio == null ? 1 : op.ratio, P, Q, mesh, bits, tex = [];
    const fail = () => { if (!alive) return; api.destroy(); if (op.onFail) op.onFail(); };
    const NX = 48, NY = 40, count = NX * NY * 6;
    function setup(imgs) {
      P = prog(g, VS, FS); Q = prog(g, PV, PF); const v = [];
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = i / NX, b = j / NY, c = (i + 1) / NX, d = (j + 1) / NY; v.push(a, b, c, b, a, d, a, d, c, b, c, d); }
      mesh = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, mesh); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.STATIC_DRAW);
      const n = []; for (let i = 0; i < 34; i++) { const r = (k) => { const x = Math.sin((i + 1) * 12.9898 * k) * 43758.5453; return x - Math.floor(x); }; n.push(430 + 420 * r(1), 210 + 190 * r(2), -Math.PI * (0.08 + 0.84 * r(3)), r(4)); }
      bits = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, bits); g.bufferData(g.ARRAY_BUFFER, new Float32Array(n), g.STATIC_DRAW);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); tex = imgs.map((im) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]].forEach(([k, x]) => g.texParameteri(g.TEXTURE_2D, k, x)); return t; });
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.enableVertexAttribArray(0);
    }
    function draw(p, force) {
      g.viewport(0, 0, cv.width, cv.height); g.useProgram(P.p); g.bindBuffer(g.ARRAY_BUFFER, mesh); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
      g.uniform4f(P.B, p.x, p.y, p.s, p.b); g.uniform4f(P.R, p.hx, p.hy, p.hr, 0); g.uniform2f(P.F, R.feet, R.hip); g.uniform2f(P.N, R.neck[0], R.neck[1]); g.uniform4f(P.G, p.lid, p.jaw, p.flash, R.chin); g.uniform4fv(P.E0, R.eyes[0]); g.uniform4fv(P.E1, R.eyes[1]); g.uniform1f(P.K, R.brow); g.uniform2f(P.M, R.mouth[0], R.mouth[1]); g.uniform1fv(P['Y[0]'], new Float32Array(R.mouth[2]));
      [[0, 0, W, H], [0, 0, W, H], R.head].forEach((b, i) => { g.bindTexture(g.TEXTURE_2D, tex[i]); g.uniform4fv(P.X, b); g.uniform4fv(P.U, b); g.uniform3f(P.D, R.cx, 0, i); g.uniform1f(P.C, i - 1); g.drawArrays(g.TRIANGLES, 0, count); });
      if (p.fl >= 0 && p.fl < 1.6) { g.useProgram(Q.p); g.bindBuffer(g.ARRAY_BUFFER, bits); g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0); g.uniform1f(Q.t, p.fl); g.uniform1f(Q.f, 0.6 + 0.5 * force); g.uniform1f(Q.z, cv.width / W); g.uniform3fv(Q.c, R.flake); g.drawArrays(g.POINTS, 0, Math.round(34 * force)); }
    }
    const step = (now) => { raf = 0; if (!alive || !act) return; if (!cv.isConnected) { api.destroy(); return; } if (act.t0 == null) act.t0 = now; const t = (now - act.t0) / 1000; draw(pose(act.kind, t, ratio, act.force, act.from), act.force); if (t >= DUR[act.kind]) { const f = act.done; act = null; if (f) f(); } else raf = root.requestAnimationFrame(step); };
    const go = (kind, force, from, done) => { if (!alive || !ready || op.still) return false; act = { kind, force, from, done, t0: null }; if (!raf) raf = root.requestAnimationFrame(step); return true; };
    const api = { node: cv, busy: () => !!act, ready: () => ready,
      hit(force, from, done) { return go('hit', force == null ? 1 : force, from == null ? ratio : from, done); }, poke(done) { return go('poke', 1, null, done); },
      set(r) { if (r === ratio) return; if (act && act.from == null) act.from = ratio; ratio = r; if (ready && alive && !act) draw(rest(ratio), 1); },
      destroy() { if (!alive) return; alive = false; if (raf) root.cancelAnimationFrame(raf); raf = 0; act = null; cv.remove(); const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
    cv.addEventListener('webglcontextlost', () => fail());
    Promise.all(['fond', 'corps', 'tete'].map((k) => new Promise((ok, no) => { const i = new root.Image(); i.onload = () => ok(i); i.onerror = no; i.src = R.src + k + '.webp'; }))).then((imgs) => {
      if (!alive) return; setup(imgs); ready = true; draw(rest(ratio), 1); el.appendChild(cv); if (op.onReady) op.onReady(api);
    }).catch(fail);
    return api;
  }
  LS.Puppet = { has, mount, pose, rest, DUR, RIGS };
})(typeof window !== 'undefined' ? window : globalThis);

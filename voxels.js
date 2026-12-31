/* Ursavus: the hero. One set of blocks builds the dawn bear, and rebuilds
   itself as each game when its name is pointed at. The pointer pushes blocks
   aside, a press blows them apart, and they always find their way back.
   After the studio opening the small bear of the logo lays the blocks itself:
   intro.js flies it along route() and says how far it has come.
   WebGL2, instanced cubes, no dependencies. */
(function () {
  "use strict";
  const URS = window.URS = window.URS || {};
  const canvas = document.getElementById("voxels"), figure = document.querySelector(".hero-figure");
  if (!canvas || !figure || !URS.sprites) return;
  const hero = canvas.closest(".hero"), root = document.documentElement;
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let gl = null;
  try { gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" }); } catch (e) {}
  if (!gl) return;                       // the drawn mark in .hero-figure stays

  /* ---------- shapes ---------- */
  const rgb = function (hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const hash = function (n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // Keep only blocks with an open side; darken the ones that sit in corners.
  function surface(cells, cell, scaleAll) {
    const key = function (x, y, z) { return (x + 128) | (y + 128) << 8 | (z + 128) << 16; };
    const has = new Set(cells.map(function (c) { return key(c.x, c.y, c.z); }));
    const out = [];
    cells.forEach(function (c) {
      let open = 0, near = 0;
      if (!has.has(key(c.x + 1, c.y, c.z))) open++; if (!has.has(key(c.x - 1, c.y, c.z))) open++;
      if (!has.has(key(c.x, c.y + 1, c.z))) open++; if (!has.has(key(c.x, c.y - 1, c.z))) open++;
      if (!has.has(key(c.x, c.y, c.z + 1))) open++; if (!has.has(key(c.x, c.y, c.z - 1))) open++;
      if (!open) return;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if ((i || j) && has.has(key(c.x + i, c.y + j, c.z + 1))) near++;
      const shade = 1 - near * 0.05;
      out.push({ x: c.x * cell * scaleAll, y: c.y * cell * scaleAll, z: c.z * cell * scaleAll, s: cell * scaleAll * 0.47, c: c.c, shade: shade, glow: c.glow || 0, eye: c.eye || 0 });
    });
    return out;
  }
  // How deep inside a filled mask each cell sits, in cells.
  function depthMap(w, h, filled) {
    const d = new Float32Array(w * h).fill(99);
    const at = function (i, j) { return i < 0 || j < 0 || i >= w || j >= h ? 0 : d[j * w + i]; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = filled(i, j) ? 99 : 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[j * w + i]) d[j * w + i] = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.4, at(i + 1, j - 1) + 1.4, d[j * w + i]);
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) if (d[j * w + i]) d[j * w + i] = Math.min(at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.4, at(i - 1, j + 1) + 1.4, d[j * w + i]);
    return d;
  }

  function bear() {
    const W = 44, H = 50, k = 48 / W, ctx = document.createElement("canvas").getContext("2d");
    const head = new Path2D("M4,24 C4,12 14,8 24,8 C34,8 44,12 44,24 L44,33 C44,45 35,50 24,50 C13,50 4,45 4,33 Z");
    const ear = function (x, y) { return Math.hypot(x - 10, y - 14) < 8.5 || Math.hypot(x - 38, y - 14) < 8.5; };
    const inHead = function (i, j) { return ctx.isPointInPath(head, (i + 0.5) * k, (j + 0.5) * k + 3); };
    const inEar = function (i, j) { return ear((i + 0.5) * k, (j + 0.5) * k + 3); };
    const dh = depthMap(W, H, inHead), de = depthMap(W, H, inEar), cells = [];
    const light = URS.isLight && URS.isLight();
    const top = rgb(light ? "#7d74ff" : "#b3abff"), low = rgb(light ? "#3127b8" : "#5a4be8"), inner = rgb(light ? "#2a2196" : "#4437b8");
    const eyeC = rgb(light ? "#ffffff" : "#fff6da"), dark = rgb(light ? "#15161b" : "#120e2c");
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = (i + 0.5) * k, y = (j + 0.5) * k + 3, a = dh[j * W + i], e = de[j * W + i];
      if (!a && !e) continue;
      let front = a ? Math.min(7.2, 1.2 + Math.sqrt(a) * 1.75) : 0;
      // the muzzle stands forward of the face
      const mz = 1 - Math.pow((x - 24) / 8.6, 2) - Math.pow((y - 38.5) / 6.4, 2);
      if (mz > 0) front += Math.sqrt(mz) * 3.4;
      const eyeD = Math.min(Math.hypot(x - 16.7, y - 28.5), Math.hypot(x - 31.3, y - 28.5)), noseD = Math.hypot((x - 24) * 0.86, y - 35.6);
      const isEye = eyeD < 2.75, isNose = noseD < 2.9;
      const back = a ? Math.min(5, 1 + Math.sqrt(a) * 1.1) : 0;
      const ef = e ? Math.min(3, 0.8 + Math.sqrt(e)) : 0, innerEar = e > 3.4 && !a;
      const z0 = -Math.round(Math.max(back, ef)), z1 = Math.round(Math.max(front, ef)) - (isEye ? 1 : 0) - (innerEar ? 1 : 0);
      const t = j / H, col = [0, 1, 2].map(function (q) { return top[q] + (low[q] - top[q]) * t; });
      for (let z = z0; z <= z1; z++) {
        const face = z === z1, n = 0.94 + hash(i * 7 + j * 131 + z * 17) * 0.12;
        let c = col.map(function (v) { return v * n; }), glow = 0, eye = 0;
        if (face && isEye) { c = eyeC; glow = 0.9; eye = 1; }
        else if (face && isNose) c = dark;
        else if (face && innerEar) c = inner;
        cells.push({ x: i - W / 2, y: H / 2 - j, z: z, c: c, glow: glow, eye: eye });
      }
    }
    return surface(cells, 2 / W, 1);
  }

  // Flat pixel art, each pixel split into 2x2 blocks and rounded into relief.
  function relief(sprite, width, thick) {
    const rows = URS.sprites.rowsOf(sprite), w = rows[0].length * 2, h = rows.length * 2, cells = [];
    const at = function (i, j) { return sprite.pal[(rows[j >> 1] || "")[i >> 1]]; };
    const d = depthMap(w, h, function (i, j) { return !!at(i, j); });
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const col = at(i, j); if (!col) continue;
      const deep = Math.round(Math.min(thick, 0.6 + Math.sqrt(d[j * w + i]) * thick * 0.36)), c = rgb(col);
      for (let z = -deep; z <= deep; z++) {
        const n = 0.95 + hash(i * 3 + j * 57 + z * 11) * 0.1;
        cells.push({ x: i - w / 2, y: h / 2 - j, z: z, c: c.map(function (v) { return v * n; }), glow: 0 });
      }
    }
    return surface(cells, width / w, 1);
  }

  // Saltglass: the wing from its cover, cream to red at the tips, with its pilot.
  function wing() {
    const cells = [], cream = rgb("#f4e3bd"), amber = rgb("#eda94f"), red = rgb("#dd4322"), rib = rgb("#8a5a33"), steel = rgb("#6d5743");
    const mix = function (a, b, t) { t = Math.max(0, Math.min(1, t)); return a.map(function (v, q) { return v + (b[q] - v) * t; }); };
    const half = 31;
    for (let x = -half; x <= half; x++) {
      const u = Math.abs(x) / half, chord = Math.round(13 - 8.5 * u * u), sweep = Math.round(u * 13);
      const arch = 7.5 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.62) - u * u * 6.5;
      for (let c = 0; c <= chord; c++) {
        const billow = Math.sin(c / chord * Math.PI) * (1.6 - u);
        const y = Math.round(arch + billow), z = 7 - sweep - c;
        let col = u < 0.42 ? mix(cream, amber, u / 0.42 * 0.55) : mix(mix(cream, amber, 0.55), red, (u - 0.42) / 0.42);
        if (Math.abs(x) % 6 === 0 || c === 0) col = mix(col, rib, 0.5);
        const n = 0.95 + hash(x * 5 + c * 71) * 0.1;
        cells.push({ x: x, y: y, z: z, c: col.map(function (v) { return v * n; }) });
      }
    }
    // control frame, lines and pilot
    const put = function (x, y, z, c) { cells.push({ x: x, y: y, z: z, c: c }); };
    for (let t = 0; t <= 13; t++) { const s = Math.round(t * 0.55); put(-s, -t, 1, steel); if (s) put(s, -t, 1, steel); }
    for (let x = -7; x <= 7; x++) put(x, -13, 1, steel);
    const suit = rgb("#33507a"), legs = rgb("#232a38"), skin = rgb("#d9a477"), scarf = rgb("#d8342a");
    for (let z = -13; z <= 4; z++) for (let x = -1; x <= 1; x++) for (let y = -10; y <= -8; y++) {
      if (z < -5 && y === -8) continue;
      if (z > 1 && (y === -10 || (x && y === -8 && z > 3))) continue;
      put(x, y, z, z > 2 ? skin : z > 1 ? scarf : z < -5 ? legs : suit);
    }
    for (let z = -1; z <= 3; z++) { put(-2, -11, z, suit); put(2, -11, z, suit); }
    for (let y = -7; y <= -1; y++) put(0, y, -3, steel);
    return surface(cells, 2.9 / (half * 2), 1);
  }

  const SHAPES = {
    bear: { make: bear, yaw: -0.36, pitch: 0.07 },
    saltglass: { make: wing, yaw: -0.5, pitch: 0.34 },
    crowns: { make: function () { return relief(URS.sprites.CROWN, 1.5, 6); }, yaw: -0.3, pitch: 0.04 },
    klast: { make: function () { return relief(URS.sprites.FIGHTER, 2, 4); }, yaw: 0.45, pitch: -0.62 },
    shatterwing: { make: function () { return relief(URS.sprites.SHIP, 2, 4.5); }, yaw: -0.4, pitch: -0.55 }
  };
  const built = {};
  function shapeOf(name) {
    if (!built[name]) {
      // The same order for every shape (low to high, with some scatter) keeps the crossings short.
      const v = SHAPES[name].make();
      v.forEach(function (p, i) { p.o = p.y + p.x * 0.15 + (hash(i * 3.7) - 0.5) * 0.5; });
      v.sort(function (a, b) { return a.o - b.o; });
      built[name] = v;
    }
    return built[name];
  }

  /* ---------- blocks ---------- */
  const N = Math.max.apply(null, Object.keys(SHAPES).map(function (k) { return shapeOf(k).length; }));
  const P = new Float32Array(N * 3), V = new Float32Array(N * 3), T = new Float32Array(N * 3), C = new Float32Array(N * 3), CT = new Float32Array(N * 3);
  const S = new Float32Array(N), ST = new Float32Array(N), G = new Float32Array(N), GT = new Float32Array(N), EYE = new Uint8Array(N), WAIT = new Float32Array(N), SEED = new Float32Array(N);
  for (let i = 0; i < N; i++) SEED[i] = hash(i * 1.37 + 5);
  const BUF = new Float32Array(N * 10);
  let current = "bear", poseYaw = 0, posePitch = 0;

  function aim(name, instant) {
    const v = shapeOf(name), n = v.length; current = name;
    for (let i = 0; i < N; i++) {
      // Spread the shape over all blocks; the ones left over shrink away inside it.
      const j = Math.floor(i * n / N), used = i === 0 || Math.floor((i - 1) * n / N) !== j, p = v[j];
      T[i * 3] = p.x; T[i * 3 + 1] = p.y; T[i * 3 + 2] = p.z;
      CT[i * 3] = p.c[0] * p.shade; CT[i * 3 + 1] = p.c[1] * p.shade; CT[i * 3 + 2] = p.c[2] * p.shade;
      ST[i] = used ? p.s : 0; GT[i] = p.glow; EYE[i] = p.eye;
      WAIT[i] = instant ? 0 : hash(i * 9.1) * 0.12 + (p.y + 1.1) * 0.12;
      if (instant) { for (let q = 0; q < 3; q++) { P[i * 3 + q] = T[i * 3 + q]; V[i * 3 + q] = 0; C[i * 3 + q] = CT[i * 3 + q]; } S[i] = ST[i]; G[i] = GT[i]; }
      else {
        const a = hash(i * 2.3) * 6.283, f = 0.7 + hash(i * 4.9) * 1.5;
        V[i * 3] += Math.cos(a) * f; V[i * 3 + 1] += Math.sin(a) * f * 0.7; V[i * 3 + 2] += (hash(i * 6.1) - 0.3) * f * 2;
      }
    }
  }
  function scatterStart() {
    aim("bear", true);
    for (let i = 0; i < N; i++) {
      const a = hash(i * 1.9) * 6.283, r = 1.6 + hash(i * 3.3) * 2.6;
      P[i * 3] = Math.cos(a) * r; P[i * 3 + 1] = -2.2 + hash(i * 5.7) * 1.4; P[i * 3 + 2] = Math.sin(a) * r;
      V[i * 3] = V[i * 3 + 1] = V[i * 3 + 2] = 0; S[i] = 0;
      WAIT[i] = 0.1 + (T[i * 3 + 1] + 1.15) * 0.62 + hash(i * 8.3) * 0.25;
    }
  }

  /* ---------- laid by the small bear ---------- */
  // Its way over the figure, in the units of the view: from the lower right,
  // side to side and up, to the upper left, where it leaves for the header.
  const SWEEPS = 2.5, HELD = new Uint8Array(N), LAID = new Float32Array(N);
  let building = false, progress = 0, gaze = null;
  function route(u) {
    const y = -0.98 + 1.96 * u, wide = 0.78 - 0.3 * Math.pow(Math.max(0, -y), 3);
    return [wide * Math.cos(Math.PI * 2 * SWEEPS * u), y];
  }
  function holdAll() {
    aim("bear", true); building = true; progress = -1;
    const way = []; for (let q = 0; q <= 120; q++) way.push(route(q / 120));
    for (let i = 0; i < N; i++) {       // each block is laid where the bear passes closest
      const x = T[i * 3], y = T[i * 3 + 1]; let best = 0, near = 1e9;
      for (let q = 0; q <= 120; q++) { const dx = way[q][0] - x, dy = (way[q][1] - y) * 1.5, d = dx * dx + dy * dy; if (d < near) { near = d; best = q; } }
      HELD[i] = 1; S[i] = 0; LAID[i] = Math.min(1, best / 120 + hash(i * 8.3) * 0.035);
    }
  }
  function lay(i) {
    const a = i * 3, at = route(LAID[i]), z = 0.75 + SEED[i] * 0.2, q = hash(i * 2.9) * 6.283, f = 0.5 + hash(i * 4.9) * 1.6;
    HELD[i] = 0; WAIT[i] = 0;
    P[a] = P[a + 1] = P[a + 2] = V[a] = V[a + 1] = V[a + 2] = 0;
    P[a] = M[0] * at[0] + M[3] * at[1] + M[6] * z; P[a + 1] = M[1] * at[0] + M[4] * at[1] + M[7] * z; P[a + 2] = M[2] * at[0] + M[5] * at[1] + M[8] * z;
    kick(a, Math.cos(q) * f, Math.sin(q) * f, 0.6 * f);
    S[i] = ST[i] * 0.35; G[i] = 1; C[a] = 0.93; C[a + 1] = 0.9; C[a + 2] = 1;   // fresh blocks are bright, then take their colour
  }
  function finishBuild() { if (!building) return; building = false; progress = 1; blink = -0.02; if (current === "bear") { clearTimeout(cycle); cycle = setTimeout(next, 7000); } }

  /* ---------- program ---------- */
  const VS = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
  layout(location=3) in vec4 iPos; layout(location=4) in vec4 iCol; layout(location=5) in vec2 iMisc;
  uniform vec2 uView, uCentre; uniform float uSize, uScatter; uniform mat3 uRot;
  out vec3 vCol; out vec3 vNor; out vec3 vPos; out vec2 vUv; out float vGlow;
  vec3 h3(float n){return fract(sin(vec3(n*91.7,n*47.3,n*13.9)+vec3(1.2,4.1,7.7))*vec3(43758.5,22578.1,19642.3));}
  mat3 turn(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}
  void main(){
    vec3 h=h3(iMisc.y),axis=normalize(h-.5+1e-3);
    float loose=uScatter*uScatter;
    mat3 R=turn(axis,iMisc.x+loose*9.*h.x);
    vec3 p=iPos.xyz+(h-vec3(.5,.18,.35))*vec3(5.,-3.2,3.6)*loose*(.4+h.z);
    vec3 w=uRot*(p+R*(aPos*iPos.w));
    vNor=uRot*(R*aNor); vPos=w; vCol=iCol.rgb; vGlow=iCol.a; vUv=aUv;
    float persp=1.-w.z/5.2;
    vec2 c=vec2(uCentre.x/uView.x*2.-1.,1.-uCentre.y/uView.y*2.);
    gl_Position=vec4(c*persp+w.xy*uSize*2./uView,-w.z/9.*persp,persp);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vCol; in vec3 vNor; in vec3 vPos; in vec2 vUv; in float vGlow;
  uniform vec3 uLamp; uniform float uAmb, uAlpha; out vec4 o;
  void main(){
    vec3 n=normalize(vNor),l=normalize(uLamp-vPos);
    float key=max(dot(n,l),0.),sky=.5+.5*n.y,side=max(dot(n,normalize(vec3(-.8,.1,-.35))),0.);
    vec2 e=abs(vUv-.5)*2.; float edge=smoothstep(.8,1.,max(e.x,e.y));
    vec3 h=normalize(l+vec3(0.,0.,1.)); float spec=pow(max(dot(n,h),0.),26.)*.16;
    vec3 c=vCol*(uAmb+.26*sky+.7*key+.42*side)+spec;
    c*=1.+edge*.16*key-edge*.1*(1.-key);
    c=mix(c,vCol*1.08,vGlow);
    o=vec4(c,1.)*uAlpha;
  }`;
  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  let prog, U = {}, inst;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  } catch (e) { return; }
  gl.useProgram(prog);
  ["uView", "uCentre", "uSize", "uScatter", "uRot", "uLamp", "uAmb", "uAlpha"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  (function cube() {
    const v = [], ax = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    ax.forEach(function (n) {
      const u = [n[1], n[2], n[0]], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (c) {
        for (let q = 0; q < 3; q++) v.push(n[q] + u[q] * c[0] + w[q] * c[1]);
        v.push(n[0], n[1], n[2], c[0] * 0.5 + 0.5, c[1] * 0.5 + 0.5);
      });
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 32, a[2]); });
    inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, BUF.byteLength, gl.DYNAMIC_DRAW);
    [[3, 4, 0], [4, 4, 16], [5, 2, 32]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 40, a[2]); gl.vertexAttribDivisor(a[0], 1); });
  })();
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0);

  /* ---------- view ---------- */
  let W = 0, H = 0, cx = 0, cy = 0, size = 100;
  function layout() {
    const r = hero.getBoundingClientRect(), f = figure.getBoundingClientRect();
    W = r.width; H = r.height;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W * H * dpr * dpr > 6e6) dpr = Math.sqrt(6e6 / (W * H));
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    cx = f.left - r.left + f.width / 2; cy = f.top - r.top + f.height / 2;
    size = Math.min(f.width / 2.25, f.height / 2.45);
    gl.viewport(0, 0, w, h);
  }

  /* ---------- pointer ---------- */
  const ptr = { x: 0, y: 0, on: false, vx: 0, vy: 0, lookX: 0, lookY: 0 };
  hero.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    const r = hero.getBoundingClientRect(), x = (e.clientX - r.left - cx) / size, y = -(e.clientY - r.top - cy) / size;
    if (ptr.on) { ptr.vx += x - ptr.x; ptr.vy += y - ptr.y; }
    ptr.x = x; ptr.y = y; ptr.on = true;
    wake();
  }, { passive: true });
  hero.addEventListener("pointerleave", function () { ptr.on = false; });
  function blast(x, y, power) {
    for (let i = 0; i < N; i++) {
      const a = i * 3, q = turned(P[a], P[a + 1], P[a + 2]), dx = q[0] - x, dy = q[1] - y, d = Math.hypot(dx, dy);
      if (d > 0.95) continue;
      const f = (1 - d / 0.95) * power * (0.6 + SEED[i]), k = 1 / (d + 0.12);
      kick(a, dx * k * f + (hash(i * 7.7) - 0.5) * f, dy * k * f + (hash(i * 3.1) - 0.3) * f, (hash(i * 5.3) - 0.25) * f * 1.4);
      WAIT[i] = 0.12 + SEED[i] * 0.35;
    }
  }
  hero.addEventListener("pointerdown", function (e) {
    if (still() || e.target.closest("a,button")) return;
    const r = hero.getBoundingClientRect(), x = (e.clientX - r.left - cx) / size, y = -(e.clientY - r.top - cy) / size;
    if (Math.abs(x) > 1.7 || Math.abs(y) > 1.6) return;
    blast(x, y, 6.5); touched(); wake();
  });

  /* ---------- rotation ---------- */
  let yaw = 0, pitch = 0, M = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function rotation() {
    const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
    M = [a, 0, b, d * b, c, -d * a, -c * b, d, c * a];          // rows
  }
  function turned(x, y, z) { return [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z]; }
  function kick(a, x, y, z) { V[a] += M[0] * x + M[3] * y + M[6] * z; V[a + 1] += M[1] * x + M[4] * y + M[7] * z; V[a + 2] += M[2] * x + M[5] * y + M[8] * z; }

  /* ---------- simulation ---------- */
  let time = 0, blink = 3, scatter = 0;
  function step(dt) {
    time += dt;
    const shape = SHAPES[current], idle = Math.sin(time * 0.5) * 0.22;
    const lx = gaze ? gaze[0] : ptr.on ? Math.max(-1, Math.min(1, ptr.x / 2.6)) : 0, ly = gaze ? gaze[1] : ptr.on ? Math.max(-1, Math.min(1, ptr.y / 2)) : 0;
    ptr.lookX += (lx - ptr.lookX) * Math.min(1, dt * 5); ptr.lookY += (ly - ptr.lookY) * Math.min(1, dt * 5);
    poseYaw += (shape.yaw - poseYaw) * Math.min(1, dt * 3); posePitch += (shape.pitch - posePitch) * Math.min(1, dt * 3);
    yaw = poseYaw + ptr.lookX * 0.62 + (ptr.on ? idle * 0.2 : idle); pitch = posePitch - ptr.lookY * 0.36 + Math.sin(time * 0.37) * 0.03;
    rotation();
    const speed = Math.min(1.6, Math.hypot(ptr.vx, ptr.vy) / Math.max(dt, 0.008) * 0.09), pushing = ptr.on && speed > 0.02;
    const pvx = ptr.vx, pvy = ptr.vy; ptr.vx = ptr.vy = 0;
    blink -= dt; if (blink < -0.13) blink = 2.6 + Math.random() * 4;
    const lid = blink < 0 || building ? 0 : 1, damp = Math.exp(-dt * 5.6), ease = 1 - Math.exp(-dt * 6);
    for (let i = 0; i < N; i++) {
      const a = i * 3;
      if (HELD[i]) { if (building && LAID[i] > progress) { BUF[i * 10 + 3] = 0; continue; } lay(i); }
      if (WAIT[i] > 0) {
        WAIT[i] -= dt; const drag = Math.exp(-dt * 1.6);
        V[a] *= drag; V[a + 1] = V[a + 1] * drag - dt * 0.6; V[a + 2] *= drag;
      } else {
        const k = 34 + SEED[i] * 16;
        V[a] = (V[a] + (T[a] - P[a]) * k * dt) * damp; V[a + 1] = (V[a + 1] + (T[a + 1] - P[a + 1]) * k * dt) * damp; V[a + 2] = (V[a + 2] + (T[a + 2] - P[a + 2]) * k * dt) * damp;
        S[i] += (ST[i] - S[i]) * ease; G[i] += (GT[i] - G[i]) * ease;
        C[a] += (CT[a] - C[a]) * ease; C[a + 1] += (CT[a + 1] - C[a + 1]) * ease; C[a + 2] += (CT[a + 2] - C[a + 2]) * ease;
      }
      if (pushing) {
        const qx = M[0] * P[a] + M[1] * P[a + 1] + M[2] * P[a + 2] - ptr.x, qy = M[3] * P[a] + M[4] * P[a + 1] + M[5] * P[a + 2] - ptr.y, d2 = qx * qx + qy * qy;
        if (d2 < 0.075) {
          const f = (1 - d2 / 0.075) * speed * 2.2, inv = 1 / (Math.sqrt(d2) + 0.08);
          kick(a, qx * inv * f + pvx * f * 9, qy * inv * f + pvy * f * 9, (SEED[i] - 0.2) * f * 2.4);
        }
      }
      P[a] += V[a] * dt; P[a + 1] += V[a + 1] * dt; P[a + 2] += V[a + 2] * dt;
      const b = i * 10, off = Math.abs(T[a] - P[a]) + Math.abs(T[a + 1] - P[a + 1]) + Math.abs(T[a + 2] - P[a + 2]);
      BUF[b] = P[a]; BUF[b + 1] = P[a + 1]; BUF[b + 2] = P[a + 2]; BUF[b + 3] = EYE[i] && off < 0.2 ? S[i] * lid : S[i];
      BUF[b + 4] = C[a]; BUF[b + 5] = C[a + 1]; BUF[b + 6] = C[a + 2]; BUF[b + 7] = G[i];
      BUF[b + 8] = off * 3.2 * (SEED[i] - 0.5) * 2; BUF[b + 9] = SEED[i];
    }
  }
  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, BUF);
    gl.uniform2f(U.uView, W, H); gl.uniform2f(U.uCentre, cx, cy); gl.uniform1f(U.uSize, size);
    gl.uniform1f(U.uScatter, scatter); gl.uniform1f(U.uAlpha, 1);
    gl.uniformMatrix3fv(U.uRot, true, M);
    gl.uniform3f(U.uLamp, 0.9 + ptr.lookX * 2.2, 1.5 + ptr.lookY * 1.6, 2.6);
    gl.uniform1f(U.uAmb, URS.isLight && URS.isLight() ? 0.42 : 0.22);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N);
  }

  /* ---------- running ---------- */
  let raf = null, last = 0, visible = true, started = false;
  function still() { return motionQuery.matches || (URS.motion && URS.motion.paused()); }
  function frame(now) {
    raf = null;
    if (!visible || document.hidden || !started) { last = 0; return; }
    let dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    while (dt > 1e-4) { const h = Math.min(dt, 1 / 60); step(h); dt -= h; }
    draw();
    if (!still()) raf = requestAnimationFrame(frame); else last = 0;
  }
  function wake() { if (raf === null && !still()) raf = requestAnimationFrame(frame); }
  function settle(name) {               // reduced motion or paused: change without movement
    HELD.fill(0); building = false; aim(name, true); poseYaw = SHAPES[name].yaw; posePitch = SHAPES[name].pitch; ptr.lookX = ptr.lookY = 0; scatter = 0; time = 0; step(1e-5); draw();
  }
  function show(name) { if (name === current) return; if (still()) settle(name); else { aim(name); wake(); } mark(name); }

  /* ---------- the menu ---------- */
  const items = [].slice.call(document.querySelectorAll("[data-voxel]"));
  let home = null, cycle = null, order = ["bear"].concat(items.map(function (a) { return a.getAttribute("data-voxel"); })), hands = false;
  function mark(name) { items.forEach(function (a) { a.classList.toggle("is-shown", a.getAttribute("data-voxel") === name); }); }
  function touched() { hands = true; clearTimeout(cycle); cycle = setTimeout(next, 9000); }
  function next() {                     // left alone, the title screen shows its games in turn
    clearTimeout(cycle);
    if (!still() && visible && started && !document.hidden) { show(order[(order.indexOf(current) + 1) % order.length]); }
    cycle = setTimeout(next, current === "bear" ? 6500 : 3400);
  }
  items.forEach(function (a, i) {
    const on = function () { clearTimeout(home); clearTimeout(cycle); show(a.getAttribute("data-voxel")); };
    const off = function () { clearTimeout(home); home = setTimeout(function () { show("bear"); touched(); }, 700); };
    a.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") on(); });
    a.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") off(); });
    a.addEventListener("focus", on); a.addEventListener("blur", off);
    a.addEventListener("keydown", function (e) {
      const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (d) { e.preventDefault(); items[(i + d + items.length) % items.length].focus(); }
    });
  });

  function onScroll() {
    const r = hero.getBoundingClientRect();
    scatter = still() ? 0 : Math.max(0, Math.min(1, (-r.top / Math.max(1, r.height) - 0.12) / 0.7));
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  function start() {
    if (started) return;
    started = true; layout(); onScroll(); root.classList.add("voxels-live");
    if (still()) settle("bear"); else { scatterStart(); wake(); cycle = setTimeout(next, 8000); }
  }
  // What the studio opening needs to have its bear lay the blocks.
  URS.hero = {
    // True when the figure can be built in view; the first blocks then wait for the bear.
    begin: function () {
      if (started || still()) return false;
      layout(); const f = figure.getBoundingClientRect(), x = f.left + f.width / 2, y = f.top + f.height / 2;
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
      started = true; onScroll(); holdAll(); root.classList.add("voxels-live"); poseYaw = SHAPES.bear.yaw; posePitch = SHAPES.bear.pitch; wake();
      return true;
    },
    // Where the bear is on its way, in the window, and how large the figure is.
    at: function (u) { const r = hero.getBoundingClientRect(), p = route(u); return [r.left + cx + p[0] * size, r.top + cy - p[1] * size]; },
    size: function () { return size; },
    build: function (u) { if (u >= 1) finishBuild(); else if (u > progress) progress = u; },
    watch: function (x, y) { const r = hero.getBoundingClientRect(); gaze = [Math.max(-1, Math.min(1, (x - r.left - cx) / size / 2.2)), Math.max(-1, Math.min(1, (r.top + cy - y) / size / 1.6))]; }
  };
  window.addEventListener("urs:intro-done", function () { finishBuild(); gaze = null; });
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) wake(); }).observe(hero);
  new ResizeObserver(function () { layout(); if (started && raf === null) draw(); }).observe(hero);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) wake(); });
  window.addEventListener("urs:theme", function () { delete built.bear; if (current === "bear") { const v = shapeOf("bear"); if (v.length <= N) aim("bear", true); } if (started) { step(1e-5); draw(); wake(); } });
  window.addEventListener("urs:motion", function () { if (!started) return; if (still()) settle(current); else { touched(); wake(); } });
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); started = false; root.classList.remove("voxels-live"); });

  // After the studio opening the blocks assemble as the page appears; otherwise at once.
  if (root.classList.contains("intro")) { window.addEventListener("urs:emerge", start); setTimeout(start, 12000); }
  else start();
})();

/* Ursavus: the twelve lanterns of Saltglass. The land from the sea to the
   summit, 27 kilometres by 8,849 metres, drawn at one scale both ways. Light
   the lanterns and the night changes; it stays changed on the next visit.
   Like the other stages it runs by itself until someone takes over.
   Quiet on purpose: no score, no clock, nothing moves quickly. */
(function () {
  "use strict";
  const URS = window.URS = window.URS || {};
  const box = document.querySelector("[data-ascent]"); if (!box) return;
  const canvas = box.querySelector("canvas"), c = canvas.getContext("2d"), next = box.querySelector("[data-light]"), count = box.querySelector("[data-count]"), again = box.querySelector("[data-dark]");
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const CREAM = "#F8F9F5", LAMP = "#FFC366";
  const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "All twelve"];
  const SPOTS = [0.35, 2.1, 4.3, 7, 9.5, 11.6, 15.6, 18.1, 20.5, 22.9, 25.1, 27];   // kilometres from the shore
  const PLACES = [[0.6, "Glass house"], [4.3, "Old wood"], [8.2, "River meadows"], [13.6, "The lake"]];
  const SEA = 4.6, BEYOND = 3.4, LAND = 27, PEAK = 8.849;

  let W = 0, H = 0, dpr = 1, km = 40, base = 0, cam = 0, camTo = 0, night = null, lit = null, far = null, t = 0, level = 0, mine = false, wait = 2;
  const on = SPOTS.map(function () { return 0; }), target = SPOTS.map(function () { return 0; });
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; }, mix = function (a, b, k) { return a + (b - a) * k; };
  const hash = function (x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); }
  const ridge = function (x, y) { return 1 - Math.abs(noise(x, y) * 2 - 1); };

  /* height of the land in kilometres, x kilometres from the shore */
  const KEYS = [[-9, 0], [0, 0], [0.06, 0.05], [0.5, 0.13], [1.2, 0.17], [2.4, 0.34], [3.6, 0.52], [5, 0.42], [6.4, 0.26], [9.4, 0.3], [11, 0.42], [12, 0.33], [15.2, 0.33], [16.2, 0.72], [17.6, 1.7], [19, 2.35], [20.2, 3.5], [21.6, 4.3], [22.9, 5.7], [24, 6.35], [25.2, 7.45], [26.1, 7.95], [27, PEAK], [27.7, 8.05], [28.6, 7.3], [29.6, 5.9], [31, 4.9], [34, 3.4]];
  function land(x) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] < x) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), h = mix(a[1], b[1], h0(k, a, b));
    if (x < 0.06 || (x > 12 && x < 15.2)) return h;
    const rough = clamp((x - 15) / 6, 0, 1), top = 1 - clamp(1 - Math.abs(x - 27) / 0.8, 0, 1);
    return h + ((noise(x * 2.3, 3) - 0.5) * 0.55 + (noise(x * 6.1, 9) - 0.5) * 0.22) * rough * top + (noise(x * 3.7, 1) - 0.5) * 0.07 * (1 - rough);
  }
  function h0(k, a, b) { return a[1] === b[1] ? k : k * k * (3 - 2 * k) * 0.35 + k * 0.65; }
  const sx = function (x) { return (x + SEA) * km - cam; }, sy = function (h) { return base - h * km; };

  /* the land twice, by starlight and by moonlight; the lanterns fade one into the other */
  function paintLand(bright) {
    const w = Math.ceil((SEA + LAND + BEYOND) * km), h = Math.ceil(H), k = Math.min(dpr, 1.5), cv = document.createElement("canvas"); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const x = cv.getContext("2d"), im = x.createImageData(cv.width, cv.height), d = im.data;
    const rock = bright ? [70, 98, 106] : [24, 44, 51], snow = bright ? [214, 226, 224] : [70, 98, 106], wood = bright ? [24, 52, 50] : [9, 24, 27], grass = bright ? [56, 84, 70] : [15, 34, 36];
    for (let i = 0; i < cv.width; i++) {
      const wx = i / k / km - SEA; if (wx < 0) continue;
      const top = land(wx), y0 = Math.max(0, (base - top * km) * k), slope = (land(wx + 0.12) - land(wx - 0.12)) / 0.24;
      for (let j = Math.floor(y0); j < cv.height; j++) {
        const alt = (base - j / k) / km, deep = top - alt, hi = clamp((top - 0.7) / 1.4, 0, 1);
        // Slanting folds down the flank, lit from the sea side.
        const q = wx * 1.5 + deep * 0.55, r = wx * 1.5 - deep * 0.8, f = ridge(q * 1.6, deep * 0.5) * 0.6 + ridge(r * 3.1 + 7, deep * 1.1) * 0.4, f2 = ridge((q + 0.045) * 1.6, deep * 0.5) * 0.6 + ridge((r + 0.045) * 3.1 + 7, deep * 1.1) * 0.4;
        const face = clamp(0.5 + (f - f2) * 5 + slope * 0.16, 0, 1);
        const line = clamp((alt - 2.7 - noise(wx * 2.4, alt * 1.6) * 1.9) * 1.5, 0, 1) * clamp(0.34 + face * 1.1, 0, 1), tree = (1 - hi) * clamp(1.5 - Math.abs(wx - 3.6) * 0.5, 0, 1) + clamp((1.7 - alt + noise(wx * 5, 2) * 0.5) * 2, 0, 1) * hi;
        const g = 0.62 + face * 0.62, p = (j * cv.width + i) * 4;
        for (let z = 0; z < 3; z++) { let v = mix(grass[z], rock[z], hi); v = mix(v, wood[z], clamp(tree, 0, 1) * 0.86); v *= g; v = mix(v, snow[z] * (0.7 + face * 0.42), line); d[p + z] = v * (1 - clamp(-alt * 1.1, 0, 0.72)); }
        d[p + 3] = j < y0 + 1 ? 255 * clamp(j + 1 - y0, 0, 1) : 255;
      }
    }
    x.putImageData(im, 0, 0);
    // trees along the wood
    x.scale(k, k); x.fillStyle = bright ? "#17332f" : "#071517";
    for (let q = 0; q < 90; q++) { const wx = 1.5 + hash(q, 4) * 4.4, px = (wx + SEA) * km, py = base - land(wx) * km + 1, s = (0.6 + hash(q, 8)) * clamp(km / 9, 3, 6); x.beginPath(); x.moveTo(px - s * 0.42, py); x.lineTo(px, py - s * 1.7); x.lineTo(px + s * 0.42, py); x.fill(); }
    // the lake
    const lx = (12.1 + SEA) * km, lw = 3 * km, ly = base - 0.33 * km; x.fillStyle = bright ? "#3f6871" : "#15343b"; x.fillRect(lx, ly, lw, Math.max(3, km * 0.09)); x.fillStyle = bright ? "rgba(248,249,245,.4)" : "rgba(248,249,245,.12)"; x.fillRect(lx + lw * 0.2, ly, lw * 0.4, 1);
    // the glass house on its cliff
    const gx = (0.75 + SEA) * km, gy = base - land(0.95) * km, gw = clamp(km * 0.62, 16, 30); x.fillStyle = "#0c1c20"; x.fillRect(gx, gy - 7, gw, 8); x.fillStyle = "rgba(255,195,102," + (bright ? 0.85 : 0.55) + ")"; for (let q = 0; q < 5; q++) x.fillRect(gx + 2 + q * (gw - 4) / 5, gy - 5, (gw - 4) / 5 - 1, 4); x.fillStyle = bright ? "#4d6a58" : "#1b3230"; x.fillRect(gx - 2, gy - 8, gw + 4, 2);
    return cv;
  }
  function paintFar() {
    const cv = document.createElement("canvas"), w = Math.ceil((SEA + LAND + BEYOND) * km * 0.8 + W); cv.width = w; cv.height = Math.ceil(H); const x = cv.getContext("2d");
    [[0.42, "#15313a", 1], [0.26, "#122a32", 4]].forEach(function (l) { x.fillStyle = l[1]; x.beginPath(); x.moveTo(0, base); for (let i = 0; i <= w; i += 3) { const u = i / km, h = (ridge(u * 0.32, l[2]) * 0.6 + ridge(u * 0.9, l[2] + 2) * 0.27 + noise(u * 3, l[2]) * 0.13) * PEAK * l[0] * clamp((u - SEA * 0.9) / 7, 0, 1); x.lineTo(i, base - h * km); } x.lineTo(w, base); x.fill(); });
    return cv;
  }

  const stars = []; for (let i = 0; i < 420; i++) stars.push([hash(i, 1), Math.pow(hash(i, 2), 1.3), hash(i, 3), hash(i, 5)]);
  const paper = []; for (let i = 0; i < 26; i++) paper.push([hash(i, 11), hash(i, 12), hash(i, 13)]);

  function resize() {
    const w = box.clientWidth, h = canvas.parentNode.clientHeight; if (!w || !h) return; W = w; H = h; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    // The shoreline sits just high enough for the names and the measure to clear the caption and the button.
    km = Math.max(W / (SEA + LAND + BEYOND), W < 560 ? 22 : 25); base = Math.min(H * 0.78, box.querySelector("figcaption").offsetTop - 60, (next.offsetTop || again.offsetTop || H) - 60); km = Math.min(km, (base - 46) / PEAK);
    const all = (SEA + LAND + BEYOND) * km; if (all < W) { km = W / (SEA + LAND + BEYOND); }
    night = paintLand(false); lit = paintLand(true); far = paintFar(); aimCamera(true); draw(); box.classList.add("is-live");
  }
  function width() { return (SEA + LAND + BEYOND) * km; }
  function aimCamera(now) { let i = target.indexOf(0); if (i < 0) i = SPOTS.length - 1; const room = Math.max(0, width() - W); camTo = clamp((SPOTS[i] + SEA) * km - W * 0.5, 0, room); if (now) cam = camTo; }

  function lantern(x, y, k, s) {
    // Light on the ground first, then stone, then the flame behind its window.
    if (k > 0) { const r = 24 * s * k, g = c.createRadialGradient(x, y - 9 * s, 0, x, y - 9 * s, r); g.addColorStop(0, "rgba(255,195,102,.22)"); g.addColorStop(1, "rgba(255,195,102,0)"); c.fillStyle = g; c.fillRect(x - r, y - 9 * s - r, r * 2, r * 2); }
    c.fillStyle = k > 0.5 ? "#5b6a67" : "#30474c"; c.fillRect(x - 5 * s, y - 2 * s, 10 * s, 3 * s); c.fillRect(x - 1.8 * s, y - 8 * s, 3.6 * s, 7 * s); c.fillRect(x - 4.4 * s, y - 9.5 * s, 8.8 * s, 2 * s);
    c.fillStyle = "#1a2c30"; c.fillRect(x - 3.6 * s, y - 16 * s, 7.2 * s, 6.6 * s);
    if (k > 0) { c.globalAlpha = k; c.fillStyle = LAMP; c.fillRect(x - 2.6 * s, y - 15 * s, 5.2 * s, 5 * s); c.fillStyle = "#fff3d6"; c.fillRect(x - 1 * s, y - 13.6 * s, 2 * s, 3.4 * s); c.globalAlpha = 1; }
    c.fillStyle = k > 0.5 ? "#6d7c78" : "#3a5359"; c.beginPath(); c.moveTo(x - 6 * s, y - 15.6 * s); c.lineTo(x, y - 20.5 * s); c.lineTo(x + 6 * s, y - 15.6 * s); c.fill();
  }

  function draw() {
    if (!night) return; const L = level; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1;
    const g = c.createLinearGradient(0, 0, 0, base); g.addColorStop(0, "#071418"); g.addColorStop(0.65, "#0D2126"); g.addColorStop(1, "#1b3d45"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // more of the sky comes out with each lantern
    c.fillStyle = CREAM; const n = 40 + 380 * Math.min(1, L / 7); for (let i = 0; i < n; i++) { const s = stars[i], a = clamp(n - i, 0, 1) * (0.25 + s[2] * 0.6) * (0.85 + 0.15 * Math.sin(t * 0.8 + s[3] * 40)); c.globalAlpha = a * (1 - s[1] * 0.75); const z = s[2] > 0.93 ? 2 : 1.1; c.fillRect(s[0] * W, s[1] * base * 0.92, z, z); }
    // northern lights, from the fifth
    const au = clamp((L - 4) / 5, 0, 1); if (au > 0) {
      for (let q = 0; q < 3; q++) for (let i = -8; i < W; i += 7) { const u = i / W, w = Math.sin(u * 5 + q * 2 + t * 0.09) * 0.07 + Math.sin(u * 11 - t * 0.06 + q) * 0.03, y = H * (0.3 + q * 0.075 + w), hgt = H * (0.2 + 0.1 * noise(u * 6 + q * 9, t * 0.12)), a = au * 0.2 * noise(u * 5 + q * 4 + t * 0.05, q) * (1 - q * 0.22); const lg = c.createLinearGradient(0, y - hgt, 0, y); lg.addColorStop(0, "rgba(120,170,190,0)"); lg.addColorStop(0.72, q === 1 ? "rgba(140,190,190,.8)" : "rgba(126,205,170,.85)"); lg.addColorStop(1, "rgba(160,225,190,0)"); c.globalAlpha = a; c.fillStyle = lg; c.fillRect(i, y - hgt, 7.5, hgt); }
    }
    // the moon, from the second
    const mo = clamp((L - 1) / 3, 0, 1), mx = W * 0.3, my = mix(base + 20, H * 0.2, mo); if (mo > 0) { c.globalAlpha = Math.min(1, mo * 1.6); c.fillStyle = "#e9ece2"; c.beginPath(); c.arc(mx, my, clamp(W / 74, 11, 19), 0, 7); c.fill(); c.fillStyle = "rgba(150,165,160,.35)"; c.beginPath(); c.arc(mx - 4, my - 3, 4, 0, 7); c.arc(mx + 5, my + 4, 3, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.drawImage(far, -cam * 0.8, 0);
    // sea
    const shore = sx(0.02), sg = c.createLinearGradient(0, base, 0, H); sg.addColorStop(0, "#1d434b"); sg.addColorStop(1, "#0a1a1e"); c.fillStyle = sg; c.fillRect(0, base, W, H - base);
    if (shore > 0) {
      c.fillStyle = CREAM; for (let i = 0; i < 46; i++) { const y = base + 3 + Math.pow(hash(i, 21), 1.4) * (H - base), x = ((hash(i, 22) * (shore + 60) + t * (1.5 + hash(i, 23) * 2)) % (shore + 60)) - 30, l = 6 + hash(i, 24) * 22; c.globalAlpha = 0.05 + 0.1 * clamp(L / 12, 0, 1); c.fillRect(x, y, Math.min(l, shore - x), 1); }
      if (mo > 0) { for (let i = 0; i < 20; i++) { const y = base + 2 + i * (H - base) / 20, w = 6 + i * 1.5 + Math.sin(t * 0.9 + i * 1.9) * 5; c.globalAlpha = mo * 0.3; if (mx + w < shore) c.fillRect(mx - w, y, w * 2, 1.4); } }
      // the surf shines at the tenth
      const su = clamp(L - 9, 0, 1); if (su > 0) { c.fillStyle = "#8fd3e6"; for (let i = 0; i < 3; i++) { const p = (t * 0.07 + i / 3) % 1; c.globalAlpha = su * Math.sin(p * Math.PI) * 0.75; const x = shore - (1 - p) * km * 1.5; c.fillRect(x - 13, base + 2 + (1 - p) * 11, 24, 1.6); } }
      // a whale's tail, once eleven burn
      const wh = clamp(L - 10, 0, 1); if (wh > 0) { const p = motionQuery.matches ? 0.5 : (t * 0.07) % 1, up = Math.sin(clamp(p * 1.7, 0, 1) * Math.PI), x = shore * 0.42, y = base + 7 + (1 - up) * 26, s = clamp(km / 34, 0.8, 1.35); if (up > 0.02) { c.save(); c.beginPath(); c.rect(0, 0, shore, base + 8); c.clip(); c.globalAlpha = wh; c.translate(x, y); c.scale(s, s); c.fillStyle = "#0a1a1f"; c.beginPath(); c.moveTo(-3.6, 2); c.quadraticCurveTo(-2.2, -9, -2.6, -13); c.quadraticCurveTo(-9, -19, -20, -20); c.quadraticCurveTo(-12, -25, -4, -23.4); c.quadraticCurveTo(-1, -22.6, 0, -20); c.quadraticCurveTo(1, -22.6, 4, -23.4); c.quadraticCurveTo(12, -25, 20, -20); c.quadraticCurveTo(9, -19, 2.6, -13); c.quadraticCurveTo(2.2, -9, 3.6, 2); c.fill(); c.restore(); c.globalAlpha = wh * 0.5 * up; c.fillStyle = CREAM; c.fillRect(x - 11, base + 8, 22, 1); } }
    }
    c.globalAlpha = 1; const lw = night.width / Math.min(dpr, 1.5), lh = night.height / Math.min(dpr, 1.5); c.drawImage(night, -cam, 0, lw, lh); const br = clamp(L / 12, 0, 1); if (br > 0) { c.globalAlpha = br; c.drawImage(lit, -cam, 0, lw, lh); c.globalAlpha = 1; }
    // paper lights rise from the water at the eighth
    const pa = clamp(L - 7, 0, 1); if (pa > 0 && shore > 0) paper.forEach(function (p) { const k = (p[1] + t * 0.012 * (0.7 + p[2])) % 1, x = p[0] * shore * 0.95 + Math.sin(t * 0.3 + p[2] * 9) * 5 + k * 26, y = base - k * H * 0.66; c.globalAlpha = pa * Math.sin(k * Math.PI) * 0.95; c.fillStyle = "#f0a552"; c.fillRect(x - 1.8, y - 2.6, 3.6, 5); c.fillStyle = "#ffe0a3"; c.fillRect(x - 1.1, y + 0.4, 2.2, 2); });

    c.globalAlpha = 1; const s = clamp(km / 40, 0.95, 1.25); SPOTS.forEach(function (x, i) { lantern(sx(x), sy(land(x)) + 1, on[i], s * (i === target.indexOf(0) ? 1.12 : 1)); });
    // the next one to light
    const nx = mine ? target.indexOf(0) : -1; if (nx >= 0) { const x = sx(SPOTS[nx]), y = sy(land(SPOTS[nx])) - 30 * s + Math.sin(t * 2) * 1.5; c.fillStyle = CREAM; c.beginPath(); c.moveTo(x - 4.5, y - 5); c.lineTo(x + 4.5, y - 5); c.lineTo(x, y); c.fill(); }
    // names and measures
    c.fillStyle = CREAM; c.textAlign = "center"; c.font = "italic 400 15px Fraunces,Georgia,serif"; PLACES.forEach(function (p) { const x = sx(p[0]), hw = c.measureText(p[1]).width / 2; c.globalAlpha = 0.9 * clamp((x - hw) / 14, 0, 1) * clamp((W - x - hw) / 14, 0, 1); c.fillText(p[1], sx(p[0]), base + 24); });
    const top = clamp((W + 8 - sx(LAND)) / 14, 0, 1); c.textAlign = "right"; c.globalAlpha = 0.95 * top; c.fillText("8,849 metres", sx(LAND) - 20, sy(PEAK) - 6);
    c.globalAlpha = 0.4; const ry = base + 42; if (ry < H - 14) { c.fillRect(sx(0), ry, LAND * km, 1); c.fillRect(sx(0), ry - 4, 1, 9); c.fillRect(sx(LAND), ry - 4, 1, 9); c.globalAlpha = 0.86 * top; c.textAlign = "right"; c.fillText("27 kilometres inland", sx(LAND) - 8, ry - 7); }
    c.globalAlpha = 1;
  }

  /* ---------- lighting ---------- */
  function still() { return motionQuery.matches || (URS.motion && URS.motion.paused()); }
  function say() {
    if (!mine) { count.textContent = "Twelve lanterns"; next.textContent = "Light them yourself"; next.hidden = false; again.hidden = true; return; }
    const n = target.filter(Boolean).length; count.textContent = n ? WORDS[n] + (n === 12 ? " are lit." : n === 1 ? " lantern of twelve is lit." : " lanterns of twelve are lit.") : "Twelve lanterns, all dark.";
    next.textContent = n === 0 ? "Light the first lantern" : n === 11 ? "Light the last lantern" : "Light the next lantern"; next.hidden = n === 12; again.hidden = n !== 12;
  }
  function save() { try { localStorage.setItem("urs-lanterns", target.join("")); } catch (e) {} }
  // Left alone, the night lights itself lantern by lantern, rests, and begins again.
  function alone(dt) {
    wait -= dt; if (wait > 0) return; const i = target.indexOf(0);
    if (i < 0) { target.fill(0); wait = 3; } else { target[i] = 1; wait = i === SPOTS.length - 1 ? 9 : 1.7; } aimCamera();
  }
  function light(i) { if (i < 0) return; if (!mine) { mine = true; target.fill(0); } if (target[i]) return; target[i] = 1; save(); say(); if (target.indexOf(0) < 0) again.focus({ preventScroll: true }); if (still()) snap(); else { setTimeout(function () { aimCamera(); }, 900); wake(); } }
  function snap() { target.forEach(function (v, i) { on[i] = v; }); level = target.filter(Boolean).length; aimCamera(true); draw(); }
  next.addEventListener("click", function () { light(mine ? target.indexOf(0) : 0); });
  again.addEventListener("click", function () { target.fill(0); save(); say(); if (still()) snap(); else { aimCamera(); wake(); } next.focus({ preventScroll: true }); });
  function nearest(e) { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = -1, d = 34; SPOTS.forEach(function (s, i) { const q = Math.hypot(sx(s) - x, sy(land(s)) - 10 - y); if (q < d) { d = q; b = i; } }); return b; }
  canvas.addEventListener("click", function (e) { light(nearest(e)); });
  canvas.addEventListener("pointermove", function (e) { const i = nearest(e); canvas.style.cursor = i >= 0 && !(mine && target[i]) ? "pointer" : ""; });

  /* ---------- running ---------- */
  let raf = null, last = 0, seen = false, ready = false;
  function frame(now) {
    raf = null; if (!seen || document.hidden || still()) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; t += dt; if (!mine) alone(dt); let sum = 0;
    for (let i = 0; i < on.length; i++) { on[i] += clamp(target[i] - on[i], -dt * 1.6, dt * 1.1); sum += target[i]; }
    level += clamp(sum - level, -dt * 7, dt * 0.8); cam += (camTo - cam) * (1 - Math.exp(-dt * 2.2)); draw(); raf = requestAnimationFrame(frame);
  }
  function wake() { if (raf === null && ready) raf = requestAnimationFrame(frame); }
  try { (localStorage.getItem("urs-lanterns") || "").split("").forEach(function (v, i) { if (i < 12 && v === "1") { target[i] = on[i] = 1; mine = true; } }); } catch (e) {}
  if (!mine) for (let i = 0; i < (still() ? 12 : 5); i++) target[i] = on[i] = 1;
  level = target.filter(Boolean).length; say();
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen && !ready) { ready = true; resize(); if (document.fonts && document.fonts.load) document.fonts.load("italic 400 15px Fraunces").then(resize); } wake(); }, { rootMargin: "200px" }).observe(box);
  new ResizeObserver(function () { if (ready && (box.clientWidth !== W || canvas.parentNode.clientHeight !== H)) resize(); }).observe(box);
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("urs:motion", function () { if (!ready) return; if (still()) snap(); else wake(); });
})();

/* Ursavus: the title pictures have no hard edge. Towards its border a picture
   turns into tiles, the tiles into blocks, and the blocks drift off into the
   page. The pointer pushes them aside, like the bear's. The name stays whole:
   data-name gives its box in the picture, left top right bottom. Without this script the picture fades out softly. */
(function () {
  "use strict";
  const URS = window.URS = window.URS || {};
  const pictures = [].slice.call(document.querySelectorAll(".game-hero img"));
  if (!pictures.length || !window.ResizeObserver) return;
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const REACH = 8;                      // how many blocks the edge spreads over
  function still() { return motionQuery.matches || (URS.motion && URS.motion.paused()); }
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  const hash = function (x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    const p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1);
    return (p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b;
  }
  function sheet(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  function dissolve(img, order) {
    const box = img.parentNode, canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    if (!c) return;
    canvas.setAttribute("aria-hidden", "true"); box.append(canvas);
    let W = 0, dpr = 1, cell = 10, pad = 0, solid = null, atlas = null, tile = 0, loose = [];
    let thin = 0.3, clear = 1.1, raf = null, last = 0, time = 0, seen = false, met = false;
    const ptr = { x: 0, y: 0, on: false };

    function build() {
      const w = box.clientWidth, h = Math.round(w * 43 / 92); if (!w || !img.naturalWidth) return;
      W = w; dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Whole device pixels, so that the tiles meet without seams.
      cell = Math.max(5, Math.round(clamp(w / 74, 6, 11) * dpr));
      const nx = Math.round(w * dpr / cell), ny = Math.round(h * dpr / cell), pw = nx * cell, ph = ny * cell;
      pad = cell * (REACH + 4); canvas.width = pw + pad * 2; canvas.height = ph + pad * 2;
      canvas.style.width = canvas.width / dpr + "px"; canvas.style.height = canvas.height / dpr + "px"; canvas.style.left = canvas.style.top = -pad / dpr + "px";
      // One flat colour for each cell of the picture; no pixels are read back.
      const half = sheet(nx * 4, ny * 4), hx = half.getContext("2d"), flat = sheet(nx, ny), fx = flat.getContext("2d");
      hx.imageSmoothingQuality = fx.imageSmoothingQuality = "high"; hx.drawImage(img, 0, 0, nx * 4, ny * 4); fx.drawImage(half, 0, 0, nx, ny);
      solid = sheet(canvas.width, canvas.height); const s = solid.getContext("2d"); s.imageSmoothingQuality = "high";
      const light = URS.isLight ? URS.isLight() : document.documentElement.getAttribute("data-theme") === "light";
      const name = (img.getAttribute("data-name") || "0 0 0 0").split(" ").map(function (q, n) { return n % 2 ? q / 430 * ny : q / 920 * nx; });
      // The blocks keep to the free space around the picture: they stop short of the
      // line above, the words beside and the game window below.
      const top = box.closest(".game-top"), g = top && getComputedStyle(top), band = top && top.closest(".game-plate");
      const side = g && g.gridTemplateColumns.split(" ").length > 1, free = function (px) { return Math.max(2, parseFloat(px) * dpr / cell - 0.5) || REACH + 5; };
      const above = free(band && getComputedStyle(band).paddingTop), beside = side ? free(g.columnGap) : REACH + 5, below = free(g && (side ? g.marginBottom : g.rowGap));
      const kept = [], round = 5; loose = []; thin = light ? 0.5 : 0.3; clear = light ? 0.7 : 1.1;
      for (let j = -REACH; j < ny + REACH; j++) for (let i = -REACH; i < nx + REACH; i++) {
        // Distance to the rounded border in cells, positive inside, roughened in clumps.
        const px = Math.abs(i + 0.5 - nx / 2) - nx / 2 + round, py = Math.abs(j + 0.5 - ny / 2) - ny / 2 + round;
        const ox = Math.max(px, 0), oy = Math.max(py, 0), d = round - Math.hypot(ox, oy) - Math.min(Math.max(px, py), 0);
        const room = Math.min(REACH + 5, j < 0 ? above : REACH + 5, i >= nx ? beside : REACH + 5, j >= ny ? below : REACH + 5), tight = (REACH + 5) / room;
        if (Math.max(-j, i - nx + 1, j - ny + 1) > room - 0.5 && (j < 0 || i >= nx || j >= ny)) continue;
        const rough = noise(i * 0.27 + 7 + order * 31, j * 0.27 + 3) * 0.7 + noise(i * 0.8 + 2 + order * 57, j * 0.8 + 9) * 0.3 - 0.5;
        // The border wanders in and out, and never into the name.
        const clearOf = Math.hypot(Math.max(name[0] - i - 1, i - name[2], 0), Math.max(name[1] - j - 1, j - name[3], 0));
        const wander = rough * 10 - 1.4, v = (d < 0 ? d * tight : d) + (d > 0 ? Math.max(Math.min(wander, 1), -clearOf * 0.75, -5) : wander) + (hash(i, j) - 0.5) * 0.5;
        const inside = i >= 0 && j >= 0 && i < nx && j < ny;
        if (inside && v > 0.55) { kept.push([i, j, v]); continue; }
        const t = 1 - (0.55 - v) / REACH; if (t <= 0 || hash(i + 31 + order * 101, j + 17) > Math.pow(t, 2.1)) continue;
        const len = Math.hypot(ox, oy) || 1, sx = i + 0.5 < nx / 2 ? -1 : 1, sy = j + 0.5 < ny / 2 ? -1 : 1;
        const vx = Math.max(px, py) > 0 ? ox / len * sx : px > py ? sx : 0, vy = Math.max(px, py) > 0 ? oy / len * sy : px > py ? 0 : sy;
        loose.push({ i: i, j: j, t: t, nx: vx, ny: vy, room: 1 / tight, a: hash(i * 3, j + 5), b: hash(i + 9, j * 3), x: 0, y: 0, vx: 0, vy: 0 });
      }
      s.save(); s.beginPath(); kept.forEach(function (k) { s.rect(pad + k[0] * cell, pad + k[1] * cell, cell, cell); }); s.clip(); s.drawImage(img, pad, pad, pw, ph); s.restore();
      // The outermost tiles already let the page through.
      s.globalCompositeOperation = "destination-out"; kept.forEach(function (k) { const e = clamp(1 - (k[2] - 0.55) / 3, 0, 1); if (e > 0) { s.globalAlpha = e * (light ? 0.12 : 0.25 + 0.3 * hash(k[0] + 3, k[1] + 8)); s.fillRect(pad + k[0] * cell, pad + k[1] * cell, cell, cell); } }); s.globalCompositeOperation = "source-over";
      // The tiles stand out more the nearer they are to the edge.
      const line = Math.max(1, Math.round(cell / 11));
      kept.forEach(function (k) {
        const e = Math.pow(clamp(1 - (k[2] - 0.55) / 2.6, 0, 1), 1.4); if (e <= 0) return; const x = pad + k[0] * cell, y = pad + k[1] * cell;
        s.globalAlpha = e * 0.1; s.fillStyle = "#fff"; s.fillRect(x, y, cell, line); s.fillRect(x, y, line, cell);
        s.globalAlpha = e * 0.26; s.fillStyle = "#05060c"; s.fillRect(x, y + cell - line, cell, line); s.fillRect(x + cell - line, y, line, cell);
      });
      // Every loose block once, with a lit top and a dark side.
      loose.sort(function (p, q) { return p.t - q.t; });
      tile = Math.ceil(cell * 1.5); const cols = Math.ceil(Math.sqrt(loose.length)) || 1;
      atlas = sheet(cols * tile, Math.ceil(loose.length / cols) * tile || 1); const a = atlas.getContext("2d");
      loose.forEach(function (p, n) {
        const mi = clamp(p.i < 0 ? -p.i - 1 : p.i >= nx ? 2 * nx - p.i - 1 : p.i, 0, nx - 1), mj = clamp(p.j < 0 ? -p.j - 1 : p.j >= ny ? 2 * ny - p.j - 1 : p.j, 0, ny - 1);
        const deep = cell * 0.34 * clamp((1 - p.t) * 3.4, 0.25, 1); p.u = n % cols * tile; p.v = Math.floor(n / cols) * tile; p.deep = deep;
        a.setTransform(1, 0, 0, 1, p.u, p.v + deep); a.imageSmoothingEnabled = false;
        a.save(); a.beginPath(); a.moveTo(0, 0); a.lineTo(deep, -deep); a.lineTo(cell + deep, -deep); a.lineTo(cell + deep, cell - deep); a.lineTo(cell, cell); a.lineTo(0, cell); a.closePath(); a.clip();
        a.drawImage(flat, mi, mj, 1, 1, -1, -deep - 1, cell + deep + 2, cell + deep + 2); a.restore();
        if (p.t > 0.72 && p.i >= 0 && p.j >= 0 && p.i < nx && p.j < ny) { a.imageSmoothingEnabled = true; a.drawImage(img, p.i * cell / pw * img.naturalWidth, p.j * cell / ph * img.naturalHeight, cell / pw * img.naturalWidth, cell / ph * img.naturalHeight, 0, 0, cell, cell); }
        a.save(); a.beginPath(); a.moveTo(0, 0); a.lineTo(deep, -deep); a.lineTo(cell + deep, -deep); a.lineTo(cell, 0); a.closePath(); a.clip();
        a.globalCompositeOperation = "lighter"; a.globalAlpha = 0.75; a.imageSmoothingEnabled = false; a.drawImage(flat, mi, mj, 1, 1, -1, -deep - 1, cell + deep + 2, deep + 2); a.restore();
        a.fillStyle = "rgba(255,255,255,.07)"; a.beginPath(); a.moveTo(0, 0); a.lineTo(deep, -deep); a.lineTo(cell + deep, -deep); a.lineTo(cell, 0); a.fill();
        a.fillStyle = "rgba(4,5,12,.45)"; a.beginPath(); a.moveTo(cell, 0); a.lineTo(cell + deep, -deep); a.lineTo(cell + deep, cell - deep); a.lineTo(cell, cell); a.fill();
        a.fillStyle = "rgba(255,255,255,.06)"; a.fillRect(0, 0, cell, line); a.fillRect(0, 0, line, cell);
      });
      if (!met && !still()) loose.forEach(away);
      draw(); box.classList.add("is-live");
    }
    // Before the picture is first seen its blocks are still on their way in.
    function away(p) { const f = cell * (3 + p.a * 9); p.x = p.nx * f + (p.b - 0.5) * cell * 6; p.y = p.ny * f + (p.a - 0.5) * cell * 6; p.far = 1; }

    function draw() {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(solid, 0, 0);
      const calm = still();
      for (let n = loose.length - 1; n >= 0; n--) {
        const p = loose[n], o = 1 - p.t, size = 1 - o * (thin + 0.5 * p.b), sway = calm ? 0 : o * cell * 0.45 * p.room;
        const x = pad + (p.i + 0.5) * cell + p.nx * o * o * cell * 3.4 * p.a * p.room + p.x + Math.sin(time * (0.5 + p.a * 0.5) + p.b * 6.3) * sway;
        const y = pad + (p.j + 0.5) * cell + p.ny * o * o * cell * 3.4 * p.b * p.room + p.y + Math.cos(time * (0.4 + p.b * 0.5) + p.a * 6.3) * sway;
        const turn = (p.b - 0.5) * o * 1.5 + (p.x * 0.6 + p.y * 0.4) / cell * 0.12, k = Math.cos(turn) * size, l = Math.sin(turn) * size;
        c.globalAlpha = clamp(Math.pow(p.t, clear) * 0.95, 0, 1) * (1 - (p.far || 0));
        c.setTransform(k, l, -l, k, x, y); c.drawImage(atlas, p.u, p.v, tile, tile, -cell / 2, -cell / 2 - p.deep, tile, tile);
      }
    }
    function step(dt) {
      time += dt; const damp = Math.exp(-dt * 5), reach = cell * 6.5;
      for (let n = 0; n < loose.length; n++) {
        const p = loose[n], pull = 26 + p.a * 22;
        if (ptr.on) {
          const dx = pad + (p.i + 0.5) * cell + p.x - ptr.x, dy = pad + (p.j + 0.5) * cell + p.y - ptr.y, d = Math.hypot(dx, dy);
          if (d < reach) { const f = (1 - d / reach) * cell * 190 * dt * (1.15 - p.t * 0.6) / (d + 1); p.vx += dx * f; p.vy += dy * f; }
        }
        p.vx = (p.vx - p.x * pull * dt) * damp; p.vy = (p.vy - p.y * pull * dt) * damp; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.far) p.far = p.far > 0.01 ? p.far * Math.exp(-dt * 5) : 0;
      }
    }
    function frame(now) {
      raf = null; if (!seen || document.hidden || still() || !solid) { last = 0; return; }
      const dt = last ? Math.min(0.04, (now - last) / 1000) : 1 / 60; last = now;
      if (met) step(dt); draw(); raf = requestAnimationFrame(frame);
    }
    function wake() { if (raf === null) raf = requestAnimationFrame(frame); }
    function settle() { loose.forEach(function (p) { p.x = p.y = p.vx = p.vy = p.far = 0; }); if (solid) draw(); }

    const area = box.closest(".game-top") || box;
    area.addEventListener("pointermove", function (e) { if (e.pointerType === "touch") return; const r = canvas.getBoundingClientRect(); ptr.x = (e.clientX - r.left) * dpr; ptr.y = (e.clientY - r.top) * dpr; ptr.on = true; }, { passive: true });
    area.addEventListener("pointerleave", function () { ptr.on = false; });
    new IntersectionObserver(function (es) {
      const e = es[es.length - 1]; seen = e.isIntersecting; if (e.intersectionRatio > 0.3) met = true; if (seen) wake();
    }, { threshold: [0, 0.35] }).observe(box);
    new ResizeObserver(function () { if (box.clientWidth !== W) build(); }).observe(box);
    window.addEventListener("urs:motion", function () { if (still()) settle(); else wake(); });
    window.addEventListener("urs:theme", function () { build(); wake(); });
    document.addEventListener("visibilitychange", wake);
    if (img.complete && img.naturalWidth) build();
    img.addEventListener("load", function () { build(); wake(); });
  }
  pictures.forEach(function (img, n) { dissolve(img, n); });
})();

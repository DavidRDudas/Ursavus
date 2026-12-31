/* Ursavus: a playable slice of Painted Crowns. One seed grows every room.
   Swap between red and blue: blue shots break red guards, red shots break blue. */
(function () {
  "use strict";
  const URS = window.URS; if (!URS || !URS.arcade) return;
  const TAU = Math.PI * 2, rand = Math.random, S = 16;
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  const RED = 0, BLUE = 1;
  const INK = [{ line: "#ff2f3f", a: "#ffd0d0", b: "#ff6a62", c: "#d5272f", B: "#f0565a", d: "#b82e3c" }, { line: "#2346ff", a: "#cfe6ff", b: "#5b9dff", c: "#2a55e0", B: "#4a86f0", d: "#2a55c4" }];

  URS.arcade.add("painted-crowns", { pixel: 190, action: "Swap colour", make: function (env) {
    const g = { score: 0, lives: 5, maxLives: 5, note: "", over: false }, sp = env.sprites;
    const hero = INK.map(function (k) { return sp.outlined(sp.HERO, { B: k.B, b: k.d }, k.line); });
    const cast = [sp.OOZE, sp.BONES, sp.FLAKKER].map(function (s) { return INK.map(function (k) { return { on: sp.outlined(s, { a: k.a, b: k.b, c: k.c }, k.line), hot: sp.outlined(s, { a: "#fff", b: "#fff", c: "#fff", k: "#fff", W: "#fff" }, "#fff") }; }); });
    let W = 0, H = 0, cols = 0, rows = 0, padX = 0, padY = 0, attract = true, R, seed = 0, room = 0, wall, floor, dark;
    let me, foes, shots, bones, bits, nums, ink, t, open, iris, shake, chain, chainT, pots;

    function solid(x, y) { const i = Math.floor((x - padX) / S), j = Math.floor((y - padY) / S); return i < 0 || j < 0 || i >= cols || j >= rows || wall[j * cols + i] > 0; }
    function free(x, y, r) { return !solid(x - r, y - r) && !solid(x + r, y - r) && !solid(x - r, y + r) && !solid(x + r, y + r); }
    function move(o, dx, dy, r) { let ok = true; if (free(o.x + dx, o.y, r)) o.x += dx; else ok = false; if (free(o.x, o.y + dy, r)) o.y += dy; else ok = false; return ok; }

    /* ---------- a room from the seed ---------- */
    function grow() {
      cols = Math.ceil(W / S); rows = Math.ceil(H / S); if (cols % 2 === 0) cols++; if (rows % 2 === 0) rows++;
      padX = Math.round((W - cols * S) / 2); padY = Math.round((H - rows * S) / 2);
      R = env.rng(seed + room * 7919); wall = new Uint8Array(cols * rows);
      const at = function (i, j, v) { if (i >= 0 && j >= 0 && i < cols && j < rows) wall[j * cols + i] = v; }, mi = cols >> 1, mj = rows >> 1;
      const edge = 1 + (padY < -8 ? 1 : 0), ex = 1 + (padX < -8 ? 1 : 0);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (i < ex || j < edge || i >= cols - ex || j >= rows - edge) at(i, j, 1);
      const n = Math.round(cols * rows / 74), style = R() * 3 | 0;
      for (let k = 0; k < n; k++) {
        const w = 1 + (R() * 2 | 0), h = 1 + (R() * 2.6 | 0), i = ex + 2 + (R() * Math.max(1, mi - ex - 3) | 0), j = edge + 2 + (R() * Math.max(1, rows - edge * 2 - 4 - h) | 0);
        for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) {
          if (Math.abs(i + a - mi) < 3 && Math.abs(j + b - mj) < 3) continue;
          at(i + a, j + b, 1); if (style !== 1) at(cols - 1 - i - a, j + b, 1); if (style !== 0) at(cols - 1 - i - a, rows - 1 - j - b, 1);
        }
      }
      // Doors in the four walls: shut (2) until the room is clear.
      for (let q = -1; q <= 1; q++) { for (let e = 0; e < edge; e++) { at(mi + q, e, 2); at(mi + q, rows - 1 - e, 2); } for (let e = 0; e < ex; e++) { at(e, mj + q, 2); at(cols - 1 - e, mj + q, 2); } }
      // Fill any pocket that cannot be reached from the middle.
      const seen = new Uint8Array(cols * rows), q = [mj * cols + mi]; seen[q[0]] = 1; wall[q[0]] = 0;
      while (q.length) { const k = q.pop(); [k - 1, k + 1, k - cols, k + cols].forEach(function (o) { if (o >= 0 && o < seen.length && !seen[o] && !wall[o]) { seen[o] = 1; q.push(o); } }); }
      for (let k = 0; k < wall.length; k++) if (!wall[k] && !seen[k]) wall[k] = 1;
      paintFloor();
    }
    function paintFloor() {
      const palette = [["#9b2530", "#7d1b26", "#5a121d", "#1c070d"], ["#2c5d99", "#1f467a", "#15315a", "#060d1c"], ["#7a4f2c", "#5f3b20", "#432815", "#140b05"]][room % 3], ground = [["#3a3840", "#45434c", "#4f4d57"], ["#1c2740", "#24314e", "#2c3b5c"], ["#38291f", "#443327", "#503d2f"]][room % 3];
      floor = document.createElement("canvas"); floor.width = cols * S; floor.height = rows * S; const x = floor.getContext("2d"); x.fillStyle = ground[0]; x.fillRect(0, 0, floor.width, floor.height);
      const n = env.rng(seed + room * 31 + 5);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const px = i * S, py = j * S, r = n();
        if (r < 0.2) { x.fillStyle = ground[1]; x.fillRect(px + 1, py + 2, 14, 6); x.fillStyle = ground[2]; x.fillRect(px + 2, py + 2, 12, 1); }
        else if (r < 0.32) { x.fillStyle = ground[1]; x.fillRect(px + 2, py + 3, 6, 5); x.fillRect(px + 9, py + 8, 5, 5); }
        else if (r < 0.37) { x.fillStyle = "rgba(0,0,0,.28)"; x.fillRect(px + 5, py + 6, 3, 1); x.fillRect(px + 7, py + 7, 3, 1); }
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        if (wall[j * cols + i] !== 1) continue; const px = i * S, py = j * S, below = j + 1 < rows && wall[(j + 1) * cols + i] !== 1;
        x.fillStyle = palette[0]; x.fillRect(px, py, S, S); x.fillStyle = palette[1]; x.fillRect(px, py + S - 1, S, 1); if ((i * 3 + j) % 4 === 0) x.fillRect(px + 3, py + 4, 6, 1);
        if (below) { x.fillStyle = palette[3]; x.fillRect(px, py + 5, S, 11); x.fillStyle = palette[2]; for (let b = 0; b < 2; b++) for (let q = 0; q < 3; q++) { const bx = q * 8 - (b ? 4 : 0); x.fillRect(px + Math.max(0, bx), py + 6 + b * 5, Math.min(7, S - Math.max(0, bx), bx + 7 - Math.max(0, bx) + 0), 4); } x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(px, py + S, S, 3); }
      }
    }
    function spot(away) { for (let k = 0; k < 60; k++) { const x = padX + (1.5 + R() * (cols - 3)) * S, y = padY + (1.5 + R() * (rows - 3)) * S; if (free(x, y, 7) && Math.hypot(x - me.x, y - me.y) > away) return [x, y]; } return null; }
    function enter() {
      grow(); foes = []; shots = []; bones = []; ink = []; pots = []; open = false;
      me.x = padX + cols * S / 2; me.y = padY + rows * S / 2; me.safe = 1.2;
      const n = Math.min(11, (attract ? 9 : 4) + room);
      for (let i = 0; i < n; i++) { const p = spot(58); if (p) { const k = i % 3 === 2 && (room > 0 || attract) ? 2 : i % 2; foes.push({ k: k, c: R() < 0.5 ? RED : BLUE, x: p[0], y: p[1], vx: 0, vy: 0, hp: [30, 24, 42][k] + room * 4, max: [30, 24, 42][k] + room * 4, f: 1 + R() * 1.6, s: R() * 9, hot: 0, shut: 0 }); } }
      for (let i = 0; i < 4; i++) { const p = spot(30); if (p) pots.push({ x: p[0], y: p[1] }); }
    }

    g.resize = function (w, h) { const was = W + "x" + H; W = w; H = h; dark = null; if (me && was !== W + "x" + H) enter(); };
    g.reset = function (a) {
      attract = a; g.score = 0; g.lives = g.maxLives; g.over = false; seed = a ? 1046072628 : (rand() * 2147483647) | 0; room = 0; t = 0; iris = 0; shake = 0; chain = 0; chainT = 0; bits = []; nums = [];
      me = { x: 0, y: 0, vx: 0, vy: 0, a: 0, c: BLUE, fire: 0, safe: 1.2, step: 0, swapT: 0, face: 1 }; enter();
    };
    function mult() { return 1 + Math.min(8, chain / 4 | 0); }
    function spark(x, y, n, col, s) { for (let i = 0; i < n && bits.length < 260; i++) { const a = rand() * TAU, v = (0.2 + rand()) * s; bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.25 + rand() * 0.4, c: col }); } }
    function swap() { me.c ^= 1; me.swapT = 0.28; spark(me.x, me.y, 18, INK[me.c].line, 90); env.sfx("swap"); }
    function hurt() { if (me.safe > 0) return; me.safe = 1.3; shake = 1; chain = 0; spark(me.x, me.y, 22, "#fff", 110); env.sfx("hurt"); if (!attract) { g.lives--; if (g.lives <= 0) g.over = true; } }
    function sees(x1, y1, x2, y2) { const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 6); for (let i = 1; i < n; i++) if (solid(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) return false; return true; }
    function target() { let b = null, d = 1e9; for (const f of foes) { const q = Math.hypot(f.x - me.x, f.y - me.y) + (sees(me.x, me.y, f.x, f.y) ? 0 : 400) + (f.c === me.c ? 34 : 0); if (q < d) { d = q; b = f; } } return b; }

    g.update = function (dt, inp) {
      t += dt; if (iris > 0) { const was = iris; iris -= dt * 2.4; if (was > 0.5 && iris <= 0.5) { room++; enter(); } if (iris < 0) iris = 0; if (was > 0.5) return; }
      const near = target(); let mx = inp.x, my = inp.y, act = inp.action, fire = !!near;
      if (attract) {
        mx = my = 0; if (near) {
          const dx = near.x - me.x, dy = near.y - me.y, d = Math.hypot(dx, dy) || 1, see = sees(me.x, me.y, near.x, near.y), want = see ? (d > 88 ? 1 : d < 62 ? -1 : 0) : 1, turn = Math.sin(t * 0.7) > 0 ? 1 : -1; mx = dx / d * want - dy / d * turn * 0.8; my = dy / d * want + dx / d * turn * 0.8;
          for (const b of bones) { const q = Math.hypot(b.x - me.x, b.y - me.y); if (q < 36) { mx += (me.x - b.x) / q * 1.5; my += (me.y - b.y) / q * 1.5; } }
          if (near.c === me.c && me.swapT <= -0.5) act = true;
        } else { mx = padX + cols * S / 2 - me.x; my = padY - me.y; }
        const d = Math.hypot(mx, my); if (d > 1) { mx /= d; my /= d; }
      }
      me.swapT -= dt; me.safe -= dt; if (act) swap();
      if (!attract && inp.device === "mouse" && inp.mouse) me.a = Math.atan2(inp.py - me.y, inp.px - me.x);
      else if (!attract && Math.hypot(inp.aimX, inp.aimY) > 0.3) me.a = Math.atan2(inp.aimY, inp.aimX);
      else if (near) me.a = Math.atan2(near.y - me.y, near.x - me.x);
      if (!attract && inp.device === "mouse") fire = foes.length > 0;
      const k = 1 - Math.exp(-dt * 18); me.vx += (mx * 92 - me.vx) * k; me.vy += (my * 92 - me.vy) * k; move(me, me.vx * dt, me.vy * dt, 5);
      if (inp.device === "touch" && !attract) { const n = 3; for (let i = 0; i < n; i++) move(me, inp.dragX * 1.15 / n, inp.dragY * 1.15 / n, 5); if (inp.dragX || inp.dragY) me.step += dt * 9; }
      if (Math.hypot(me.vx, me.vy) > 12) me.step += dt * 9; me.face = Math.cos(me.a) < 0 ? -1 : 1;
      me.fire -= dt; if (fire && me.fire <= 0) { me.fire = 0.17; const a = me.a + (rand() - 0.5) * 0.06; shots.push({ x: me.x + Math.cos(a) * 11, y: me.y + 2 + Math.sin(a) * 11, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235, c: me.c, l: 1.4 }); env.sfx("shot"); }
      chainT -= dt; if (chainT <= 0) chain = 0;

      for (let i = foes.length - 1; i >= 0; i--) {
        const f = foes[i]; f.hot -= dt; f.shut -= dt; f.f -= dt; f.s += dt; const dx = me.x - f.x, dy = me.y - f.y, d = Math.hypot(dx, dy) || 1; let v = 0, ax = dx / d, ay = dy / d;
        if (f.k === 0) v = Math.max(0, Math.sin(f.s * 4)) * 58; else if (f.k === 1) v = d > 70 ? 36 : 14; else { v = 15; const q = Math.sin(f.s * 0.8); ax = -ay * q; ay = dx / d * q; }
        for (const o of foes) if (o !== f) { const ox = f.x - o.x, oy = f.y - o.y, q = ox * ox + oy * oy; if (q < 240 && q > 0) { ax += ox / q * 7; ay += oy / q * 7; } }
        f.vx += (ax * v - f.vx) * Math.min(1, dt * 7); f.vy += (ay * v - f.vy) * Math.min(1, dt * 7); if (!move(f, f.vx * dt, f.vy * dt, 6)) f.s += dt;
        if (f.f <= 0) {
          if (f.k === 1 && sees(f.x, f.y, me.x, me.y)) { const a = Math.atan2(dy, dx); bones.push({ x: f.x, y: f.y, vx: Math.cos(a) * 88, vy: Math.sin(a) * 88, c: f.c, l: 3 }); f.f = 2; }
          else if (f.k === 2) { for (let q = 0; q < 9; q++) { const a = q / 9 * TAU + f.s; bones.push({ x: f.x, y: f.y, vx: Math.cos(a) * 58, vy: Math.sin(a) * 58, c: f.c, l: 3.4 }); } f.f = 2.7; } else f.f = 0.8;
        }
        if (d < 12) hurt();
        if (f.hp <= 0) { chain++; chainT = 3.4; g.score += [60, 80, 150][f.k] * mult(); spark(f.x, f.y, 26, INK[f.c].b, 120); for (let q = 0; q < 3; q++) ink.push({ x: f.x + (rand() - 0.5) * 12, y: f.y + (rand() - 0.5) * 12, l: 9 }); foes.splice(i, 1); env.sfx("boom"); }
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.l -= dt; s.x += s.vx * dt; s.y += s.vy * dt; let gone = s.l <= 0 || solid(s.x, s.y); if (gone) spark(s.x, s.y, 4, INK[s.c].b, 50);
        if (!gone) for (const f of foes) if (Math.abs(f.x - s.x) < 8 && Math.abs(f.y - s.y) < 8) {
          gone = true;
          if (f.c === s.c) { f.shut = 0.16; f.hp -= 1; spark(s.x, s.y, 3, "#ffffff", 60); env.sfx("ping"); }
          else { const hit = 8 + (rand() * 5 | 0); f.hp -= hit; f.hot = 0.07; f.vx += s.vx * 0.25; f.vy += s.vy * 0.25; nums.push({ x: f.x + (rand() - 0.5) * 8, y: f.y - 11, s: hit, l: 0.55 }); spark(s.x, s.y, 5, INK[s.c].b, 80); env.sfx("hit"); }
          break;
        }
        if (!gone) for (let q = pots.length - 1; q >= 0; q--) if (Math.hypot(pots[q].x - s.x, pots[q].y - s.y) < 8) { spark(pots[q].x, pots[q].y, 14, "#b06a3c", 80); ink.push({ x: pots[q].x, y: pots[q].y, l: 9 }); pots.splice(q, 1); gone = true; break; }
        if (gone) shots.splice(i, 1);
      }
      for (let i = bones.length - 1; i >= 0; i--) { const b = bones[i]; b.l -= dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.l <= 0 || solid(b.x, b.y)) { bones.splice(i, 1); continue; } if (Math.hypot(b.x - me.x, b.y - me.y) < 6) { bones.splice(i, 1); hurt(); } }
      for (let i = ink.length - 1; i >= 0; i--) { const p = ink[i], dx = me.x - p.x, dy = me.y - p.y, d = Math.hypot(dx, dy) || 1; p.l -= dt; if (d < 46) { p.x += dx / d * 130 * dt; p.y += dy / d * 130 * dt; } if (d < 8) { g.score += 10; ink.splice(i, 1); } else if (p.l <= 0) ink.splice(i, 1); }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.l -= dt; if (b.l <= 0) { bits.splice(i, 1); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.93; b.vy *= 0.93; }
      for (let i = nums.length - 1; i >= 0; i--) { nums[i].l -= dt; nums[i].y -= 22 * dt; if (nums[i].l <= 0) nums.splice(i, 1); }
      if (!foes.length && !open) { open = true; for (let q = 0; q < wall.length; q++) if (wall[q] === 2) wall[q] = 0; g.score += 200 * mult(); env.sfx("good"); me.wait = 0; }
      if (open && !iris) { me.wait += dt; const e = 10; if (me.x < padX + S + e || me.y < padY + S + e || me.x > padX + (cols - 1) * S - e || me.y > padY + (rows - 1) * S - e || (attract && me.wait > 2.2)) { iris = 1; if (!attract && g.lives < g.maxLives) g.lives++; } }
      shake = Math.max(0, shake - dt * 3); g.note = "Seed " + seed + "  Room " + (room + 1) + "  ×" + mult();
    };

    g.draw = function (c) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = "#07050b"; c.fillRect(0, 0, W, H); if (!floor) return;
      const sx = shake && !env.calm() ? Math.round((rand() - 0.5) * shake * 5) : 0; c.translate(sx, 0); c.drawImage(floor, padX, padY);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (wall[j * cols + i] === 2) { const x = padX + i * S, y = padY + j * S; c.fillStyle = "#15131c"; c.fillRect(x, y, S, S); c.fillStyle = "#8d8fa0"; c.fillRect(x + 2, y + 1, 2, 14); c.fillRect(x + 7, y + 1, 2, 14); c.fillRect(x + 12, y + 1, 2, 14); c.fillStyle = "#d8dae6"; c.fillRect(x + 2, y + 1, 1, 14); c.fillRect(x + 7, y + 1, 1, 14); c.fillRect(x + 12, y + 1, 1, 14); }
      for (const p of ink) { c.fillStyle = "#1a0830"; c.fillRect((p.x | 0) - 2, (p.y | 0) - 2, 5, 5); c.fillStyle = "#7a2fd0"; c.fillRect((p.x | 0) - 1, (p.y | 0) - 1, 3, 3); c.fillStyle = "#d9b3ff"; c.fillRect((p.x | 0) - 1, (p.y | 0) - 1, 1, 1); }
      for (const p of pots) { const x = p.x | 0, y = p.y | 0; c.fillStyle = "#2a130b"; c.fillRect(x - 6, y - 4, 12, 10); c.fillRect(x - 4, y - 7, 8, 14); c.fillStyle = "#7a4226"; c.fillRect(x - 5, y - 3, 10, 8); c.fillStyle = "#a8623a"; c.fillRect(x - 4, y - 3, 4, 5); c.fillStyle = "#c98a55"; c.fillRect(x - 3, y - 6, 6, 1); }
      const shadow = function (x, y, w) { c.fillStyle = "rgba(0,0,0,.34)"; c.fillRect(Math.round(x - w / 2), Math.round(y + 6), w, 2); };
      const row = foes.concat([me]).sort(function (a, b) { return a.y - b.y; });
      for (const f of row) {
        if (f === me) {
          if (me.safe > 0 && (t * 16 | 0) % 2 && !attract) continue; shadow(me.x, me.y + 1, 11); const im = hero[me.c], bob = Math.sin(me.step) > 0 ? 1 : 0;
          c.save(); c.translate(Math.round(me.x), Math.round(me.y) - bob); if (me.face < 0) c.scale(-1, 1); c.drawImage(im, -im.width >> 1, -im.height / 2 | 0); c.restore();
          c.save(); c.translate(Math.round(me.x), Math.round(me.y) + 2 - bob); c.rotate(me.a); c.fillStyle = "#1a1626"; c.fillRect(5, -2, 9, 5); c.fillStyle = "#aeb6d6"; c.fillRect(6, -1, 7, 2); c.fillStyle = INK[me.c].line; c.fillRect(12, -1, 2, 3); c.restore(); continue;
        }
        const im = cast[f.k][f.c], hop = f.k === 0 ? Math.max(0, Math.sin(f.s * 4)) * 4 : f.k === 1 ? (Math.sin(f.s * 9) > 0 ? 1 : 0) : Math.sin(f.s * 3) * 1.5; shadow(f.x, f.y, 10);
        const pic = f.hot > 0 ? im.hot : im.on; c.drawImage(pic, Math.round(f.x - pic.width / 2), Math.round(f.y - pic.height / 2 - hop));
        if (f.hp < f.max) { const x = Math.round(f.x) - 7, y = Math.round(f.y - pic.height / 2 - 4 - hop); c.fillStyle = "#120d18"; c.fillRect(x - 1, y - 1, 16, 4); c.fillStyle = "#5fd35a"; c.fillRect(x, y, Math.max(1, Math.round(14 * f.hp / f.max)), 2); }
        if (f.shut > 0) { c.strokeStyle = INK[f.c].a; c.lineWidth = 1; c.beginPath(); c.arc(f.x, f.y - hop, 10.5, 0, TAU); c.stroke(); }
      }
      for (const b of bones) { const x = Math.round(b.x), y = Math.round(b.y); c.fillStyle = INK[b.c].line; c.fillRect(x - 2, y - 1, 5, 3); c.fillRect(x - 1, y - 2, 3, 5); c.fillStyle = INK[b.c].a; c.fillRect(x - 1, y - 1, 3, 3); }
      for (const s of shots) { const x = Math.round(s.x), y = Math.round(s.y); c.fillStyle = INK[s.c].line; c.fillRect(x - 3, y - 2, 6, 4); c.fillRect(x - 2, y - 3, 4, 6); c.fillStyle = "#fff"; c.fillRect(x - 1, y - 1, 3, 3); }
      for (const b of bits) { c.fillStyle = b.c; c.fillRect(b.x | 0, b.y | 0, b.l > 0.35 ? 2 : 1, b.l > 0.35 ? 2 : 1); }
      for (const n of nums) sp.number(c, n.s, n.x, n.y, "#ffffff");

      /* lamp light: the room is lit from the hero in the colour being carried */
      const r = Math.max(W, H) * 0.62, l = c.createRadialGradient(me.x, me.y, 14, me.x, me.y, r); l.addColorStop(0, me.c ? "rgba(120,150,255,1)" : "rgba(255,150,130,1)"); l.addColorStop(0.22, me.c ? "rgba(190,198,255,1)" : "rgba(255,206,190,1)"); l.addColorStop(0.6, "rgba(150,140,170,1)"); l.addColorStop(1, "rgba(62,54,86,1)");
      c.globalCompositeOperation = "multiply"; c.fillStyle = l; c.fillRect(-8, -8, W + 16, H + 16); c.globalCompositeOperation = "source-over";
      if (me.swapT > 0) { c.globalAlpha = me.swapT * 2.4; c.strokeStyle = INK[me.c].line; c.lineWidth = 2; c.beginPath(); c.arc(me.x, me.y, (0.28 - me.swapT) * 150 + 8, 0, TAU); c.stroke(); c.globalAlpha = 1; }
      if (open && !iris && !attract) { const k = (t * 3 | 0) % 2, m = [padX + cols * S / 2, padY + rows * S / 2]; c.fillStyle = k ? "#ffe08a" : "#c99a3c"; const tri = function (x, y, dx, dy) { for (let q = 0; q < 5; q++) c.fillRect(Math.round(x + dx * q * 1 - (dx ? 0 : 4 - q)), Math.round(y + dy * q - (dy ? 0 : 4 - q)), dx ? 1 : 9 - q * 2, dy ? 1 : 9 - q * 2); }; tri(m[0], padY + S * 2.4, 0, -1); tri(m[0], padY + (rows - 2.4) * S, 0, 1); tri(padX + S * 2.4, m[1], -1, 0); tri(padX + (cols - 2.4) * S, m[1], 1, 0); }
      if (iris > 0) { const k = Math.abs(iris - 0.5) * 2, rr = k * Math.hypot(W, H) * 0.6; c.fillStyle = "#07050b"; c.beginPath(); c.rect(-9, -9, W + 18, H + 18); c.arc(me.x, me.y, rr, 0, TAU, true); c.fill(); }
      c.setTransform(1, 0, 0, 1, 0, 0);
    };
    return g;
  } });
})();

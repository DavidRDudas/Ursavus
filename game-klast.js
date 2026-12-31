/* Ursavus: a playable slice of KLAST. A tilted neon arena with a grid that
   bends under every hit, swarms that close in, survivors to rescue, and a
   guardian. Chain kills to raise the multiplier; each rescue upgrades the guns. */
(function () {
  "use strict";
  const URS = window.URS; if (!URS || !URS.arcade) return;
  const TAU = Math.PI * 2, rand = Math.random;
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  URS.arcade.add("klast", { pixel: 0, action: "Dash", make: function (env) {
    const g = { score: 0, lives: 3, maxLives: 3, note: "", over: false };
    let W = 0, H = 0, cx = 0, cy = 0, u = 1, hw = 800, hh = 500, attract = true;
    let ship, foes, shots, bits, enemyShots, pods, trail, boss, t, wave, spawnIn, chain, chainT, power, shake, flash, texts, nextBoss, kills;
    let cols = 0, rows = 0, gx, gy, ox, oy, vx, vy;
    const stars = []; for (let i = 0; i < 120; i++) stars.push([rand(), rand(), rand()]);

    /* soft dots, drawn once per colour */
    const dots = {};
    function dot(color) {
      if (dots[color]) return dots[color];
      const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, color); r.addColorStop(0.25, color.replace(/,1\)$/, ",.45)")); r.addColorStop(1, color.replace(/,1\)$/, ",0)"));
      x.fillStyle = r; x.fillRect(0, 0, 64, 64); return dots[color] = c;
    }
    const PINK = "rgba(255,62,142,1)", GOLD = "rgba(255,206,74,1)", ICE = "rgba(120,216,255,1)", VIOLET = "rgba(140,96,255,1)", GREEN = "rgba(110,255,150,1)", WHITE = "rgba(255,255,255,1)";

    /* the arena lies back from the viewer; everything is drawn through this */
    const TILT = 0.23, FLAT = 0.86;
    function sc(y) { return 1 / (1 - y / hh * TILT); }
    function X(x, y) { return cx + x * sc(y) * u; }
    function Y(y) { return cy + y * FLAT * sc(y) * u; }
    function unproject(px, py) { const q = (py - cy) / (FLAT * u); const y = q / (1 + q / hh * TILT); return [(px - cx) / (sc(y) * u), y]; }

    g.resize = function (w, h) {
      W = w; H = h; u = clamp(Math.sqrt(w * h) / 1240, 0.42, 1.15); cx = w / 2;
      hw = w * 0.465 / (u / (1 - TILT)); hh = h * 0.43 / (FLAT * u * (1 / (1 - TILT) + 1 / (1 + TILT)) / 2);
      cy = h / 2 - (1 / (1 - TILT) - 1 / (1 + TILT)) / 2 * hh * FLAT * u + 4;
      cols = Math.max(8, Math.round(hw * 2 / 84)); rows = Math.max(8, Math.round(hh * 2 / 84));
      const n = (cols + 1) * (rows + 1); gx = new Float32Array(n); gy = new Float32Array(n); ox = new Float32Array(n); oy = new Float32Array(n); vx = new Float32Array(n); vy = new Float32Array(n);
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const k = j * (cols + 1) + i; ox[k] = gx[k] = -hw + i / cols * hw * 2; oy[k] = gy[k] = -hh + j / rows * hh * 2; }
      if (ship) { ship.x = clamp(ship.x, -hw, hw); ship.y = clamp(ship.y, -hh, hh); }
    };
    function warp(x, y, power, r) {
      for (let k = 0; k < gx.length; k++) { const dx = gx[k] - x, dy = gy[k] - y, d = Math.hypot(dx, dy) + 1; if (d < r) { const f = power * (1 - d / r) / d; vx[k] += dx * f; vy[k] += dy * f; } }
    }

    g.reset = function (a) {
      attract = a; g.score = 0; g.lives = g.maxLives; g.over = false; g.note = "";
      ship = { x: 0, y: hh * 0.3, vx: 0, vy: 0, a: -Math.PI / 2, safe: 1.5, dash: 0, cool: 0, fire: 0 };
      foes = []; shots = []; bits = []; enemyShots = []; pods = []; trail = []; texts = []; boss = null; t = attract ? 40 : 0; wave = 0; spawnIn = 0.6; chain = 0; chainT = 0; power = attract ? 2 : 1; shake = 0; flash = 0; nextBoss = attract ? 14 : 38; kills = 0;
    };

    function spark(x, y, n, color, speed) {
      if (bits.length > 520) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) { const a = rand() * TAU, s = (0.25 + rand()) * speed; bits.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0.35 + rand() * 0.5, m: 0.85, c: color }); }
    }
    function edge() {
      const s = rand() * 4 | 0, q = rand() * 2 - 1;
      return s === 0 ? [q * hw, -hh] : s === 1 ? [q * hw, hh] : s === 2 ? [-hw, q * hh] : [hw, q * hh];
    }
    function spawn() {
      wave++; const hard = 1 + t / 40, kind = rand();
      if (foes.length > 110) return;
      if (kind < 0.55 || wave < 3) {
        const e = edge(), n = Math.round((8 + 5 * hard) * (attract ? 1.5 : 1));
        for (let i = 0; i < n; i++) foes.push({ k: 0, x: e[0] + (rand() - 0.5) * 170, y: e[1] + (rand() - 0.5) * 170, vx: 0, vy: 0, a: rand() * TAU, hp: 1, r: 15, s: 165 + rand() * 60 + 14 * hard, born: 0 });
      } else if (kind < 0.8) {
        for (let i = 0; i < 2 + hard; i++) { const e = edge(); foes.push({ k: 1, x: e[0], y: e[1], vx: 0, vy: 0, a: rand() * TAU, hp: 5, r: 27, s: 78, born: 0 }); }
      } else {
        for (let i = 0; i < 3 + hard; i++) { const e = edge(); foes.push({ k: 2, x: e[0], y: e[1], vx: 0, vy: 0, a: 0, hp: 2, r: 18, s: 60, wind: 0.8 + i * 0.22, born: 0 }); }
      }
      if (pods.length < 2 && rand() < 0.5) pods.push({ x: (rand() * 1.5 - 0.75) * hw, y: (rand() * 1.4 - 0.7) * hh, l: 11 });
    }
    function kill(f, i) {
      foes.splice(i, 1); kills++; chain++; chainT = 2.2; const m = mult();
      g.score += [50, 150, 120][f.k] * m; const c = f.k === 2 ? GOLD : PINK;
      spark(f.x, f.y, f.k === 1 ? 26 : 11, c, f.k === 1 ? 430 : 300); warp(f.x, f.y, f.k === 1 ? 5200 : 1700, f.k === 1 ? 260 : 170);
      env.sfx("boom");
      if (f.k === 1) for (let q = 0; q < 3; q++) foes.push({ k: 0, x: f.x + (rand() - 0.5) * 30, y: f.y + (rand() - 0.5) * 30, vx: (rand() - 0.5) * 500, vy: (rand() - 0.5) * 500, a: 0, hp: 1, r: 15, s: 200, born: 0.3 });
    }
    function mult() { return 1 + Math.min(9, chain / 10 | 0); }
    function hurt() {
      if (ship.safe > 0 || ship.dash > 0) return;
      spark(ship.x, ship.y, 60, ICE, 620); warp(ship.x, ship.y, 15000, 620); shake = 1; flash = 0.5; ship.safe = 2.2; chain = 0;
      for (let i = foes.length - 1; i >= 0; i--) { const f = foes[i]; if (Math.hypot(f.x - ship.x, f.y - ship.y) < 260) { spark(f.x, f.y, 6, PINK, 300); foes.splice(i, 1); } }
      enemyShots.length = 0; env.sfx("hurt");
      if (!attract) { g.lives--; power = Math.max(1, power - 1); if (g.lives <= 0) g.over = true; }
    }
    function nearest(x, y) { let b = null, d = 1e9; for (const f of foes) { const q = (f.x - x) ** 2 + (f.y - y) ** 2; if (q < d) { d = q; b = f; } } if (boss) { const q = (boss.x - x) ** 2 + (boss.y - y) ** 2; if (q < d * 1.6) { b = boss; d = q; } } return b ? [b, Math.sqrt(d)] : null; }

    g.update = function (dt, inp) {
      t += dt; let mx = inp.x, my = inp.y, dash = inp.action, aim = null;
      const near = nearest(ship.x, ship.y);
      if (attract) {
        // the pilot that flies the demo: away from what is close, along the wall, towards survivors
        let ax = -ship.x / hw * 0.7, ay = -ship.y / hh * 0.7;
        for (const f of foes) { const dx = ship.x - f.x, dy = ship.y - f.y, d = Math.hypot(dx, dy) + 1; if (d < 330) { const w = (330 - d) / 330 * 1.6; ax += dx / d * w - dy / d * w * 0.55; ay += dy / d * w + dx / d * w * 0.55; } }
        for (const s of enemyShots) { const dx = ship.x - s.x, dy = ship.y - s.y, d = Math.hypot(dx, dy) + 1; if (d < 170) { ax += dx / d * 1.6; ay += dy / d * 1.6; } }
        for (const p of pods) { const dx = p.x - ship.x, dy = p.y - ship.y, d = Math.hypot(dx, dy) + 1; ax += dx / d * 0.9; ay += dy / d * 0.9; }
        const d = Math.hypot(ax, ay) || 1; mx = ax / d; my = ay / d; dash = !!(near && near[1] < 70 && ship.cool <= 0);
      }
      if (inp.device === "touch" && !attract) { ship.x += inp.dragX / u * 1.35; ship.y += inp.dragY / u * 1.35 / FLAT; ship.vx *= 0.8; ship.vy *= 0.8; const d = Math.hypot(inp.dragX, inp.dragY); if (d > 0.5) { mx = inp.dragX / d * 0.01; my = inp.dragY / d * 0.01; } }
      if (!attract && inp.device === "mouse" && inp.mouse) { const p = unproject(inp.px, inp.py); aim = Math.atan2(p[1] - ship.y, p[0] - ship.x); }
      else if (!attract && Math.hypot(inp.aimX, inp.aimY) > 0.3) aim = Math.atan2(inp.aimY, inp.aimX);
      else if (near) aim = Math.atan2(near[0].y + near[0].vy * near[1] / 1500 - ship.y, near[0].x + near[0].vx * near[1] / 1500 - ship.x);
      if (aim !== null) { let d = aim - ship.a; d = Math.atan2(Math.sin(d), Math.cos(d)); ship.a += d * Math.min(1, dt * (attract ? 14 : 28)); }
      ship.cool -= dt; ship.dash -= dt; ship.safe -= dt;
      if (dash && ship.cool <= 0) {
        const d = Math.hypot(mx, my), dx = d ? mx / d : Math.cos(ship.a), dy = d ? my / d : Math.sin(ship.a);
        ship.vx = dx * 1650; ship.vy = dy * 1650; ship.dash = 0.2; ship.cool = 0.95; warp(ship.x, ship.y, 7000, 330); spark(ship.x, ship.y, 14, ICE, 260); env.sfx("dash");
      }
      if (ship.dash <= 0) { const k = 1 - Math.exp(-dt * 11); ship.vx += (mx * 560 - ship.vx) * k; ship.vy += (my * 560 - ship.vy) * k; }
      ship.x = clamp(ship.x + ship.vx * dt, -hw + 22, hw - 22); ship.y = clamp(ship.y + ship.vy * dt, -hh + 22, hh - 22);
      trail.push(ship.x - Math.cos(ship.a) * 20, ship.y - Math.sin(ship.a) * 20); if (trail.length > 44) trail.splice(0, 2);

      ship.fire -= dt;
      if (ship.fire <= 0 && (near || !attract)) {
        ship.fire = 0.105 - power * 0.006; const n = Math.min(5, 1 + (power >> 1) + (power > 4 ? 1 : 0));
        for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2), a = ship.a + s * 0.075 + (rand() - 0.5) * 0.02, ox2 = -Math.sin(ship.a) * s * 9, oy2 = Math.cos(ship.a) * s * 9; shots.push({ x: ship.x + Math.cos(a) * 26 + ox2, y: ship.y + Math.sin(a) * 26 + oy2, vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500 }); }
        env.sfx("shot");
      }
      spawnIn -= dt; if (spawnIn <= 0) { spawn(); spawnIn = boss ? 4.2 : attract ? 0.8 : Math.max(1.1, 3 - t / 45); }
      chainT -= dt; if (chainT <= 0 && chain) chain = 0;

      /* guardian */
      nextBoss -= dt;
      if (!boss && nextBoss <= 0) { boss = { x: 0, y: -hh * 0.45, vx: 0, vy: 0, hp: 150 + t, max: 150 + t, r: 74, a: 0, s: 0, fire: 2, born: 0 }; warp(0, -hh * 0.45, 26000, 900); texts.push({ x: 0, y: -hh * 0.45 - 110, s: "GUARDIAN", l: 1.8 }); }
      if (boss) {
        boss.born += dt; boss.a += dt * 0.7; const bx = Math.sin(t * 0.5) * hw * 0.55, by = -hh * 0.3 + Math.cos(t * 0.37) * hh * 0.35;
        boss.vx = (bx - boss.x) * 0.9; boss.vy = (by - boss.y) * 0.9; boss.x += boss.vx * dt; boss.y += boss.vy * dt; boss.fire -= dt;
        if (boss.fire <= 0) { boss.s++; const n = 18; for (let i = 0; i < n; i++) { const a = i / n * TAU + boss.s * 0.21; enemyShots.push({ x: boss.x + Math.cos(a) * 70, y: boss.y + Math.sin(a) * 70, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235 }); } boss.fire = boss.s % 4 ? 0.5 : 1.7; warp(boss.x, boss.y, 5000, 340); }
        if (Math.hypot(boss.x - ship.x, boss.y - ship.y) < boss.r + 12) hurt();
      }
      for (let i = enemyShots.length - 1; i >= 0; i--) { const s = enemyShots[i]; s.x += s.vx * dt; s.y += s.vy * dt; if (Math.abs(s.x) > hw || Math.abs(s.y) > hh) enemyShots.splice(i, 1); else if (Math.hypot(s.x - ship.x, s.y - ship.y) < 19) { if (ship.dash > 0) enemyShots.splice(i, 1); else { hurt(); break; } } }

      /* the swarm: chase, but keep a little distance from each other */
      for (let i = 0; i < foes.length; i++) {
        const f = foes[i]; f.born += dt; let dx = ship.x - f.x, dy = ship.y - f.y; const d = Math.hypot(dx, dy) + 0.1; dx /= d; dy /= d;
        if (f.k === 2) {
          f.wind -= dt; f.a = f.wind > 0 ? Math.atan2(dy, dx) : f.a;
          if (f.wind <= 0 && !f.go) { f.go = 1; f.vx = Math.cos(f.a) * 820; f.vy = Math.sin(f.a) * 820; }
          if (f.go && (Math.abs(f.x) > hw + 5 || Math.abs(f.y) > hh + 5)) { f.go = 0; f.wind = 0.9; f.vx = f.vy = 0; }
          if (!f.go) { f.vx += dx * 40 * dt; f.vy += dy * 40 * dt; }
        } else {
          let sx = 0, sy = 0; for (let j = i + 1; j < Math.min(foes.length, i + 14); j++) { const o = foes[j], qx = f.x - o.x, qy = f.y - o.y, q = qx * qx + qy * qy; if (q < 900 && q > 0.1) { const w = 26 / Math.sqrt(q); sx += qx * w; sy += qy * w; o.vx -= qx * w * 0.5; o.vy -= qy * w * 0.5; } }
          const wob = Math.sin(t * 2.2 + i) * 0.55, k = 1 - Math.exp(-dt * 3.4);
          f.vx += ((dx - dy * wob) * f.s + sx * 6 - f.vx) * k; f.vy += ((dy + dx * wob) * f.s + sy * 6 - f.vy) * k; f.a = f.k ? f.a + dt : Math.atan2(f.vy, f.vx);
        }
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (d < f.r + 13 && f.born > 0.25) { if (ship.dash > 0) { f.hp = 0; } else hurt(); }
      }
      for (let i = foes.length - 1; i >= 0; i--) if (foes[i] && foes[i].hp <= 0) kill(foes[i], i);

      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.x += s.vx * dt; s.y += s.vy * dt; let gone = Math.abs(s.x) > hw || Math.abs(s.y) > hh; if (gone) spark(s.x, s.y, 1, GOLD, 120);
        if (!gone && boss && Math.hypot(s.x - boss.x, s.y - boss.y) < boss.r + 6) {
          gone = true; boss.hp -= 1; boss.hit = 0.06; spark(s.x, s.y, 2, GOLD, 200); env.sfx("hit");
          if (boss.hp <= 0) { spark(boss.x, boss.y, 160, PINK, 900); spark(boss.x, boss.y, 80, GOLD, 620); warp(boss.x, boss.y, 42000, 1200); g.score += 5000 * mult(); texts.push({ x: boss.x, y: boss.y, s: "+" + (5000 * mult()).toLocaleString("en-US"), l: 1.6 }); shake = 1; boss = null; enemyShots.length = 0; nextBoss = 40; env.sfx("boom"); env.sfx("good"); }
        }
        if (!gone) for (let j = 0; j < foes.length; j++) { const f = foes[j], q = f.r + 9; if (Math.abs(f.x - s.x) < q && Math.abs(f.y - s.y) < q) { gone = true; if (--f.hp <= 0) kill(f, j); else { f.vx += s.vx * 0.12; f.vy += s.vy * 0.12; f.hit = 0.06; env.sfx("hit"); } break; } }
        if (gone) shots.splice(i, 1);
      }
      for (let i = pods.length - 1; i >= 0; i--) { const p = pods[i]; p.l -= dt; if (Math.hypot(p.x - ship.x, p.y - ship.y) < 48) { pods.splice(i, 1); power = Math.min(8, power + 1); g.score += 500 * mult(); chainT = 3; texts.push({ x: p.x, y: p.y - 30, s: "RESCUED", l: 1.1 }); spark(p.x, p.y, 26, GREEN, 330); env.sfx("good"); } else if (p.l <= 0) pods.splice(i, 1); }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.l -= dt; if (b.l <= 0) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.965; b.vy *= 0.965; }
      for (let i = texts.length - 1; i >= 0; i--) { texts[i].l -= dt; texts[i].y -= dt * 26; if (texts[i].l <= 0) texts.splice(i, 1); }
      for (let k = 0; k < gx.length; k++) { vx[k] = (vx[k] + (ox[k] - gx[k]) * 95 * dt) * 0.93; vy[k] = (vy[k] + (oy[k] - gy[k]) * 95 * dt) * 0.93; gx[k] += vx[k] * dt; gy[k] += vy[k] * dt; }
      shake = Math.max(0, shake - dt * 2.4); flash = Math.max(0, flash - dt * 2.4);
      g.note = "×" + mult();
    };

    function shape(c, x, y, r, a, n, k) { const s = sc(y) * u; c.beginPath(); for (let i = 0; i < n; i++) { const q = a + i / n * TAU, rr = k && i % 2 ? r * k : r; const px = X(x, y) + Math.cos(q) * rr * s, py = Y(y) + Math.sin(q) * rr * s * 0.92; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); }
    function stamp(c, color, x, y, r, al) { const s = sc(y) * u * r; c.globalAlpha = al; c.drawImage(dot(color), X(x, y) - s, Y(y) - s, s * 2, s * 2); }
    const SHIPPTS = [[30, 0], [4, 7], [-16, 26], [-9, 7], [-17, 5], [-17, -5], [-9, -7], [-16, -26], [4, -7]];

    g.draw = function (c) {
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#0b0524"); sky.addColorStop(0.6, "#170a3e"); sky.addColorStop(1, "#0c0528");
      c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.fillStyle = sky; c.fillRect(0, 0, W, H);
      c.fillStyle = "#cdd5ff"; for (const s of stars) { c.globalAlpha = 0.2 + s[2] * 0.5; c.fillRect(s[0] * W, s[1] * H, 1 + s[2], 1 + s[2]); }
      c.save(); if (shake && !env.calm()) c.translate((rand() - 0.5) * shake * 14, (rand() - 0.5) * shake * 14);

      /* grid */
      c.globalCompositeOperation = "lighter"; c.globalAlpha = 1; c.lineWidth = 1; c.strokeStyle = "rgba(96,104,255,.3)"; c.beginPath();
      const w1 = cols + 1;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const k = j * w1 + i; i ? c.lineTo(X(gx[k], gy[k]), Y(gy[k])) : c.moveTo(X(gx[k], gy[k]), Y(gy[k])); }
      for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) { const k = j * w1 + i; j ? c.lineTo(X(gx[k], gy[k]), Y(gy[k])) : c.moveTo(X(gx[k], gy[k]), Y(gy[k])); }
      c.stroke();
      c.fillStyle = "#9db4ff"; for (let k = 0; k < gx.length; k++) { const m = Math.min(1, (Math.abs(gx[k] - ox[k]) + Math.abs(gy[k] - oy[k])) / 34); c.globalAlpha = 0.34 + m * 0.66; const s = 1.2 + m * 2.4; c.fillRect(X(gx[k], gy[k]) - s / 2, Y(gy[k]) - s / 2, s, s); }

      /* the wall */
      const danger = boss ? "255,206,74" : "255,52,122";
      for (let pass = 0; pass < 3; pass++) {
        c.beginPath(); const n = 26, jit = pass < 2 ? 0 : 5;
        const pt = function (x, y, first) { const px = X(x, y) + (rand() - 0.5) * jit, py = Y(y) + (rand() - 0.5) * jit; first ? c.moveTo(px, py) : c.lineTo(px, py); };
        for (let i = 0; i <= n; i++) pt(-hw + i / n * hw * 2, -hh, !i); for (let i = 1; i <= n; i++) pt(hw, -hh + i / n * hh * 2); for (let i = 1; i <= n; i++) pt(hw - i / n * hw * 2, hh); for (let i = 1; i < n; i++) pt(-hw, hh - i / n * hh * 2); c.closePath();
        c.globalAlpha = 1; c.strokeStyle = "rgba(" + danger + "," + [0.1, 0.24, 0.95][pass] + ")"; c.lineWidth = [16, 7, 1.7][pass]; c.stroke();
      }

      for (const p of pods) { const b = p.l < 3 && Math.sin(t * 16) < 0 ? 0.3 : 1; stamp(c, GREEN, p.x, p.y, 70, 0.4 * b); c.globalAlpha = b; c.strokeStyle = "#8dffb0"; c.lineWidth = 2; shape(c, p.x, p.y, 24 + Math.sin(t * 4) * 3, 0, 24); c.stroke(); shape(c, p.x, p.y, 8, t * 2, 4); c.fillStyle = "#d8ffe4"; c.fill(); }

      /* bits as short streaks, by colour */
      for (const col of [PINK, GOLD, ICE, GREEN]) { c.strokeStyle = col; for (let q = 0; q < 2; q++) { c.beginPath(); for (const b of bits) if (b.c === col && (b.l > 0.35) === !!q) { const x = X(b.x, b.y), y = Y(b.y); c.moveTo(x, y); c.lineTo(X(b.x - b.vx * 0.035, b.y - b.vy * 0.035), Y(b.y - b.vy * 0.035)); } c.globalAlpha = q ? 0.95 : 0.45; c.lineWidth = q ? 1.8 : 1.2; c.stroke(); } }

      for (const f of foes) {
        const col = f.k === 2 ? GOLD : PINK; stamp(c, col, f.x, f.y, f.r * 2.5, Math.min(0.5, f.born * 2));
      }
      c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
      for (const f of foes) {
        if (f.hit > 0) f.hit -= 0.016;
        const hot = f.hit > 0;
        if (f.k === 0) { shape(c, f.x, f.y, f.r, f.a, 3); c.fillStyle = "#ff6db4"; c.fill(); c.strokeStyle = "#ffd0e6"; c.lineWidth = 1; c.stroke(); }
        else if (f.k === 1) { shape(c, f.x, f.y, f.r, f.a, 6); c.fillStyle = hot ? "#fff" : "#d32a72"; c.fill(); c.strokeStyle = "#ff9cc8"; c.lineWidth = 1.6; c.stroke(); shape(c, f.x, f.y, f.r * 0.5, -f.a, 6); c.stroke(); }
        else { shape(c, f.x, f.y, f.r * 1.15, f.a, 4, 0.42); c.fillStyle = hot ? "#fff" : "#ffcb3d"; c.fill(); if (f.wind > 0 && f.wind < 0.5) { c.strokeStyle = "rgba(255,214,92,.45)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(X(f.x, f.y), Y(f.y)); const ex = f.x + Math.cos(f.a) * 560, ey = clamp(f.y + Math.sin(f.a) * 560, -hh, hh); c.lineTo(X(ex, ey), Y(ey)); c.stroke(); } }
      }
      if (boss) {
        if (boss.hit > 0) boss.hit -= 0.016; const r = boss.r * Math.min(1, boss.born * 1.4);
        c.globalCompositeOperation = "lighter"; stamp(c, PINK, boss.x, boss.y, r * 2.4, 0.6); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
        shape(c, boss.x, boss.y, r, boss.a, 16, 0.76); c.fillStyle = boss.hit > 0 ? "#ff86bb" : "#5a0f3c"; c.fill(); c.strokeStyle = "#ff5da5"; c.lineWidth = 2.4; c.stroke();
        shape(c, boss.x, boss.y, r * 0.62, -boss.a * 1.6, 6); c.fillStyle = "#210a33"; c.fill(); c.strokeStyle = "#ffcb3d"; c.stroke(); shape(c, boss.x, boss.y, r * 0.26, boss.a * 3, 4); c.fillStyle = "#ffe9a8"; c.fill();
        shape(c, boss.x, boss.y, r * 1.28, 0, 40); c.strokeStyle = "rgba(255,255,255,.16)"; c.lineWidth = 4; c.stroke();
        const k = Math.max(0, boss.hp / boss.max), s = sc(boss.y) * u; c.beginPath(); c.ellipse(X(boss.x, boss.y), Y(boss.y), r * 1.28 * s, r * 1.28 * s * 0.92, 0, -Math.PI / 2, -Math.PI / 2 + k * TAU); c.strokeStyle = "#ffcb3d"; c.stroke();
      }
      c.globalCompositeOperation = "lighter";
      c.strokeStyle = "#fff2b8"; c.lineCap = "round"; c.lineWidth = 3.2 * u + 1; c.globalAlpha = 0.95; c.beginPath(); for (const s of shots) { c.moveTo(X(s.x, s.y), Y(s.y)); const bx = s.x - s.vx * 0.02, by = s.y - s.vy * 0.02; c.lineTo(X(bx, by), Y(by)); } c.stroke();
      c.strokeStyle = "rgba(255,190,60,.35)"; c.lineWidth = 9 * u + 2; c.stroke(); c.lineCap = "butt";
      for (const s of enemyShots) { stamp(c, PINK, s.x, s.y, 26, 0.95); stamp(c, WHITE, s.x, s.y, 9, 1); }

      /* ship */
      c.beginPath(); for (let i = 0; i < trail.length; i += 2) { const px = X(trail[i], trail[i + 1]), py = Y(trail[i + 1]); i ? c.lineTo(px, py) : c.moveTo(px, py); } c.globalAlpha = 0.3; c.strokeStyle = "#4bb8ff"; c.lineWidth = 9 * u; c.stroke(); c.globalAlpha = 0.8; c.lineWidth = 2.2; c.strokeStyle = "#c8efff"; c.stroke();
      stamp(c, ICE, ship.x, ship.y, 78, 0.34); if (ship.dash > 0) stamp(c, ICE, ship.x, ship.y, 130, 0.6);
      c.globalCompositeOperation = "source-over"; const on = ship.safe <= 0 || Math.sin(t * 34) > -0.2, s = sc(ship.y) * u * 1.12, ca = Math.cos(ship.a), sa = Math.sin(ship.a);
      if (on) {
        c.globalAlpha = 1; c.beginPath(); SHIPPTS.forEach(function (p, i) { const px = X(ship.x, ship.y) + (p[0] * ca - p[1] * sa) * s, py = Y(ship.y) + (p[0] * sa + p[1] * ca) * s * 0.92; i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); c.fillStyle = "#2b3080"; c.fill(); c.strokeStyle = "#dff4ff"; c.lineWidth = 1.7; c.stroke();
        c.beginPath(); c.moveTo(X(ship.x, ship.y) + 26 * ca * s, Y(ship.y) + 26 * sa * s * 0.92); c.lineTo(X(ship.x, ship.y) - 12 * ca * s, Y(ship.y) - 12 * sa * s * 0.92); c.strokeStyle = "#7fd4ff"; c.stroke();
      }
      if (ship.safe > 0) { c.strokeStyle = "rgba(160,226,255,.55)"; c.lineWidth = 1.5; shape(c, ship.x, ship.y, 40, 0, 30); c.stroke(); }
      if (!attract && chain > 0) { c.globalAlpha = clamp(chainT, 0, 1); c.strokeStyle = "#ffcb3d"; c.lineWidth = 2.5; c.beginPath(); c.ellipse(X(ship.x, ship.y), Y(ship.y), 46 * s, 42 * s, 0, -Math.PI / 2, -Math.PI / 2 + chainT / 2.2 * TAU); c.stroke(); }
      c.globalAlpha = 1; c.textAlign = "center"; c.font = "600 " + Math.round(clamp(W / 60, 13, 22)) + "px Inter,system-ui,sans-serif";
      for (const q of texts) { c.globalAlpha = clamp(q.l * 2, 0, 1); c.fillStyle = "#fff"; c.fillText(q.s, X(q.x, q.y), Y(q.y)); }
      c.restore();
      if (flash > 0 && !env.calm()) { c.globalAlpha = flash * 0.35; c.fillStyle = "#ff2f7d"; c.fillRect(0, 0, W, H); }
      c.globalAlpha = 1;
    };
    return g;
  } });
})();

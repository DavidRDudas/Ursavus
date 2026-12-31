/* Ursavus: a playable slice of SHATTERWING. Fly, and dash to leave a sheet of
   glass where you were; volleys that meet the glass go back to their fleet. */
(function () {
  "use strict";
  const URS = window.URS; if (!URS || !URS.arcade) return;
  const TAU = Math.PI * 2, rand = Math.random;
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  URS.arcade.add("shatterwing", { pixel: 270, action: "Mirror dash", make: function (env) {
    const g = { score: 0, lives: 4, maxLives: 4, note: "", over: false }, sp = env.sprites;
    const SHIP = sp.render(sp.SHIP), DRONE = sp.render(sp.DRONE), MOTH = sp.render(sp.MOTH), KING = sp.render(sp.SOVEREIGN);
    const HOT = [SHIP, DRONE, MOTH, KING].map(function (c, i) { return sp.render([sp.SHIP, sp.DRONE, sp.MOTH, sp.SOVEREIGN][i], null, "#ffffff"); });
    let W = 0, H = 0, L = 0, R = 0, attract = true, planet = null, stars = [];
    let ship, foes, fire, back, guns, glass, bits, t, waveIn, wave, king, chain, chainT, shake, nextKing, returned, tip;

    function makePlanet(r) {
      const c = document.createElement("canvas"); c.width = c.height = r * 2; const x = c.getContext("2d"), n = env.rng(77);
      const blobs = []; for (let i = 0; i < 26; i++) blobs.push([n() * 2 - 1, n() * 2 - 1, 0.1 + n() * 0.3, n() < 0.45]);
      for (let j = 0; j < r * 2; j++) for (let i = 0; i < r * 2; i++) {
        const u = (i - r + 0.5) / r, v = (j - r + 0.5) / r, d = u * u + v * v; if (d > 1) continue;
        const z = Math.sqrt(1 - d), lit = -u * 0.5 - v * 0.55 + z * 0.62, dith = ((i + j) & 1) * 0.07; let land = 0, cloud = 0;
        const su = u * (1.25 - z * 0.25), sv = v * (1.25 - z * 0.25);
        for (const b of blobs) { const q = Math.hypot(su - b[0], (sv - b[1]) * 1.5); if (q < b[2] + Math.sin(su * 17 + sv * 23) * 0.035) b[3] ? cloud = 1 : land = 1; }
        const k = lit + dith; let col = land ? ["#0d2b2f", "#17473f", "#2b6a4c", "#4a8558"] : ["#0a1b38", "#123560", "#1c5588", "#2f7fb0"];
        if (cloud && lit > 0.05) col = ["#22456a", "#4f7d9d", "#8fb7c9", "#cfe4ea"];
        x.fillStyle = col[k < 0.08 ? 0 : k < 0.36 ? 1 : k < 0.68 ? 2 : 3]; if (d > 0.955) x.fillStyle = "#7fd4f5"; x.fillRect(i, j, 1, 1);
      }
      return c;
    }

    g.resize = function (w, h) {
      W = w; H = h; const fw = Math.min(w, Math.max(230, Math.round(h * 1.02))); L = Math.round((w - fw) / 2); R = L + fw;
      planet = makePlanet(Math.round(clamp(h * 0.27, 36, 84)));
      stars = []; const n = Math.round(w * h / 620); for (let i = 0; i < n; i++) stars.push([rand() * w, rand() * h, 0.2 + rand() * rand() * 1.5]);
      if (ship) { ship.x = clamp(ship.x, L + 12, R - 12); ship.y = clamp(ship.y, 20, H - 12); }
    };
    g.reset = function (a) {
      attract = a; g.score = 0; g.lives = g.maxLives; g.over = false; g.note = "";
      ship = { x: W / 2, y: H * 0.78, vx: 0, vy: 0, safe: 1.4, dash: 0, cool: 0, dx: 1, dy: 0, fire: 0, bank: 0 };
      foes = []; fire = []; back = []; guns = []; glass = []; bits = []; t = 0; waveIn = 0.5; wave = 0; king = null; chain = 0; chainT = 0; shake = 0; nextKing = attract ? 9 : 26; returned = 0; tip = attract ? 0 : 5;
    };
    function mult() { return 1 + Math.min(8, chain / 6 | 0); }
    function spark(x, y, n, cols, s) { if (bits.length > 320) n >>= 1; for (let i = 0; i < n; i++) { const a = rand() * TAU, v = (0.2 + rand()) * s; bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.25 + rand() * 0.45, c: cols[rand() * cols.length | 0], s: rand() < 0.3 ? 2 : 1 }); } }
    const EMBER = ["#ffe08a", "#ff9c4a", "#f0563c", "#a8285e"], GLASS = ["#ffffff", "#b4f3ff", "#66e0ff", "#a78bff"];
    function shoot(x, y, a, v, c) { v *= attract ? 1 : Math.min(1, 0.7 + t / 130); fire.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: c || 0, g: 0 }); }

    function spawn() {
      wave++; const kind = wave % 4, w = R - L;
      if (kind === 1) for (let i = 0; i < 5; i++) foes.push({ k: 0, x: L + w * (0.18 + i * 0.16), y: -14 - Math.abs(i - 2) * 9, tx: 0, hp: 5, f: 1 + i * 0.12, s: i, v: 34, stop: H * 0.2 + Math.abs(i - 2) * 8, hot: 0 });
      else if (kind === 2) for (let i = 0; i < 6; i++) { const side = i & 1 ? 1 : -1; foes.push({ k: 1, x: side < 0 ? L - 14 - i * 9 : R + 14 + i * 9, y: H * (0.1 + (i >> 1) * 0.08), hp: 3, f: 0.9 + i * 0.2, s: i, side: side, hot: 0 }); }
      else if (kind === 3) for (let i = 0; i < 3; i++) foes.push({ k: 0, x: L + w * (0.25 + i * 0.25), y: -14, hp: 9, f: 0.8, s: 9 + i, v: 40, stop: H * (i === 1 ? 0.13 : 0.24), hot: 0, fan: 1 });
      else for (let i = 0; i < 7; i++) foes.push({ k: 1, x: L + w * (0.14 + i * 0.12), y: -12 - (i % 2) * 14, hp: 3, f: 1.1 + i * 0.14, s: i, dive: 1, hot: 0 });
    }
    function burst(f) {
      chain++; chainT = 2.6; g.score += (f.k ? 80 : 140) * mult(); spark(f.x, f.y, 18, EMBER, 95); env.sfx("boom");
    }
    function hurt() {
      if (ship.safe > 0 || ship.dash > 0) return; spark(ship.x, ship.y, 40, GLASS, 140); ship.safe = 2.2; chain = 0; shake = 1; fire.length = 0; env.sfx("hurt");
      if (!attract) { g.lives--; if (g.lives <= 0) g.over = true; }
    }
    function dash(dx, dy) {
      const d = Math.hypot(dx, dy); if (d < 0.05) { dx = ship.x < W / 2 ? 1 : -1; dy = 0; } else { dx /= d; dy /= d; }
      const len = clamp(H * 0.2, 46, 62); let x2 = clamp(ship.x + dx * len, L + 11, R - 11), y2 = clamp(ship.y + dy * len, 18, H - 11);
      ship.dash = 0.13; ship.cool = 0.62; ship.dx = (x2 - ship.x) / 0.13; ship.dy = (y2 - ship.y) / 0.13; ship.safe = Math.max(ship.safe, 0.24);
      // The sheet covers the whole wake and a little more, a few pixels ahead of the ship.
      const ex = dx * 9, ey = dy * 9, up = Math.abs(dy) < 0.75 ? -9 : 0;
      glass.push({ x1: ship.x - ex, y1: ship.y - ey + up, x2: x2 + ex, y2: y2 + ey + up, l: 2.5, hit: 0, grow: 0 }); if (glass.length > 3) glass.shift();
      env.sfx("dash");
    }

    /* the demo pilot looks a moment ahead and steps to the safest spot nearby */
    function pilot() {
      let best = 1e9, bx = 0, by = 0, threat = 0; const home = H * 0.78;
      for (let q = 0; q < 9; q++) {
        const a = q / 8 * TAU, dx = q === 8 ? 0 : Math.cos(a), dy = q === 8 ? 0 : Math.sin(a), nx = clamp(ship.x + dx * 26, L + 12, R - 12), ny = clamp(ship.y + dy * 26, H * 0.5, H - 14); let cost = Math.abs(ny - home) * 0.012;
        const f = king || foes[0]; if (f) cost += Math.abs(nx - f.x) * 0.006;
        for (const b of fire) for (const s of [0.1, 0.25, 0.42]) { const d = Math.hypot(b.x + b.vx * s - nx, b.y + b.vy * s - ny); if (d < 17) cost += (17 - d) * 0.35; }
        if (cost < best) { best = cost; bx = dx; by = dy; }
      }
      for (const b of fire) { const d = Math.hypot(b.x - ship.x, b.y - ship.y); if (b.vy > 0 && b.y < ship.y && d < 62 && Math.abs(b.x - ship.x) < 34) threat++; }
      return [bx, by, threat >= 3];
    }

    g.update = function (dt, inp) {
      t += dt; let mx = inp.x, my = inp.y, act = inp.action;
      if (attract) { const p = pilot(); mx = p[0] * 0.75; my = p[1] * 0.75; if (p[2] && ship.cool <= 0 && glass.length < 2) { act = true; mx = ship.x < (L + R) / 2 ? 1 : -1; my = (rand() - 0.5) * 0.3; } }
      ship.cool -= dt; ship.safe -= dt; ship.dash -= dt; tip -= dt;
      let wantX = mx, wantY = my;
      if (!attract && inp.device === "mouse" && !mx && !my) { const dx = inp.px - ship.x, dy = inp.py - ship.y, d = Math.hypot(dx, dy); if (d > 1.5) { const k = Math.min(1, d / 14); wantX = dx / d * k; wantY = dy / d * k; } }
      if (inp.device === "touch" && !attract && ship.dash <= 0) { ship.x += inp.dragX * 1.25; ship.y += inp.dragY * 1.25; if (Math.hypot(inp.dragX, inp.dragY) > 0.2) { ship.lx = inp.dragX; ship.ly = inp.dragY; } }
      if (act && ship.cool <= 0) { if (inp.device === "touch" && !attract) dash(ship.lx || 0, ship.ly || 0); else dash(wantX, wantY); }
      if (ship.dash > 0) { ship.x += ship.dx * dt; ship.y += ship.dy * dt; spark(ship.x, ship.y + 4, 2, GLASS, 26); }
      else { const v = !attract && inp.device === "mouse" ? 230 : 150, k = 1 - Math.exp(-dt * 16); ship.vx += (wantX * v - ship.vx) * k; ship.vy += (wantY * v - ship.vy) * k; ship.x += ship.vx * dt; ship.y += ship.vy * dt; }
      ship.x = clamp(ship.x, L + 11, R - 11); ship.y = clamp(ship.y, 18, H - 11);

      ship.fire -= dt; if (ship.fire <= 0) { ship.fire = 0.13; guns.push({ x: ship.x - 5, y: ship.y - 8 }, { x: ship.x + 5, y: ship.y - 8 }); env.sfx("shot"); }
      waveIn -= dt; if (waveIn <= 0 && !king) { spawn(); waveIn = attract ? 2.4 : Math.max(2.6, 5 - t / 40); }
      nextKing -= dt; if (nextKing <= 0 && !king) { king = { x: (L + R) / 2, y: -24, hp: 170 + t, max: 170 + t, f: 1.6, n: 0, hot: 0, r: 17 }; }
      chainT -= dt; if (chainT <= 0) chain = 0;

      for (let i = foes.length - 1; i >= 0; i--) {
        const f = foes[i]; f.hot -= dt; f.f -= dt;
        if (f.k === 0) { if (f.y < f.stop && t) f.y += f.v * dt; else f.y += 3 * dt; f.x += Math.sin(t * 1.3 + f.s) * 9 * dt; }
        else if (f.dive) { f.y += 46 * dt; f.x += Math.sin(t * 3 + f.s) * 34 * dt; }
        else { f.x -= f.side * 52 * dt; f.y += Math.sin(t * 2.4 + f.s) * 20 * dt + 5 * dt; }
        if (f.f <= 0 && f.y > 4 && f.y < H * 0.62) {
          const a = Math.atan2(ship.y - f.y, ship.x - f.x);
          if (f.fan) { for (let q = -3; q <= 3; q++) shoot(f.x, f.y + 5, Math.PI / 2 + q * 0.23, 62, 0); f.f = 2.1; }
          else if (f.k === 0) { for (let q = -1; q <= 1; q++) shoot(f.x, f.y + 5, a + q * 0.2, 72, 0); f.f = 1.9; }
          else { shoot(f.x, f.y + 3, a, 84, 1); f.f = 1.7; }
        }
        if (f.y > H + 20 || (f.k === 1 && !f.dive && (f.x < L - 90 || f.x > R + 90)) || (f.k === 0 && f.y > H * 0.7)) { foes.splice(i, 1); continue; }
        if (f.hp <= 0) { burst(f); foes.splice(i, 1); continue; }
        if (Math.hypot(f.x - ship.x, f.y - ship.y) < 12) hurt();
      }
      if (king) {
        const k = king; k.hot -= dt; k.f -= dt; if (k.y < H * 0.2) k.y += 32 * dt; else k.x += Math.cos(t * 0.8) * 30 * dt;
        if (k.f <= 0 && k.y > H * 0.12) {
          k.n++; const m = k.n % 12;
          if (m < 7) { for (let q = 0; q < 5; q++) shoot(k.x, k.y + 4, k.n * 0.37 + q / 5 * TAU, 66, q & 1); k.f = 0.2; }
          else if (m === 7) k.f = 0.7;
          else { const a = Math.atan2(ship.y - k.y, ship.x - k.x); for (let q = -4; q <= 4; q++) shoot(k.x, k.y + 8, a + q * 0.15, 86, 0); k.f = 0.62; }
        }
        if (k.hp <= 0) { for (let q = 0; q < 5; q++) spark(k.x + (rand() - 0.5) * 30, k.y + (rand() - 0.5) * 20, 26, EMBER, 150); g.score += 4000 * mult(); shake = 1; king = null; fire.length = 0; nextKing = 30; waveIn = 1.6; env.sfx("boom"); env.sfx("good"); }
        else if (Math.hypot(k.x - ship.x, k.y - ship.y) < 20) hurt();
      }
      const strike = function (x, y, dmg) {
        if (king && Math.abs(x - king.x) < 17 && Math.abs(y - king.y) < 11) { king.hp -= dmg; king.hot = 0.05; return true; }
        for (const f of foes) if (Math.abs(x - f.x) < (f.k ? 9 : 8) && Math.abs(y - f.y) < 7) { f.hp -= dmg; f.hot = 0.05; return true; }
        return false;
      };
      for (let i = guns.length - 1; i >= 0; i--) { const s = guns[i]; s.y -= 330 * dt; if (s.y < -6) guns.splice(i, 1); else if (strike(s.x, s.y, 1)) { spark(s.x, s.y, 2, GLASS, 40); guns.splice(i, 1); env.sfx("hit"); } }
      for (const m of glass) { m.l -= dt; m.hit -= dt; m.grow = Math.min(1, m.grow + dt * 9); } while (glass.length && glass[0].l <= 0) { const m = glass.shift(); for (let q = 0; q < 10; q++) spark(m.x1 + (m.x2 - m.x1) * rand(), m.y1 + (m.y2 - m.y1) * rand(), 1, GLASS, 34); }

      for (let i = fire.length - 1; i >= 0; i--) {
        const b = fire[i], x0 = b.x, y0 = b.y; b.x += b.vx * dt; b.y += b.vy * dt; let gone = b.x < L - 4 || b.x > R + 4 || b.y < -30 || b.y > H + 6;
        for (const m of glass) {
          const sx = m.x2 - m.x1, sy = m.y2 - m.y1, len = Math.hypot(sx, sy) || 1, nx = -sy / len, ny = sx / len;
          const a = (x0 - m.x1) * nx + (y0 - m.y1) * ny, c = (b.x - m.x1) * nx + (b.y - m.y1) * ny, along = ((b.x - m.x1) * sx + (b.y - m.y1) * sy) / len;
          if (along < -3 || along > len + 3 || (a > 0) === (c > 0) && Math.abs(c) > 2.2) continue;
          const dot = b.vx * nx + b.vy * ny; let vx = b.vx - 2 * dot * nx, vy = b.vy - 2 * dot * ny; const v = Math.hypot(vx, vy) || 1;
          back.push({ x: b.x, y: b.y, vx: vx / v * 210, vy: vy / v * 210, l: 2.4 }); m.hit = 0.1; m.l = Math.min(m.l + 0.05, 2.5); gone = true; returned++; g.score += 10 * mult(); chainT = Math.max(chainT, 1.4);
          spark(b.x, b.y, 3, GLASS, 60); env.sfx("glass"); break;
        }
        if (!gone) { const d = Math.hypot(b.x - ship.x, b.y - ship.y); if (d < 3.6) { hurt(); break; } if (d < 11 && !b.g) { b.g = 1; g.score += 5 * mult(); chainT = Math.max(chainT, 1); if (!attract) bits.push({ x: b.x, y: b.y, vx: 0, vy: -20, l: 0.2, c: "#fff", s: 1 }); } }
        if (gone) fire.splice(i, 1);
      }
      /* returned fire bends towards its sender */
      for (let i = back.length - 1; i >= 0; i--) {
        const b = back[i]; b.l -= dt; let to = king, d = king ? Math.hypot(king.x - b.x, king.y - b.y) : 1e9; for (const f of foes) { const q = Math.hypot(f.x - b.x, f.y - b.y); if (q < d) { d = q; to = f; } }
        if (to) { const v = Math.hypot(b.vx, b.vy), k = Math.min(1, dt * 5.5); b.vx += ((to.x - b.x) / d * v - b.vx) * k; b.vy += ((to.y - b.y) / d * v - b.vy) * k; const q = Math.hypot(b.vx, b.vy) || 1; b.vx *= 215 / q; b.vy *= 215 / q; }
        b.x += b.vx * dt; b.y += b.vy * dt; const s = strike(b.x, b.y, 4); if (s) { spark(b.x, b.y, 5, GLASS, 80); env.sfx("hit"); } if (s || b.l <= 0 || b.y < -12 || b.x < L - 12 || b.x > R + 12) back.splice(i, 1);
      }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.l -= dt; if (b.l <= 0) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.95; b.vy *= 0.95; }
      for (const s of stars) { s[1] += s[2] * 26 * dt; if (s[1] > H) { s[1] = 0; s[0] = rand() * W; } }
      shake = Math.max(0, shake - dt * 2.6); g.note = "×" + mult() + (returned ? "  " + returned + " returned" : "");
    };

    const put = function (c, im, x, y) { c.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height / 2)); };
    g.draw = function (c) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = "#060914"; c.fillRect(0, 0, W, H);
      if (shake && !env.calm()) c.translate(Math.round((rand() - 0.5) * shake * 5), Math.round((rand() - 0.5) * shake * 5));
      c.fillStyle = "#0a1020"; c.fillRect(L, 0, R - L, H);
      for (const s of stars) { c.fillStyle = s[2] > 1.1 ? "#dbe8ff" : s[2] > 0.6 ? "#7f8fb5" : "#3b4668"; c.fillRect(s[0] | 0, s[1] | 0, 1, 1); }
      const pr = planet.width / 2; c.globalAlpha = 0.58; c.drawImage(planet, Math.round(L + (R - L) * 0.24 - pr), Math.round(H * 0.44 - pr + Math.sin(t * 0.05) * 6)); c.globalAlpha = 1;
      /* bulkheads */
      for (const side of [0, 1]) {
        if (L < 10) break; const x0 = side ? R : L - 14, off = (t * 40 | 0) % 48;
        c.fillStyle = "#121a2c"; c.fillRect(x0, 0, 14, H); c.fillStyle = "#2a3752"; c.fillRect(side ? R : L - 1, 0, 1, H); c.fillRect(side ? R + 13 : L - 14, 0, 1, H);
        for (let y = -48 + off; y < H; y += 48) { c.fillStyle = "#1b2740"; c.fillRect(x0 + 3, y + 5, 8, 30); c.fillStyle = "#33456a"; c.fillRect(x0 + 3, y + 5, 8, 1); c.fillStyle = "#0b1120"; for (let q = 0; q < 4; q++) c.fillRect(x0 + 5, y + 10 + q * 5, 4, 2); c.fillStyle = "#66e0ff"; c.fillRect(x0 + 6, y + 40, 2, 1); }
      }
      c.save(); c.beginPath(); c.rect(L, 0, R - L, H); c.clip();
      for (const m of glass) {
        const n = 9, k = m.grow, sx = (m.x2 - m.x1) * k, sy = (m.y2 - m.y1) * k, len = Math.hypot(sx, sy) || 1, nx = sy / len, ny = -sx / len, up = ny <= 0 ? 1 : -1, a = Math.min(1, m.l * 1.6);
        c.globalAlpha = a * (m.hit > 0 ? 0.62 : 0.3);
        for (let i = 0; i < n; i++) { const p = i / n, q = (i + 1) / n, h1 = 4 + (i * 7 % 5) * 1.7, h2 = 3 + (i * 3 % 4) * 2; c.fillStyle = i % 3 === 0 ? "#cfc3ff" : i % 3 === 1 ? "#5fc9ee" : "#8fe9ff"; c.beginPath(); c.moveTo(m.x1 + sx * p, m.y1 + sy * p); c.lineTo(m.x1 + sx * q, m.y1 + sy * q); c.lineTo(m.x1 + sx * q + nx * h2 * up, m.y1 + sy * q + ny * h2 * up); c.lineTo(m.x1 + sx * p + nx * h1 * up, m.y1 + sy * p + ny * h1 * up); c.fill(); }
        c.globalAlpha = a; c.fillStyle = m.hit > 0 ? "#ffffff" : "#c9f6ff"; const steps = Math.ceil(len); for (let i = 0; i <= steps; i++) c.fillRect(Math.round(m.x1 + sx * i / steps), Math.round(m.y1 + sy * i / steps), 1, i % 7 === 3 ? 2 : 1);
      }
      c.globalAlpha = 1;
      for (const s of guns) { c.fillStyle = "#2a9fcb"; c.fillRect(s.x | 0, s.y | 0, 1, 6); c.fillStyle = "#d9fbff"; c.fillRect(s.x | 0, s.y | 0, 1, 3); }
      for (const f of foes) put(c, f.hot > 0 ? HOT[f.k + 1] : f.k ? MOTH : DRONE, f.x, f.y);
      if (king) { put(c, king.hot > 0 ? HOT[3] : KING, king.x, king.y); const w = 40, k = Math.max(0, king.hp / king.max); c.fillStyle = "#1b2740"; c.fillRect((king.x - w / 2) | 0, (king.y - 16) | 0, w, 2); c.fillStyle = "#ffb347"; c.fillRect((king.x - w / 2) | 0, (king.y - 16) | 0, Math.round(w * k), 2); }
      for (const b of fire) {
        const x = Math.round(b.x), y = Math.round(b.y);
        if (b.c) { c.fillStyle = "#a8285e"; c.fillRect(x - 2, y - 1, 5, 3); c.fillRect(x - 1, y - 2, 3, 5); c.fillStyle = "#ffd0a0"; c.fillRect(x - 1, y - 1, 3, 3); }
        else { c.fillStyle = "#7a4bd0"; c.fillRect(x - 2, y - 2, 5, 3); c.fillRect(x - 1, y + 1, 3, 2); c.fillStyle = "#f3e6ff"; c.fillRect(x - 1, y - 2, 3, 2); c.fillRect(x, y, 1, 2); }
      }
      for (const b of back) { const v = Math.hypot(b.vx, b.vy) || 1; for (let q = 0; q < 6; q++) { c.fillStyle = ["#ffffff", "#d9fbff", "#8fe9ff", "#36bfe6", "#1b6fa8", "#174a7c"][q]; const s = q < 2 ? 2 : 1; c.fillRect(Math.round(b.x - b.vx / v * q * 1.8), Math.round(b.y - b.vy / v * q * 1.8), s, s); } }
      for (const b of bits) { c.fillStyle = b.c; c.fillRect(b.x | 0, b.y | 0, b.s, b.s); }
      if (ship.safe <= 0 || ship.dash > 0 || (t * 18 | 0) % 2) {
        const f = (t * 24 | 0) % 3; c.fillStyle = "#ffb02e"; c.fillRect(Math.round(ship.x) - 6, Math.round(ship.y) + 8, 2, 3 + f); c.fillRect(Math.round(ship.x) + 5, Math.round(ship.y) + 8, 2, 3 + f); c.fillStyle = "#fff3c4"; c.fillRect(Math.round(ship.x) - 6, Math.round(ship.y) + 8, 2, 2); c.fillRect(Math.round(ship.x) + 5, Math.round(ship.y) + 8, 2, 2);
        if (ship.dash > 0) { c.globalAlpha = 0.35; put(c, HOT[0], ship.x - ship.dx * 0.03, ship.y - ship.dy * 0.03); c.globalAlpha = 1; }
        put(c, SHIP, ship.x, ship.y);
      }
      c.restore(); c.setTransform(1, 0, 0, 1, 0, 0);
    };
    return g;
  } });
})();

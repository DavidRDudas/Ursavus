/* Ursavus: playable stages. Each [data-stage] runs its game by itself, like a
   cabinet in attract mode, until someone presses Play. This file owns the loop,
   input (mouse, keys, touch, controller), the score line, sound and pausing;
   the games (game-*.js) only simulate and draw.

   A game is a function (env) => { resize(w, h), reset(attract), update(dt, input),
   draw(ctx, t), score, lives, maxLives, note, over } registered with
   URS.arcade.add(name, { pixel, action, make }).
   pixel   logical height to aim for; the picture is scaled up in whole steps
   action  the name of the one action button */
(function () {
  "use strict";
  const URS = window.URS = window.URS || {};
  const games = {}, stages = [];
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = window.matchMedia("(hover: none), (pointer: coarse)");
  const store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- sound: a few oscillators, silent until asked for ---------- */
  const sound = {
    on: store.get("urs-sound") === "1", ctx: null, out: null, noise: null, last: {},
    wake: function () {
      if (!this.on) return;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!this.ctx) {
        this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = 0.16;
        const squash = this.ctx.createDynamicsCompressor(); this.out.connect(squash); squash.connect(this.ctx.destination);
        const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate), d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noise = n;
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
    },
    tone: function (type, from, to, len, vol, delay) {
      const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + 0.02);
    },
    burst: function (freq, len, vol) {
      const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noise; f.type = "lowpass"; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(80, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      s.connect(f); f.connect(g); g.connect(this.out); s.start(t); s.stop(t + len);
    },
    play: function (name) {
      if (!this.on || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime, gap = { shot: 0.07, hit: 0.04, glass: 0.03, boom: 0.05 }[name] || 0;
      if (now - (this.last[name] || -1) < gap) return; this.last[name] = now;
      if (name === "shot") this.tone("square", 620, 240, 0.06, 0.07);
      else if (name === "hit") this.tone("triangle", 300, 140, 0.05, 0.16);
      else if (name === "ping") this.tone("sine", 1400, 1100, 0.08, 0.1);
      else if (name === "boom") { this.burst(1800, 0.26, 0.55); this.tone("sine", 160, 42, 0.24, 0.4); }
      else if (name === "dash") { this.burst(5200, 0.16, 0.22); this.tone("sawtooth", 180, 700, 0.12, 0.07); }
      else if (name === "glass") { const f = 1500 + Math.random() * 1300; this.tone("sine", f, f * 0.98, 0.28, 0.16); this.tone("sine", f * 1.51, f * 1.5, 0.18, 0.08); }
      else if (name === "swap") { this.tone("triangle", 330, 660, 0.09, 0.2); this.tone("triangle", 660, 990, 0.09, 0.14, 0.06); }
      else if (name === "good") { [523, 659, 784].forEach(function (f, i) { sound.tone("triangle", f, f, 0.13, 0.18, i * 0.07); }); }
      else if (name === "hurt") { this.burst(700, 0.3, 0.6); this.tone("sawtooth", 220, 55, 0.32, 0.22); }
      else if (name === "over") { [392, 330, 262, 196].forEach(function (f, i) { sound.tone("triangle", f, f * 0.98, 0.24, 0.2, i * 0.15); }); }
    }
  };

  /* ---------- helpers shared with the games ---------- */
  function rng(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function button(cls, text, fn) { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; }

  const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  const ACT = { Space: 1, KeyE: 1, ShiftLeft: 1, ShiftRight: 1, KeyJ: 1, Enter: 1 };
  const STEP = 1 / 60;
  let active = null;                      // the stage being played

  function Stage(box) {
    const name = box.getAttribute("data-stage"), def = games[name];
    const canvas = box.querySelector("canvas"), ctx = canvas.getContext("2d", { alpha: false });
    const self = { box: box, name: name, mode: "attract" };
    const bestKey = "urs-best-" + name;
    let W = 0, H = 0, scale = 1, seen = false, ready = false, raf = null, last = 0, bank = 0, clock = 0, best = +(store.get(bestKey) || 0);
    const keys = {}, touches = {};
    const input = { x: 0, y: 0, dragX: 0, dragY: 0, px: 0, py: 0, mouse: false, aimX: 0, aimY: 0, action: false, device: "keys" };

    /* the score line, built here so the page itself stays plain */
    const hud = el("div", "stage-hud"), score = el("span", "stage-score", "0"), life = el("span", "stage-life"), note = el("span", "stage-note");
    const left = el("div", "stage-hud-side"), right = el("div", "stage-hud-side");
    const mute = button("stage-btn", "", function () { sound.on = !sound.on; store.set("urs-sound", sound.on ? "1" : "0"); sound.wake(); stages.forEach(function (s) { s.labelSound(); }); if (sound.on) sound.play("good"); canvas.focus({ preventScroll: true }); });
    const quit = button("stage-btn", "Quit", function () { self.quit(); });
    left.append(life, score, note); right.append(mute, quit); hud.append(left, right); hud.hidden = true;
    const act = button("stage-action", def.action, function () {}); act.hidden = true; act.setAttribute("aria-hidden", "true"); act.tabIndex = -1;
    const card = el("div", "stage-card"); card.hidden = true;
    const say = el("p", "stage-say"); say.setAttribute("role", "status");
    const cardRow = el("div", "stage-card-row"), go = button("btn btn--primary", "", function () { if (self.mode === "over") self.play(); else self.resume(); });
    const out = button("btn", "Quit", function () { self.quit(); });
    cardRow.append(go); const shop = box.parentNode.querySelector(".steam-link"); let shopCopy = null;
    if (shop) { shopCopy = shop.cloneNode(true); cardRow.append(shopCopy); }
    cardRow.append(out); card.append(say, cardRow);
    box.append(hud, act, card);
    self.labelSound = function () { mute.textContent = sound.on ? "Sound on" : "Sound off"; mute.setAttribute("aria-pressed", String(sound.on)); };
    self.labelSound();

    const env = {
      rng: rng, sprites: URS.sprites, calm: function () { return motionQuery.matches; },
      sfx: function (n) { if (self.mode === "play") sound.play(n); }
    };
    const game = self.game = def.make(env);

    /* ---------- size ---------- */
    function resize() {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
      let cw, ch;
      if (def.pixel) {
        scale = Math.max(2, Math.round(h / def.pixel)); if (w / scale < 150) scale = Math.max(1, Math.floor(w / 150));
        cw = Math.ceil(w / scale); ch = Math.ceil(h / scale); W = cw; H = ch;
        canvas.style.width = cw * scale + "px"; canvas.style.height = ch * scale + "px";
      } else {
        let dpr = Math.min(window.devicePixelRatio || 1, 2); if (w * h * dpr * dpr > 3.2e6) dpr = Math.max(1, Math.sqrt(3.2e6 / (w * h)));
        scale = 1; cw = Math.round(w * dpr); ch = Math.round(h * dpr); W = w; H = h; canvas.style.width = "100%"; canvas.style.height = "100%";
        self.dpr = cw / w;
      }
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      ctx.imageSmoothingEnabled = !def.pixel;
      game.resize(W, H); if (ready) paint();
    }
    function paint() { if (!W) return; ctx.setTransform(def.pixel ? 1 : self.dpr, 0, 0, def.pixel ? 1 : self.dpr, 0, 0); game.draw(ctx, clock); }

    /* ---------- loop ---------- */
    function resting() { return self.mode === "attract" && (motionQuery.matches || (URS.motion && URS.motion.paused())); }
    function live() { return seen && !document.hidden && self.mode !== "paused" && !resting() && !(active && active !== self); }
    function frame(now) {
      raf = null; if (!live()) { last = 0; return; }
      let dt = last ? (now - last) / 1000 : STEP; last = now; bank = Math.min(bank + dt, STEP * 4);
      if (self.mode === "play") readPad();
      while (bank >= STEP) {
        bank -= STEP; clock += STEP; readMove(); game.update(STEP, input);
        input.action = false; input.dragX = input.dragY = 0;
      }
      paint();
      if (self.mode === "play") { showScore(); if (game.over) finish(); }
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (raf === null && live()) { last = 0; raf = requestAnimationFrame(frame); } }
    self.wake = wake;

    /* ---------- score line ---------- */
    let shown = "";
    function showScore() {
      const s = game.score + "|" + game.lives + "|" + game.note; if (s === shown) return; shown = s;
      score.textContent = game.score.toLocaleString("en-US"); note.textContent = game.note || "";
      if (life.childElementCount !== game.maxLives) { life.textContent = ""; for (let i = 0; i < game.maxLives; i++) life.append(el("i")); }
      [].forEach.call(life.children, function (n, i) { n.className = i < game.lives ? "" : "is-gone"; });
      life.setAttribute("aria-label", game.lives + " of " + game.maxLives + " lives");
    }

    /* ---------- modes ---------- */
    function set(mode) {
      self.mode = mode; box.setAttribute("data-mode", mode);
      const playing = mode === "play" || mode === "paused" || mode === "over";
      hud.hidden = !playing; act.hidden = !(mode === "play" && coarse.matches); card.hidden = !(mode === "paused" || mode === "over");
      active = playing ? self : active === self ? null : active;
      document.body.classList.toggle("is-playing", mode === "play");
      stages.forEach(function (s) { if (s !== self) s.wake(); });
    }
    self.play = function () {
      if (active && active !== self) active.quit();
      sound.wake(); clearInput(); game.reset(false); shown = ""; set("play"); showScore();
      const r = box.getBoundingClientRect(), head = document.querySelector(".site-head"), top = head ? head.offsetHeight : 0, off = r.top + r.height / 2 - (innerHeight + top) / 2;
      if (Math.abs(off) > 40 || r.top < top + 8) window.scrollBy({ top: off, behavior: motionQuery.matches ? "auto" : "smooth" });
      settling = performance.now() + 900;
      canvas.tabIndex = 0; canvas.focus({ preventScroll: true }); wake();
    };
    let settling = 0;
    self.pause = function () { if (self.mode !== "play" || performance.now() < settling) return; say.textContent = "Paused"; go.textContent = "Keep playing"; if (shopCopy) shopCopy.hidden = true; out.hidden = false; set("paused"); clearInput(); go.focus({ preventScroll: true }); };
    self.resume = function () { if (self.mode !== "paused") return; set("play"); sound.wake(); canvas.focus({ preventScroll: true }); wake(); };
    self.quit = function () {
      const was = self.mode; if (was === "attract") return;
      set("attract"); clearInput(); game.reset(true); canvas.tabIndex = -1; warm(resting() ? 420 : 60); paint(); wake();
      const p = box.querySelector("[data-play]"); if (p) p.focus({ preventScroll: true });
    };
    function finish() {
      const s = game.score, record = s > best; if (record) { best = s; store.set(bestKey, String(s)); }
      sound.play("over"); showScore();
      say.textContent = ""; say.append(el("strong", "", s.toLocaleString("en-US")), el("span", "", record ? "Your best run yet." : "Your best is " + best.toLocaleString("en-US") + "."));
      go.textContent = "One more run"; if (shopCopy) shopCopy.hidden = false;
      set("over"); setTimeout(function () { if (self.mode === "over") go.focus({ preventScroll: true }); }, 650);
    }
    function warm(n) { for (let i = 0; i < n; i++) { clock += STEP; game.update(STEP, input); } }

    /* ---------- input ---------- */
    function clearInput() { for (const k in keys) delete keys[k]; for (const k in touches) delete touches[k]; input.x = input.y = input.dragX = input.dragY = input.aimX = input.aimY = 0; input.action = false; padHeld = false; }
    function readMove() {
      if (self.mode !== "play" || input.device === "pad") return;
      let x = 0, y = 0; for (const k in keys) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; }
      const d = Math.hypot(x, y); input.x = d ? x / d : 0; input.y = d ? y / d : 0;
    }
    self.key = function (e, down) {
      if (self.mode === "over" || self.mode === "paused") { if (down && e.code === "Escape") self.quit(); return; }
      if (self.mode !== "play") return;
      if (e.code === "Escape") { if (down) self.quit(); return; }
      if (e.code === "KeyP") { if (down) self.pause(); return; }
      if (e.code === "KeyM") { if (down && !e.repeat) mute.click(); return; }
      if (e.target.closest && e.target.closest("button,a,input,textarea")) return;
      if (MOVE[e.code]) { e.preventDefault(); if (down) { keys[e.code] = 1; if (input.device !== "mouse") input.device = "keys"; } else delete keys[e.code]; }
      else if (ACT[e.code]) { e.preventDefault(); if (down && !e.repeat) input.action = true; }
    };
    function at(e) { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
    canvas.addEventListener("pointermove", function (e) {
      if (self.mode !== "play") return;
      const p = at(e);
      if (e.pointerType === "mouse" || e.pointerType === "pen") { input.px = p[0]; input.py = p[1]; input.mouse = true; input.device = "mouse"; }
      else if (touches[e.pointerId]) { const t = touches[e.pointerId]; input.dragX += (p[0] - t[0]); input.dragY += (p[1] - t[1]); touches[e.pointerId] = p; input.device = "touch"; input.mouse = false; }
    });
    canvas.addEventListener("pointerdown", function (e) {
      if (self.mode !== "play") return;
      e.preventDefault(); canvas.focus({ preventScroll: true }); const p = at(e);
      if (e.pointerType === "mouse" || e.pointerType === "pen") { input.px = p[0]; input.py = p[1]; input.mouse = true; input.device = "mouse"; input.action = true; }
      else { if (Object.keys(touches).length) input.action = true; touches[e.pointerId] = p; input.device = "touch"; input.mouse = false; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} }
    });
    const lift = function (e) { delete touches[e.pointerId]; };
    canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("contextmenu", function (e) { if (self.mode === "play") e.preventDefault(); });
    act.addEventListener("pointerdown", function (e) { e.preventDefault(); input.action = true; });

    let padHeld = false;
    function readPad() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : []; let p = null;
      for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { p = pads[i]; break; }
      if (!p) return;
      const dead = function (v) { return Math.abs(v || 0) < 0.22 ? 0 : v; }, b = p.buttons, on = function (i) { return !!(b[i] && b[i].pressed); };
      let x = dead(p.axes[0]) + (on(15) ? 1 : 0) - (on(14) ? 1 : 0), y = dead(p.axes[1]) + (on(13) ? 1 : 0) - (on(12) ? 1 : 0);
      const ax = dead(p.axes[2]), ay = dead(p.axes[3]), held = on(0) || on(1) || on(2) || on(3) || on(4) || on(5) || on(6) || on(7);
      if (x || y || ax || ay || held) { input.device = "pad"; input.mouse = false; }
      if (input.device !== "pad") return;
      const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } input.x = x; input.y = y; input.aimX = ax; input.aimY = ay;
      if (held && !padHeld) input.action = true; padHeld = held;
      if (on(9)) self.pause();
    }

    /* ---------- start ---------- */
    const playButton = box.querySelector("[data-play]");
    if (playButton) { playButton.hidden = false; playButton.addEventListener("click", function () { self.play(); }); }
    new IntersectionObserver(function (es) {
      const e = es[es.length - 1]; seen = e.isIntersecting;
      if (seen && !ready) { resize(); game.reset(true); ready = true; warm(resting() ? 420 : 200); paint(); box.classList.add("is-live"); }
      if (self.mode === "play" && e.intersectionRatio < 0.35) self.pause();
      wake();
    }, { threshold: [0, 0.01, 0.35, 0.5] }).observe(box);
    new ResizeObserver(function () { if (ready) resize(); }).observe(box);
    self.rest = function () { if (ready) { if (!resting()) wake(); } };
    set("attract");
    return self;
  }

  window.addEventListener("keydown", function (e) { if (active) active.key(e, true); });
  window.addEventListener("keyup", function (e) { if (active) active.key(e, false); });
  window.addEventListener("blur", function () { if (active) active.pause(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { if (active) active.pause(); } else stages.forEach(function (s) { s.wake(); }); });
  window.addEventListener("urs:motion", function () { stages.forEach(function (s) { s.rest(); }); });

  URS.arcade = {
    add: function (name, def) { games[name] = def; },
    stages: stages
  };
  // Runs once every deferred game file has registered itself.
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll("[data-stage]").forEach(function (box) { if (games[box.getAttribute("data-stage")]) stages.push(Stage(box)); }); });
})();

/* Ursavus: pixel art shared by the hero's blocks and the playable stages.
   Each sprite is rows of palette letters. "half" sprites hold the left side and
   the centre column; the right side is mirrored. */
(function () {
  "use strict";
  const URS = window.URS = window.URS || {};

  const SHIP = { // Shatterwing
    half: true,
    pal: { w: "#f3ecd2", g: "#b4bab6", d: "#66727f", c: "#36bfe6", b: "#1b6fa8", C: "#b4f3ff", y: "#ffb02e", k: "#16202e" },
    rows: [
      "..........w",
      "..........w",
      ".........wy",
      ".........wy",
      ".........ww",
      "........www",
      "........wwk",
      "k.......wkc",
      "w...gg..wkC",
      "w.ggwwg.gkc",
      "wggwwyggwkb",
      "kgwwwygwwwk",
      ".ggwwyggwww",
      ".dggggkgwww",
      ".cdgkckgwcc",
      ".ccd.y.dgww",
      "..cc.y..dgg",
      "...c.....dd"
    ]
  };

  const FIGHTER = { // Klast
    half: true,
    pal: { s: "#c3caf5", t: "#6a70b8", u: "#34376f", p: "#8a6bff", e: "#2fb4ff", E: "#d2f3ff" },
    rows: [
      "..........s",
      "..........s",
      ".........ts",
      ".........ts",
      "........tsu",
      "........tsu",
      ".......ttsu",
      ".......tssp",
      "......ttssp",
      ".....tttssp",
      "....ttttssu",
      "...tttttssu",
      "..tttttusuu",
      ".tttttuusuu",
      "tttttuuuteu",
      "tttuu..uEeu",
      "ttu.....eE.",
      "t.......e.."
    ]
  };

  const CROWN = { // Painted Crowns
    pal: {
      o: "#ffc13d", O: "#e08a1c", q: "#3aa0ff", W: "#ffffff",
      h: "#a9e4ff", i: "#3f9dff", j: "#1f55c8", v: "#d7a4ff", x: "#a044f0", z: "#5f1fb0"
    },
    rows: [
      "........o........",
      "..o.....o.....o..",
      "..oo...ooo...oo..",
      "..oooo.oqo.oooo..",
      "..ooooooqooooooo.",
      "..OOOOOOOOOOOOO..",
      ".................",
      "......hhhvvv.....",
      "....hhhiivvxxx...",
      "...hhiiiivvxxxz..",
      "...hiiiiivxxxxz..",
      "...hiiiiivxxxxz..",
      "...iWWiiivxxWWz..",
      "...iiWWiivxWWzz..",
      "....iiiiivxxxz...",
      "....ijiiivxxzz...",
      ".....jiiivxxz....",
      ".....jjiivxzz....",
      "......jiivxz.....",
      "......jjivzz.....",
      ".......jivz......",
      ".......jjzz......",
      "........jz......."
    ]
  };

  // The dungeon's hero in the bear hood. B and b take the current colour.
  const HERO = {
    pal: { k: "#140f1f", n: "#6b3f45", N: "#8f5a58", l: "#e9defa", B: "#4a86f0", b: "#2a55c4", p: "#d9b3ff" },
    rows: [
      ".lll....lll.",
      "lnnl....lnnl",
      "lnnllllllnnl",
      "lnNNNNNNNNnl",
      "lnNkkkkkkNnl",
      "lnkkpkkpkknl",
      "lnkkpkkpkknl",
      ".lkkkkkkkkl.",
      "..BBBBBBBB..",
      ".bBBBBBBBBb.",
      ".bBBBkkBBBb.",
      "..BBk..kBB..",
      "..kk....kk.."
    ]
  };
  // Enemies: a (light), b (mid), c (dark) take the enemy's colour.
  const OOZE = {
    pal: { a: "#ffb3e8", b: "#f04be0", c: "#e03a3a", k: "#2a0b22", W: "#ffffff" },
    rows: [
      "....cccc....",
      "..ccbbbbcc..",
      ".cbbaabbbbc.",
      ".cbabbbbbbc.",
      "cbbbbWkbWkbc",
      "cbbbbWkbWkbc",
      "cbbbbbbbbbbc",
      "cbbbbbbbbbbc",
      ".cccccccccc."
    ]
  };
  const BONES = {
    pal: { a: "#ffd0d0", b: "#ff7a7a", c: "#d93a3a", k: "#2a0b12" },
    rows: [
      "...cccc...",
      "..caaaac..",
      "..akaaka..",
      "..caaaac..",
      "...cbbc...",
      ".cbbaabbc.",
      "cb.baab.bc",
      "cb.cbbc.bc",
      ".c.baab.c.",
      "...bccb...",
      "..cb..bc..",
      "..bc..cb..",
      "..cc..cc.."
    ]
  };
  const FLAKKER = {
    pal: { a: "#e3b8ff", b: "#b05cf5", c: "#7a2fd0", k: "#190b2a", W: "#9fe0ff" },
    rows: [
      "...cccccc...",
      "..cbbbbbbc..",
      ".cbbaabWWbc.",
      ".cbabbbWkWc.",
      "cbbbbbbWWbc.",
      "cbbbabbbbbbc",
      "cbbbbbabbbbc",
      "cbabbbbbbabc",
      ".cbbbbbbbbc.",
      "..cb.cc.bc..",
      "..cc....cc.."
    ]
  };

  const DRONE = {
    half: true,
    pal: { g: "#8b97a6", w: "#cfd9e2", d: "#4a5563", c: "#66e0ff", b: "#2a7f9f", r: "#ff5c6c" },
    rows: [
      "g......",
      "gd...dr",
      ".gd.gww",
      "..dgwgg",
      "c.gwgbb",
      ".dgwgbc",
      "..gwgbc",
      "..dgwgg",
      "...dgww",
      ".....dd"
    ]
  };
  const MOTH = {
    half: true,
    pal: { a: "#ffb27a", b: "#f0563c", c: "#a8285e", d: "#5a1f6e", y: "#ffe08a", k: "#26102f" },
    rows: [
      "c......d.",
      "bc....dcd",
      "bbc..dcbk",
      "abbccdbby",
      ".abbbcbby",
      "..abbcbak",
      "...cbbbbk",
      "..cbc.dbb",
      ".cc....dc",
      ".c......d"
    ]
  };
  const SOVEREIGN = {
    half: true,
    pal: { o: "#ffb347", O: "#d9772a", y: "#ffe3a0", k: "#33160f", d: "#8a3d1c", c: "#66e0ff" },
    rows: [
      "...............o",
      "..............oy",
      ".o...........ooy",
      ".oo.........oooy",
      ".Ooo.......ooyoo",
      "..Oooo....Oooyoo",
      "..OOooo..OOooyoo",
      "...OOoooOOkkkooo",
      "o...OOooOkckcOoo",
      "oo..OOooOOkkkOoo",
      ".Ooo.OOooooooooo",
      ".OOooOOOoooooOkk",
      "..OOOOdOOoooOkkk",
      "...OOdddOOooOkyk",
      ".....dd.dOOooOkk",
      ".........dOOooOO",
      "..........ddOOOd",
      "............ddd."
    ]
  };

  // 3x5 numerals, one bitmask per row.
  const NUM = {
    "0": [7, 5, 5, 5, 7], "1": [2, 6, 2, 2, 7], "2": [7, 1, 7, 4, 7], "3": [7, 1, 3, 1, 7], "4": [5, 5, 7, 1, 1],
    "5": [7, 4, 7, 1, 7], "6": [7, 4, 7, 5, 7], "7": [7, 1, 2, 2, 2], "8": [7, 5, 7, 5, 7], "9": [7, 5, 7, 1, 7], "x": [0, 5, 2, 5, 0], "+": [0, 2, 7, 2, 0]
  };

  function rowsOf(sprite) {
    if (!sprite.half) return sprite.rows;
    return sprite.rows.map(function (r) { return r + r.slice(0, -1).split("").reverse().join(""); });
  }
  // A sprite as a small canvas. "swap" replaces palette entries; "flat" paints it one colour.
  function render(sprite, swap, flat) {
    const rows = rowsOf(sprite), h = rows.length, w = rows[0].length;
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"), pal = Object.assign({}, sprite.pal, swap || {});
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const col = pal[rows[j][i]];
      if (col) { x.fillStyle = flat || col; x.fillRect(i, j, 1, 1); }
    }
    return c;
  }
  // The sprite with a one-pixel outline in one colour, as the dungeon draws its cast.
  function outlined(sprite, swap, line) {
    const body = render(sprite, swap), ink = render(sprite, swap, line);
    const c = document.createElement("canvas"); c.width = body.width + 2; c.height = body.height + 2;
    const x = c.getContext("2d");
    [[0, 1], [2, 1], [1, 0], [1, 2]].forEach(function (o) { x.drawImage(ink, o[0], o[1]); });
    x.drawImage(body, 1, 1);
    return c;
  }
  function number(ctx, text, x, y, color) {
    text = String(text); x = Math.round(x - (text.length * 4 - 1) / 2); y = Math.round(y);
    ctx.fillStyle = "#0a0810";
    for (let pass = 0; pass < 2; pass++) {
      if (pass) ctx.fillStyle = color;
      for (let k = 0; k < text.length; k++) {
        const g = NUM[text[k]]; if (!g) continue;
        for (let r = 0; r < 5; r++) for (let b = 0; b < 3; b++) if (g[r] & (4 >> b)) ctx.fillRect(x + k * 4 + b + (pass ? 0 : 1), y + r + (pass ? 0 : 1), 1, 1);
      }
    }
  }

  URS.sprites = {
    SHIP: SHIP, FIGHTER: FIGHTER, CROWN: CROWN, HERO: HERO, OOZE: OOZE, BONES: BONES, FLAKKER: FLAKKER,
    DRONE: DRONE, MOTH: MOTH, SOVEREIGN: SOVEREIGN,
    rowsOf: rowsOf, render: render, outlined: outlined, number: number
  };
})();

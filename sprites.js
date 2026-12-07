// Bloodhound pixel art: sprites, breeds, and procedural grass / trees / mist.
// Everything is drawn at 16px per tile; the board canvas is 384x384 logical (24 tiles).
(function (root) {
  'use strict';
  const T = 16;

  // ---------- dog (faces right, 16x12, drawn at the bottom of the tile) ----------
  // b body, d shade, l chest/light, e ear, n eye/nose, . empty
  const DOG_TOP = [
    '................',
    '..........bbb...',
    '.........bbbbb..',
    '.........bnbbbb.',
    'd........ebbbbbn',
    '.d.......eebll..',
    '..dbbbbbbbebll..',
    '..bbbbbbbbbbll..',
    '..dbbbbbbbbbl...',
  ];
  const LEGS_STAND = ['..bd.bd...bd.bd.', '..bd.bd...bd.bd.', '..dd.dd...dd.dd.'];
  const LEGS_RUN   = ['..bd..bd.bd..bd.', '.bd....bdb....bd', '.dd.....dd.....d'];
  const wag = (rows) => rows.map((r, y) => y === 3 ? 'd' + r.slice(1) : y === 4 ? '.' + r.slice(1) : r);
  const DOG = {
    stand: DOG_TOP.concat(LEGS_STAND),
    run: DOG_TOP.concat(LEGS_RUN),
    wag: wag(DOG_TOP).concat(LEGS_STAND),
  };

  // ---------- deer (faces right, 16x14) ----------
  const DEER_TOP = [
    '...........a.a..',
    '..........a.aa..',
    '...........aa...',
    '...........bbb..',
    '..........bbnbb.',
    '..........ebbbbn',
    '...........bbl..',
    '..wbbbbbbbbbb...',
    '.wbbbbbbbbbbb...',
    '..lbbbbbbbbbl...',
  ];
  const DEER = {
    stand: DEER_TOP.concat(['...b.b....b.b...', '...b.b....b.b...', '...b.b....b.b...', '...d.d....d.d...']),
    run: DEER_TOP.concat(['...b..b..b..b...', '..b....bb....b..', '.b......b.....b.', '.d.......d.....d']),
  };
  const DEER_PAL = { b: '#b9804a', d: '#7d5230', l: '#e8d3b0', e: '#8f5f36', n: '#1e1712', a: '#e9dcc0', w: '#ffffff' };

  // ---------- the other animals (all face right; rows are bottom-aligned in the tile) ----------
  const legs = (stand, run) => ({ stand, run });
  const make = (top, l) => ({ stand: top.concat(l.stand), run: top.concat(l.run) });
  const RABBIT = make([
    '..........e.e...',
    '..........e.e...',
    '..........ebe...',
    '.........bbbb...',
    '.........bnbbn..',
    '...bbbbbbbbbb...',
    '..wbbbbbbbbbl...',
    '..bbbbbbbbbl....',
    '...bbbbbbbb.....',
  ], legs(['...dd....dd.....'], ['.dd.........dd..']));
  const BOAR = make([
    '...d.d.d........',
    '..dbbbbbbbe.....',
    '.dbbbbbbbbbe....',
    'dbbbbbbbbbbbbb..',
    '.bbbbbbbbbbnbbb.',
    '.bbbbbbbbbbbbbll',
    '.bbbbbbbbbbbbwll',
    '..bbbbbbbbbbbw..',
    '..bbbbbbbbbbb...',
  ], legs(['..dd.dd..dd.dd..', '..dd.dd..dd.dd..'], ['.dd..dd..dd..dd.', '.d....d.d.....d.']));
  const FOX = make([
    '...........e.e..',
    '...........bbb..',
    '..........bbbbb.',
    '..........bnbbbn',
    '...........lll..',
    'wbb.......bbl...',
    '.bbbbbbbbbbbl...',
    '..bbbbbbbbbbl...',
    '...bbbbbbbbb....',
  ], legs(['...d.d....d.d...', '...d.d....d.d...'], ['..d...d..d...d..', '.d.....dd.....d.']));
  const ELK = make([
    '.........a...a..',
    '.........aa.aa..',
    '..........a.a...',
    '..........aaa...',
    '...........bbb..',
    '..........bbnbb.',
    '..........ebbbbn',
    '..........mbbl..',
    '..wbbbbbbmmb....',
    '.wbbbbbbbbbbb...',
    '..lbbbbbbbbbb...',
    '...bbbbbbbbbl...',
  ], legs(['...b.b....b.b...', '...b.b....b.b...', '...b.b....b.b...', '...d.d....d.d...'],
          ['...b..b..b..b...', '..b....bb....b..', '.b......b.....b.', '.d.......d.....d']));
  const ANIMAL_ART = {
    deer:   { rows: DEER,   pal: DEER_PAL },
    rabbit: { rows: RABBIT, pal: { b: '#a58b6f', d: '#6e5a46', l: '#e9dfcf', e: '#8b7158', n: '#1e1712', w: '#ffffff' } },
    boar:   { rows: BOAR,   pal: { b: '#5b4636', d: '#3a2b20', e: '#4a382a', n: '#0f0b08', l: '#c4927a', w: '#f2ecd8' } },
    fox:    { rows: FOX,    pal: { b: '#d9692b', d: '#2a1d16', l: '#fbf2e4', e: '#2a1d16', n: '#1a120c', w: '#fbf2e4' } },
    elk:    { rows: ELK,    pal: { b: '#8a5a34', d: '#4d311c', l: '#d9bf98', e: '#6b4527', n: '#1e1712', a: '#efe3c6', w: '#efe3c6', m: '#4d311c' } },
  };

  // ---------- breeds (looks only) ----------
  const patterns = {
    patches: (x, y) => (x >= 4 && x <= 8 && y >= 6 && y <= 7) || (x === 9 && y === 4) || (x === 9 && y === 5) || (x === 3 && y === 8),
    stripes: (x, y) => y >= 6 && y <= 8 && x % 2 === 0,
    saddle: (x, y) => y >= 6 && y <= 7 && x >= 3 && x <= 9,
    spots: (x, y) => (x * 7 + y * 5) % 9 === 0,
  };
  const BREEDS = [
    { id: 'shaka', name: 'Shaka', pal: { b: '#efeee8', d: '#c3c5c2', l: '#ffffff', e: '#8e9399', n: '#1d1d1f', p: '#9aa0a6' }, pattern: 'patches' },
    { id: 'frank', name: 'Frank', pal: { b: '#8d9198', d: '#62666d', l: '#b8bcc2', e: '#4b4f56', n: '#1d1d1f' } },
    { id: 'rusty', name: 'Rusty', pal: { b: '#b8562b', d: '#80371a', l: '#dc8a58', e: '#6c2b13', n: '#1d1612' } },
    { id: 'moss', name: 'Moss', pal: { b: '#d9a94f', d: '#a97c2e', l: '#f1d494', e: '#b2832f', n: '#22190f' } },
    { id: 'bramble', name: 'Bramble', pal: { b: '#8f6c45', d: '#5b4228', l: '#c9a97c', e: '#4a3420', n: '#1d1612', p: '#4a3420' }, pattern: 'stripes' },
    { id: 'pepper', name: 'Pepper', pal: { b: '#f3f1ea', d: '#cfcdc6', l: '#ffffff', e: '#2a2826', n: '#1d1d1f', p: '#2a2826' }, pattern: 'spots' },
    { id: 'juniper', name: 'Juniper', pal: { b: '#2c2926', d: '#161412', l: '#bb7740', e: '#1f1c1a', n: '#0d0c0b' } },
    { id: 'clover', name: 'Clover', pal: { b: '#d38f4b', d: '#9c6128', l: '#fbf7ee', e: '#8c5626', n: '#1d1612', p: '#2e2a27' }, pattern: 'saddle' },
  ];
  const breed = (id) => BREEDS.find((b) => b.id === id) || BREEDS[0];

  function drawSprite(ctx, rows, pal, x, y, flip, pattern, alpha) {
    const w = rows[0].length;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < w; c++) {
        let ch = row[c];
        if (ch === '.') continue;
        if (pattern && pal.p && (ch === 'b' || ch === 'd') && pattern(c, r)) ch = 'p';
        ctx.fillStyle = pal[ch];
        ctx.fillRect(x + (flip ? w - 1 - c : c), y + r, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawDog(ctx, breedId, frame, px, py, flip, alpha) {
    const b = breed(breedId);
    const rows = DOG[frame] || DOG.stand;
    // soft shadow
    ctx.fillStyle = 'rgba(20,40,20,.22)';
    ctx.fillRect(px + 3, py + 15, 11, 1);
    drawSprite(ctx, rows, b.pal, px, py + T - rows.length, flip, b.pattern && patterns[b.pattern], alpha);
  }
  function drawAnimal(ctx, id, frame, px, py, flip, alpha) {
    const art = ANIMAL_ART[id] || ANIMAL_ART.deer;
    const rows = art.rows[frame] || art.rows.stand;
    ctx.fillStyle = 'rgba(20,40,20,.22)';
    ctx.fillRect(px + 2, py + 15, 12, 1);
    drawSprite(ctx, rows, art.pal, px, py + T - rows.length, flip, null, alpha);
  }

  // ---------- noise ----------
  function hash(x, y, s) {
    let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function valueNoise(x, y, cell, s) {
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    const fx = (x / cell) - gx, fy = (y / cell) - gy;
    const sm = (t) => t * t * (3 - 2 * t);
    const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
    const u = sm(fx), v = sm(fy);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- grass ----------
  const GRASS = ['#3f7d4c', '#539a54', '#6db65c', '#89cb66', '#a5dc72'];
  function makeGround(seed, size) {
    const W = size * T, c = canvas(W, W), ctx = c.getContext('2d');
    const img = ctx.createImageData(W, W);
    const rgb = GRASS.map((h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let v = valueNoise(x, y, 40, seed) * 0.65 + valueNoise(x, y, 13, seed + 7) * 0.35;
      v += (hash(x, y, seed + 3) - 0.5) * 0.07;     // ragged pixel edges between bands
      const band = Math.max(0, Math.min(4, Math.floor(v * 5.2 - 0.3)));
      const [r, g, b] = rgb[band];
      const o = (y * W + x) * 4;
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // tufts and the odd flower
    for (let k = 0; k < W * W / 70; k++) {
      const x = Math.floor(hash(k, 1, seed) * W), y = Math.floor(hash(k, 2, seed) * W);
      const f = hash(k, 3, seed);
      if (f < 0.04) { ctx.fillStyle = f < 0.02 ? '#fff6d0' : '#f6d55c'; ctx.fillRect(x, y, 1, 1); continue; }
      ctx.fillStyle = f < 0.55 ? 'rgba(214,240,150,.75)' : 'rgba(40,90,50,.35)';
      ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1);
    }
    return c;
  }

  // ---------- mist ----------
  function makeMist(seed, size) {
    const W = size * T, c = canvas(W, W), ctx = c.getContext('2d');
    const img = ctx.createImageData(W, W);
    const tones = [[222, 233, 210], [232, 240, 222], [242, 246, 234]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let v = valueNoise(x, y, 24, seed + 11) * 0.7 + hash(x, y, seed + 12) * 0.3;
      const checker = ((Math.floor(x / T) + Math.floor(y / T)) % 2) ? -0.06 : 0.04;
      const t = tones[Math.max(0, Math.min(2, Math.floor((v + checker) * 3)))];
      const o = (y * W + x) * 4;
      img.data[o] = t[0]; img.data[o + 1] = t[1]; img.data[o + 2] = t[2]; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // ---------- trees ----------
  function px(ctx, x, y, col) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
  function blob(ctx, ox, oy, circles, cols, s) {
    // cols: [outline, dark, mid, light, highlight]
    const inside = (x, y, grow) => circles.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= (r + grow) ** 2);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      if (!inside(x + .5, y + .5, 0)) continue;
      const edge = !inside(x + .5, y + .5, -1.1);
      let lit = 0;
      for (const [cx, cy, r] of circles) lit = Math.max(lit, 1 - (((x - cx + r * .45) ** 2 + (y - cy + r * .5) ** 2) / (r * r * 1.4)));
      lit += (hash(x, y, s) - .5) * .35;
      let col = edge ? cols[0] : lit > .72 ? cols[4] : lit > .42 ? cols[3] : lit > .12 ? cols[2] : cols[1];
      if (edge && lit > .6) col = cols[1];
      px(ctx, ox + x, oy + y, col);
    }
  }
  const LEAF = ['#1f4a2a', '#2c6a35', '#3e8a3f', '#5ead4c', '#8fd068'];
  const PINE = ['#173d2b', '#22573a', '#2f7246', '#46905a', '#69b06b'];
  function drawTree(ctx, kind, ox, oy, s) {
    ctx.fillStyle = 'rgba(15,45,25,.28)';
    ctx.fillRect(ox + 3, oy + 14, 10, 2); ctx.fillRect(ox + 2, oy + 15, 12, 1);
    const trunk = (x0, y0, h, w) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(ctx, ox + x, oy + y, x === x0 ? '#a26a3b' : '#6e4425');
    };
    if (kind === 'oak') {
      trunk(7, 10, 5, 2);
      px(ctx, ox + 6, oy + 14, '#6e4425'); px(ctx, ox + 9, oy + 14, '#6e4425');
      blob(ctx, ox, oy, [[5.5, 7, 4.2], [10.5, 6.5, 4.2], [8, 3.8, 4]], LEAF, s);
    } else if (kind === 'pine') {
      trunk(7, 12, 3, 2);
      for (let y = 0; y < 13; y++) {
        const tier = y < 5 ? y : y < 9 ? y - 3 : y - 6;
        const half = Math.min(6, Math.floor(tier * 0.9) + 1);
        for (let x = 8 - half; x < 8 + half; x++) {
          const edge = x === 8 - half || x === 8 + half - 1;
          const side = x < 8 ? (hash(x, y, s) < .7 ? 3 : 2) : (hash(x, y, s) < .7 ? 1 : 2);
          px(ctx, ox + x, oy + y, edge ? PINE[0] : PINE[y < 2 ? 4 : side]);
        }
      }
    } else if (kind === 'shrub') {
      blob(ctx, ox, oy, [[5, 11, 3.8], [10.5, 10.5, 4], [8, 8.5, 3.6]], LEAF, s);
    } else { // dead
      const g = ['#d2cbbe', '#a39c90', '#787166'];
      for (let y = 4; y < 15; y++) { px(ctx, ox + 7, oy + y, g[1]); px(ctx, ox + 8, oy + y, g[2]); }
      const branch = (x, y, dx, n) => { for (let k = 0; k < n; k++) { x += dx; y -= 1; px(ctx, ox + x, oy + y, k === n - 1 ? g[0] : g[1]); } };
      branch(7, 10, -1, 4); branch(8, 8, 1, 4); branch(7, 6, -1, 3); branch(8, 5, 1, 2);
      px(ctx, ox + 7, oy + 3, g[0]);
    }
  }
  function treeKind(i, seed) {
    const h = hash(i, 99, seed);
    return h < 0.4 ? 'oak' : h < 0.75 ? 'pine' : h < 0.9 ? 'shrub' : 'dead';
  }
  function makeTrees(seed, size, trees) {
    const c = canvas(size * T, size * T), ctx = c.getContext('2d');
    const list = [...trees].sort((a, b) => a - b);
    for (const i of list) drawTree(ctx, treeKind(i, seed), (i % size) * T, Math.floor(i / size) * T, seed + i);
    return c;
  }

  // ---------- deep woods: the dark wall of pines around the forest ----------
  const DEEP = ['#0d2117', '#143222', '#1d452c', '#2a5c39', '#3c7449'];
  function deepPine(ctx, ox, oy, s, h) {
    // a tall dark pine, h pixels high, its base at oy
    for (let y = 0; y < h; y++) {
      const half = Math.min(6, Math.floor(((y % Math.ceil(h / 3)) + y / 3) * 0.75) + 1);
      for (let x = 8 - half; x < 8 + half; x++) {
        const edge = x === 8 - half || x === 8 + half - 1;
        const side = x < 8 ? (hash(x, y, s) < .7 ? 3 : 2) : (hash(x, y, s) < .7 ? 1 : 2);
        px(ctx, ox + x, oy - h + y, edge ? DEEP[0] : DEEP[y < 2 ? 4 : side]);
      }
    }
  }
  function makeWild(seed, size, wild) {
    const W = size * T, c = canvas(W, W), ctx = c.getContext('2d');
    // shadowed floor, with a soft dark fringe spilling onto the forest's edge
    for (const i of wild) {
      const x = (i % size) * T, y = Math.floor(i / size) * T;
      ctx.fillStyle = DEEP[0]; ctx.fillRect(x, y, T, T);
    }
    ctx.fillStyle = 'rgba(13,33,23,.35)';
    for (const i of wild) {
      const x = i % size, y = Math.floor(i / size);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size || wild.has(ny * size + nx)) continue;
        ctx.fillRect(nx * T + (dx < 0 ? T - 3 : 0), ny * T + (dy < 0 ? T - 3 : 0), dx ? 3 : T, dy ? 3 : T);
      }
    }
    // packed pines, two per tile with a jitter, drawn back to front so they overlap like a wall
    const spots = [];
    for (const i of wild) {
      const x = (i % size) * T, y = Math.floor(i / size) * T;
      for (let k = 0; k < 2; k++) {
        const jx = Math.floor((hash(i, k * 2 + 31, seed) - .5) * 12), jy = Math.floor(hash(i, k * 2 + 32, seed) * 8);
        spots.push([x + jx, y + 8 + jy, seed + i * 3 + k, 13 + Math.floor(hash(i, k + 40, seed) * 6)]);
      }
    }
    spots.sort((a, b) => a[1] - b[1]);
    ctx.save();
    ctx.beginPath();
    for (const i of wild) ctx.rect((i % size) * T - 2, Math.floor(i / size) * T - 4, T + 4, T + 4);
    ctx.clip();   // pines may lean a few pixels past their tile, never deep into the forest
    for (const [x, y, s, h] of spots) deepPine(ctx, x, y, s, h);
    ctx.restore();
    return c;
  }

  // ---------- landmarks: pond, meadow flowers, thicket mushrooms (always visible) ----------
  const WATER = ['#1f5f8f', '#2f7fb8', '#4f9fd4', '#9fd3f0'];
  function makeLandmarks(seed, size, map) {
    const W = size * T, c = canvas(W, W), ctx = c.getContext('2d');
    const at = (i) => [(i % size) * T, Math.floor(i / size) * T];
    // the pond: rippled water with a dark bank where it meets land
    for (const i of map.water) {
      const [ox, oy] = at(i);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const v = hash(ox + x, oy + y, seed + 51);
        px(ctx, ox + x, oy + y, v < .08 ? WATER[2] : v < .1 ? WATER[3] : WATER[1]);
      }
      for (let k = 0; k < 3; k++) {   // little ripple dashes
        const rx = 2 + Math.floor(hash(i, k, seed + 52) * 10), ry = 2 + Math.floor(hash(i, k + 5, seed + 52) * 12);
        for (let d = 0; d < 3; d++) px(ctx, ox + rx + d, oy + ry, WATER[3]);
      }
      const x0 = i % size, y0 = Math.floor(i / size);
      const land = (dx, dy) => !map.water.has((y0 + dy) * size + x0 + dx);
      ctx.fillStyle = WATER[0];
      if (land(0, -1)) ctx.fillRect(ox, oy, T, 2);
      if (land(0, 1)) ctx.fillRect(ox, oy + T - 2, T, 2);
      if (land(-1, 0)) ctx.fillRect(ox, oy, 2, T);
      if (land(1, 0)) ctx.fillRect(ox + T - 2, oy, 2, T);
      ctx.fillStyle = '#c9b27a';   // a sandy lip on the bank
      if (land(0, -1)) ctx.fillRect(ox, oy - 1, T, 1);
      if (land(0, 1)) ctx.fillRect(ox, oy + T, T, 1);
      if (land(-1, 0)) ctx.fillRect(ox - 1, oy, 1, T);
      if (land(1, 0)) ctx.fillRect(ox + T, oy, 1, T);
    }
    // the meadow: a spray of flowers over its tile and the open tiles around it
    const FLOWERS = ['#fff6d0', '#f6d55c', '#f49ac1', '#b9a4f2'];
    const m = map.spots.meadow, [mx, my] = at(m);
    for (let k = 0; k < 26; k++) {
      const fx = mx - 10 + Math.floor(hash(k, 1, seed + 61) * 36), fy = my - 10 + Math.floor(hash(k, 2, seed + 61) * 36);
      const ti = Math.floor(fy / T) * size + Math.floor(fx / T);
      if (fx < 0 || fy < 0 || fx >= W - 2 || fy >= W - 2 || map.trees.has(ti) || map.water.has(ti) || map.wild.has(ti)) continue;
      const col = FLOWERS[Math.floor(hash(k, 3, seed + 61) * FLOWERS.length)];
      px(ctx, fx + 1, fy, col); px(ctx, fx, fy + 1, col); px(ctx, fx + 2, fy + 1, col); px(ctx, fx + 1, fy + 2, col);
      px(ctx, fx + 1, fy + 1, '#e8a33a');
    }
    // the thicket: a ring of red-capped mushrooms
    const [tx, ty] = at(map.spots.thicket);
    for (const [dx, dy] of [[2, 9], [7, 11], [11, 8], [5, 4], [10, 3]]) {
      const x = tx + dx, y = ty + dy;
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(x + 1, y + 2, 1, 2);
      ctx.fillStyle = '#c8322c'; ctx.fillRect(x, y, 3, 2); ctx.fillRect(x + 1, y - 1, 1, 1);
      px(ctx, x + 1, y, '#fff6e8');
    }
    return c;
  }

  // ---------- camp tent ----------
  function drawTent(ctx, ox, oy) {
    const cols = ['#e7c46a', '#c9963f', '#8d5f2a'];
    for (let y = 4; y < 14; y++) {
      const half = Math.floor((y - 3) * 0.7);
      for (let x = 8 - half; x <= 8 + half - (half ? 1 : 0); x++) {
        const door = y > 8 && Math.abs(x - 7.5) < 1.2;
        px(ctx, ox + x, oy + y, door ? '#3b2a1a' : x < 8 ? cols[0] : cols[1]);
      }
    }
    for (let x = 2; x < 14; x++) px(ctx, ox + x, oy + 14, 'rgba(30,50,30,.3)');
    px(ctx, ox + 8, oy + 2, cols[2]); px(ctx, ox + 8, oy + 3, cols[2]);
  }

  // ---------- scent dither ----------
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const SCENT_COL = [null, '#fff08a', '#ffc24d', '#ff7f3f', '#e8384f'];
  const SCENT_DENS = [0, 5, 8, 11, 14];
  function drawScent(ctx, level, ox, oy, faded) {
    if (!level) return;
    const dens = faded ? Math.ceil(SCENT_DENS[level] * 0.45) : SCENT_DENS[level];
    ctx.fillStyle = SCENT_COL[level];
    ctx.globalAlpha = faded ? 0.75 : 0.9;
    for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) {
      if (BAYER[(y % 4) * 4 + (x % 4)] < dens) ctx.fillRect(ox + x, oy + y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  root.Pix = { T, BREEDS, breed, drawDog, drawAnimal, drawTent, drawScent, makeGround, makeMist, makeTrees, makeWild, makeLandmarks, SCENT_COL, hash };
})(window);

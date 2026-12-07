// Bloodhound: flat hunt rules. Pure logic, no DOM.
// Works as a classic <script> (window.Hunt) and in Node (module.exports).
(function (root) {
  'use strict';

  const SIZE = 18;
  const HOUNDS = 2;
  const HOUND_STEPS = 2;
  const SIGHT = 10;         // a hound senses tiles with dx² + dy² ≤ this (radius 3)
  const SIGHT_R = 3;
  const PAR_SLACK = 2;      // turns added to the all-seeing chaser's time
  const MAX_TURNS = 14;
  const MIN_START_DIST = 9;      // landmarks (and so the animal) are at least this far from camp
  const LANDMARK_GAP = 6;    // landmarks are at least this far apart
  const DECAY = 1;          // scent strength lost per turn of age

  // ---------- the animals ----------
  // route: the landmarks it walks between, 1 tile a turn, until it is seen. escape: how it gets away once seen.
  // buff: its one special power. see: how far the deer spots hounds in the open. fall/life: scent falloff per tile and lifetime.
  const ANIMALS = {
    deer:   { id: 'deer',   name: 'Deer',   emoji: '🦌', buff: 'eyes',    route: ['meadow', 'pond', 'thicket'], escape: 'straight', see: 5, fall: 2.5, life: 10,
              rules: ['Its day: meadow, then pond, then thicket, and round again. It never stops walking.',
                      'Once it sees a hound it bounds straight away. Lose it for 2 turns and it goes back to its round.',
                      'Keen eyes: it spots hounds 5 tiles away across open ground. Trees block its view, so sneak up through them.'] },
    rabbit: { id: 'rabbit', name: 'Rabbit', emoji: '🐇', buff: 'sprint',  route: ['meadow', 'thicket'], escape: 'zigzag', fall: 3.2, life: 6,
              rules: ['Hops back and forth between the meadow and its burrow in the thicket. Its scent is faint and fades fast.',
                      'Once seen it zigzags for its burrow, a hop aside one way, then the other. Lose it for 2 turns and it goes back.',
                      'Sprint: on the run it bursts 2 tiles every other turn, as fast as your hounds. Trees stop its hop.'] },
    boar:   { id: 'boar',   name: 'Boar',   emoji: '🐗', buff: 'hide',    route: ['thicket', 'pond'], escape: 'cover', fall: 1.8, life: 10,
              rules: ['Trudges between its thicket and the pond to wallow. Its scent is strong and carries far.',
                      'Once seen it charges back to the thicket. Lose it for 2 turns and it goes back to wallowing.',
                      'Thick hide: on the run it crashes through trees 2 tiles a turn, but open ground slows it to 1. Cut it off from cover.'] },
    fox:    { id: 'fox',    name: 'Fox',    emoji: '🦊', buff: 'shadow',  route: ['thicket', 'meadow', 'pond'], escape: 'double', fall: 2.5, life: 10,
              rules: ['Its round: thicket, then meadow, then pond, the opposite way to the deer.',
                      'Once seen it doubles back along its own trail to muddle the scent. Lose it for 2 turns and it goes back.',
                      'Shadow: it only counts as seen, and you only see it, when a hound is right next to it. Hunt it by scent.'] },
    elk:    { id: 'elk',    name: 'Elk',    emoji: '🫎', buff: 'antlers', route: ['pond', 'meadow'], escape: 'stand', fall: 1.8, life: 12,
              rules: ['Plods back and forth between the pond and the meadow. Its scent is huge.',
                      'Once seen it stands its ground for a turn, then trots away. Lose it for 2 turns and it goes back.',
                      'Antlers: one hound can\'t take it down. Both hounds must reach it on the same turn.'] },
  };
  const ANIMAL_ORDER = ['deer', 'fox', 'rabbit', 'elk', 'boar'];
  // the daily animal rotates by calendar day, so it never repeats two days running
  function dailyAnimal(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const day = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
    return ANIMAL_ORDER[((day % ANIMAL_ORDER.length) + ANIMAL_ORDER.length) % ANIMAL_ORDER.length];
  }

  // ---------- random ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedFromString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ---------- grid ----------
  const idx = (x, y) => y * SIZE + x;
  const xy = (i) => [i % SIZE, Math.floor(i / SIZE)];
  const manhattan = (a, b) => { const [ax, ay] = xy(a), [bx, by] = xy(b); return Math.abs(ax - bx) + Math.abs(ay - by); };
  function neighbors(i) {
    const [x, y] = xy(i), out = [];
    if (x > 0) out.push(i - 1);
    if (x < SIZE - 1) out.push(i + 1);
    if (y > 0) out.push(i - SIZE);
    if (y < SIZE - 1) out.push(i + SIZE);
    return out;
  }
  // BFS distances from start over tiles where passable(i) is true, up to maxDepth.
  function bfs(start, passable, maxDepth) {
    const dist = new Map([[start, 0]]);
    const q = [start];
    while (q.length) {
      const c = q.shift(), d = dist.get(c);
      if (d >= maxDepth) continue;
      for (const n of neighbors(c)) {
        if (!dist.has(n) && passable(n)) { dist.set(n, d + 1); q.push(n); }
      }
    }
    return dist;
  }

  // ---------- generation ----------
  function generate(seed) {
    const r = rng(seed);
    for (let attempt = 0; attempt < 200; attempt++) {
      // the forest is a wobbly blob; outside it is deep woods nobody can enter
      const cx = (SIZE - 1) / 2 + (r() - 0.5) * 3, cy = (SIZE - 1) / 2 + (r() - 0.5) * 3;
      const waves = [2, 3, 5].map((n) => [n + (r() < 0.5 ? 0 : 1), 0.05 + r() * 0.1, r() * Math.PI * 2]);
      const R0 = SIZE * (0.44 + r() * 0.06);
      const wild = new Set();
      for (let i = 0; i < SIZE * SIZE; i++) {
        const [x, y] = xy(i), th = Math.atan2(y - cy, x - cx);
        let rr = R0;
        for (const [n, a, ph] of waves) rr += R0 * a * Math.sin(n * th + ph);
        if (Math.hypot(x - cx, y - cy) > rr) wild.add(i);
      }
      const forest = SIZE * SIZE - wild.size;
      if (forest < SIZE * SIZE * 0.6 || forest > SIZE * SIZE * 0.85) continue;

      const trees = new Set();
      // scatter
      for (let i = 0; i < SIZE * SIZE; i++) if (r() < 0.12) trees.add(i);
      // a few straight tree lines
      const area = (SIZE * SIZE) / 144;
      const lines = Math.round((3 + Math.floor(r() * 2)) * area);
      for (let k = 0; k < lines; k++) {
        let x = Math.floor(r() * SIZE), y = Math.floor(r() * SIZE);
        const horiz = r() < 0.5, len = 3 + Math.floor(r() * 3);
        for (let s = 0; s < len; s++) {
          if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) break;
          trees.add(idx(x, y));
          if (horiz) x++; else y++;
        }
      }
      // a couple of thickets
      for (let k = 0; k < 2 * area; k++) {
        const c = Math.floor(r() * SIZE * SIZE);
        trees.add(c);
        for (const n of neighbors(c)) if (r() < 0.6) trees.add(n);
      }

      for (const i of wild) trees.delete(i);

      // camp on the rim of the forest
      const rim = [];
      for (let i = 0; i < SIZE * SIZE; i++) {
        if (wild.has(i) || trees.has(i)) continue;
        const ns = neighbors(i);
        if (ns.length < 4 || ns.some((n) => wild.has(n))) rim.push(i);
      }
      if (!rim.length) continue;
      const camp = pick(r, rim);

      // a pond, well inside the forest and far from camp: 3-6 water tiles nobody can enter
      const deepInside = (i) => {
        const [x, y] = xy(i);
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || wild.has(idx(nx, ny))) return false;
        }
        return true;
      };
      const pondAt = [...Array(SIZE * SIZE).keys()].filter((i) => deepInside(i) && manhattan(i, camp) >= Math.round(SIZE * 0.45));
      if (!pondAt.length) continue;
      const water = new Set([pick(r, pondAt)]);
      for (let k = 0, n = 2 + Math.floor(r() * 4); k < n; k++) {
        const from = [...water][Math.floor(r() * water.size)];
        const next = neighbors(from).filter((i) => deepInside(i) && !water.has(i));
        if (next.length) water.add(pick(r, next));
      }
      for (const i of water) trees.delete(i);
      const blocked = (i) => wild.has(i) || water.has(i);

      // fill unreachable pockets with trees so every open tile is connected
      const reach = bfs(camp, (i) => !trees.has(i) && !blocked(i), Infinity);
      for (let i = 0; i < SIZE * SIZE; i++) if (!blocked(i) && !trees.has(i) && !reach.has(i)) trees.add(i);
      if (reach.size < forest * 0.55) continue;

      // hounds start side by side near camp, the same depth into the forest,
      // so neither stands behind the other when both head in
      const [kx, ky] = xy(camp), ddx = cx - kx, ddy = cy - ky;
      const inward = Math.abs(ddx) >= Math.abs(ddy) ? [Math.sign(ddx), 0] : [0, Math.sign(ddy)];
      const hounds = startPair(camp, inward, reach);
      if (!hounds) continue;

      // landmarks: the pond's drinking spot, the most open meadow, the densest thicket
      const ok = (i, others) => reach.has(i) && !hounds.includes(i) && manhattan(i, camp) >= MIN_START_DIST && others.every((o) => manhattan(i, o) >= LANDMARK_GAP);
      const best = (cands, score) => {
        let top = -Infinity, out = [];
        for (const i of cands) { const v = score(i); if (v > top) { top = v; out = [i]; } else if (v === top) out.push(i); }
        return out.length ? pick(r, out) : -1;
      };
      const open = [...reach.keys()];
      const pond = best(open.filter((i) => ok(i, []) && neighbors(i).some((n) => water.has(n))),
        (i) => -manhattan(i, [...water][0]));
      if (pond < 0) continue;
      const roomy = (i) => { const [x, y] = xy(i); let n = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 5 && reach.has(idx(x + dx, y + dy)) && x + dx >= 0 && x + dx < SIZE) n++;
        return n; };
      const meadow = best(open.filter((i) => ok(i, [pond])), roomy);
      if (meadow < 0) continue;
      const leafy = (i) => { const [x, y] = xy(i); let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && trees.has(idx(nx, ny))) n++;
        }
        return n; };
      const thicket = best(open.filter((i) => ok(i, [pond, meadow])), leafy);
      if (thicket < 0) continue;
      const spots = { pond, meadow, thicket };
      const deer = [pond, meadow, thicket].reduce((a, b) => (manhattan(b, camp) > manhattan(a, camp) ? b : a));
      return { size: SIZE, trees, wild, water, camp, inward, hounds, deer, spots };
    }
    throw new Error('map generation failed');
  }

  // How far a tile is from camp, heading into the forest.
  function depth(camp, inward, i) {
    const [x, y] = xy(i), [cx, cy] = xy(camp);
    return (x - cx) * inward[0] + (y - cy) * inward[1];
  }
  const depthFrom = (map, i) => depth(map.camp, map.inward, i);
  // Two open tiles near camp, preferring the same depth (side by side), then the closest to camp.
  function startPair(camp, inward, reach) {
    const near = [...reach.entries()].sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, 12);
    let best = null, bestScore = Infinity;
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
      const [a, da] = near[i], [b, db] = near[j];
      if (manhattan(a, b) > 2) continue;
      const score = 4 * Math.abs(depth(camp, inward, a) - depth(camp, inward, b)) + da + db;
      if (score < bestScore) { bestScore = score; best = [a, b]; }
    }
    return best;
  }

  // ---------- game state ----------
  // state.deer is the hunted animal's tile, whichever animal it is.
  function newGame(seed, animalId) {
    const map = generate(seed);
    const animal = ANIMALS[animalId] || ANIMALS.deer;
    // it starts on the landmark of its route farthest from camp, heading for the next one
    const stops = animal.route.map((k) => map.spots[k]);
    let at = 0;
    stops.forEach((i, k) => { if (manhattan(i, map.camp) > manhattan(stops[at], map.camp)) at = k; });
    map.deer = stops[at];
    const state = {
      seed,
      map,
      animal,
      heading: 0,                         // 0 N, 1 E, 2 S, 3 W: the way it last moved
      next: (at + 1) % stops.length,      // index into its route: the landmark it is walking to
      fleeing: false,                     // escaping since it was seen
      unseen: 0,                          // turns out of sight while escaping
      fled: 0,                            // escape turns so far (the elk's stand, the rabbit's zigzag side)
      back: -1,                           // the fox: how far back along its trail it has doubled
      hounds: map.hounds.slice(),
      deer: map.deer,
      turn: 1,
      trail: [{ i: map.deer, t: 0 }],   // every tile the deer has stood on, with the turn
      seen: new Map(),                   // idx -> scent level when last sniffed
      sniffed: new Set(),                // tiles read on the most recent loose
      status: 'play',
      log: [map.deer],                   // deer position at the end of each turn
    };
    return state;
  }

  const isTree = (s, i) => s.map.trees.has(i);
  const isWild = (s, i) => s.map.wild.has(i) || s.map.water.has(i);   // deep woods and the pond: nobody goes there
  const houndAt = (s, i) => s.hounds.indexOf(i);

  // Trees slow everyone: stepping into a tree tile ends the move, and starting in one allows a single step.
  // Returns Map(tile -> previous tile) for every tile reachable this turn.
  function runs(state, from, steps) {
    const budget = isTree(state, from) ? 1 : steps;
    const prev = new Map([[from, -1]]), dist = new Map([[from, 0]]);
    const q = [from];
    while (q.length) {
      const c = q.shift();
      if (dist.get(c) >= budget || (c !== from && isTree(state, c))) continue;
      for (const n of neighbors(c)) if (!prev.has(n) && !isWild(state, n)) { prev.set(n, c); dist.set(n, dist.get(c) + 1); q.push(n); }
    }
    return prev;
  }

  // Tiles hound h could be sent to this turn. `plans` (h -> dest) keeps two hounds off one tile.
  function reachable(state, h, plans) {
    if (state.status !== 'play') return new Set();
    // hounds can run past each other, but can't end on a tile another hound holds or is headed to
    const from = state.hounds[h];
    const dist = runs(state, from, HOUND_STEPS);
    dist.delete(from);
    state.hounds.forEach((p, o) => { if (o !== h) dist.delete(p); });
    if (plans) for (const [o, d] of plans) if (o !== h) dist.delete(d);
    return new Set(dist.keys());
  }

  function houndPath(state, h, to) {
    const from = state.hounds[h], prev = runs(state, from, HOUND_STEPS);
    if (!prev.has(to) || to === from) return [];
    const path = [];
    for (let c = to; c !== from; c = prev.get(c)) path.unshift(c);
    return path;
  }

  function minHoundDist(state, i) {
    let m = Infinity;
    for (const h of state.hounds) m = Math.min(m, manhattan(h, i));
    return m;
  }

  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  function stepFrom(i, d) {
    const [x, y] = xy(i), nx = x + DIRS[d][0], ny = y + DIRS[d][1];
    return nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE ? -1 : idx(nx, ny);
  }
  const dirOf = (a, b) => { const [ax, ay] = xy(a), [bx, by] = xy(b); return bx > ax ? 1 : bx < ax ? 3 : by > ay ? 2 : 0; };

  // True when no tree stands strictly between the two tiles, and the far one (the hound) isn't in a tree.
  function lineClear(state, from, to) {
    if (isTree(state, to)) return false;
    let [x0, y0] = xy(from);
    const [x1, y1] = xy(to);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
      if (x0 === x1 && y0 === y1) return true;
      if (isTree(state, idx(x0, y0))) return false;
    }
  }

  // Has the pack seen the animal (or, for the deer, has it spotted the pack)? Checked after the hounds move.
  function noticed(state) {
    const a = state.animal, here = state.deer, [x, y] = xy(here);
    if (a.buff === 'shadow') return state.hounds.some((h) => { const [hx, hy] = xy(h); return Math.max(Math.abs(hx - x), Math.abs(hy - y)) <= 1; });
    if (visible(state).has(here)) return true;
    if (a.buff === 'eyes') {
      for (const h of state.hounds) {
        const [hx, hy] = xy(h);
        if ((hx - x) ** 2 + (hy - y) ** 2 <= a.see * a.see && lineClear(state, here, h)) return true;
      }
    }
    return false;
  }

  // Calm: one step along the shortest path to the next landmark on its route (ties N, E, S, W).
  function routeStep(state, here, open) {
    const stops = state.animal.route.map((k) => state.map.spots[k]);
    if (here === stops[state.next]) state.next = (state.next + 1) % stops.length;
    const goal = stops[state.next];
    const dist = bfs(goal, (i) => !isWild(state, i), Infinity);
    let best = here, bd = dist.get(here) ?? Infinity;
    for (let d = 0; d < 4; d++) {
      const n = stepFrom(here, d);
      if (n >= 0 && open(n) && (dist.get(n) ?? Infinity) < bd) { best = n; bd = dist.get(n); }
    }
    return best;
  }

  // The plain getaway: the neighbour farthest from the nearest hound, ties forward, right, left, back.
  // If every step is closer than standing still, it stands still.
  function awayStep(state, here, open) {
    const h = state.heading, now = minHoundDist(state, here);
    let best = here, bd = now;
    for (const d0 of [h, h + 1, h + 3, h + 2]) {
      const n = stepFrom(here, d0 % 4);
      if (n >= 0 && open(n) && minHoundDist(state, n) > bd) { best = n; bd = minHoundDist(state, n); }
    }
    if (best === here) {   // nothing gains ground: take a step that at least holds it
      for (const d0 of [h, h + 1, h + 3, h + 2]) {
        const n = stepFrom(here, d0 % 4);
        if (n >= 0 && open(n) && minHoundDist(state, n) >= now) return n;
      }
    }
    return best;
  }

  // One escape step, in the animal's own style. Never steps closer to the nearest hound.
  function escapeStep(state, here, open, k) {
    const a = state.animal, now = minHoundDist(state, here);
    const fine = (n) => n >= 0 && n !== here && open(n) && minHoundDist(state, n) >= now;
    if (a.escape === 'zigzag' && k === 1) {   // the second hop of each burst goes sideways, alternating sides burst to burst
      const n = stepFrom(here, (state.heading + (Math.floor(state.fled / 2) % 2 ? 1 : 3)) % 4);
      if (fine(n)) return n;
    }
    if (a.escape === 'cover' || a.escape === 'zigzag') {   // the boar charges for its thicket; the rabbit bolts for its burrow there
      const goal = state.map.spots.thicket;
      if (here !== goal) {
        const dist = bfs(goal, (i) => !isWild(state, i), Infinity);
        let best = -1;
        for (let d = 0; d < 4; d++) {
          const n = stepFrom(here, d);
          if (fine(n) && minHoundDist(state, n) >= 2 && (dist.get(n) ?? Infinity) < (dist.get(here) ?? Infinity)
              && (best < 0 || dist.get(n) < dist.get(best))) best = n;
        }
        if (best >= 0) return best;
      }
    }
    if (a.escape === 'double') {              // the fox heads back the way it came
      while (state.back >= 0 && state.trail[state.back].i === here) state.back--;
      if (state.back >= 0) {
        const n = state.trail[state.back].i;
        if (neighbors(here).includes(n) && fine(n)) { state.back--; return n; }
      }
    }
    return awayStep(state, here, open);
  }

  // Where the animal goes this turn: the tiles it passes through (may be empty). No randomness.
  function animalStep(state) {
    const a = state.animal;
    const open = (i) => houndAt(state, i) === -1 && !isWild(state, i);   // trees are fine (they end the move); pond and deep woods are not
    if (noticed(state)) {
      if (!state.fleeing) { state.fleeing = true; state.fled = 0; state.back = state.trail.length - 1; }
      state.unseen = 0;
    } else if (state.fleeing && ++state.unseen > 2) state.fleeing = false;   // lost them: back to its route

    const path = [];
    let here = state.deer;
    if (!state.fleeing) {
      const n = routeStep(state, here, open);
      if (n !== here) { state.heading = dirOf(here, n); path.push(n); }
      return path;
    }
    // the elk stands its ground for its first escape turn, unless a hound is already on top of it
    if (a.escape === 'stand' && state.fled === 0 && minHoundDist(state, here) >= 2) { state.fled++; return path; }
    // the boar's thick hide flips the tree rule: trees don't slow it, open ground does
    const hide = a.buff === 'hide';
    const slow = (i) => (hide ? !isTree(state, i) : isTree(state, i));
    const speed = hide || (a.buff === 'sprint' && state.fled % 2 === 0) ? 2 : 1;   // the rabbit bursts 2 tiles every other turn on the run
    for (let k = 0, n = slow(here) ? 1 : speed; k < n; k++) {
      const next = escapeStep(state, here, open, k);
      if (next === here) break;
      state.heading = k === 0 || a.escape !== 'zigzag' ? dirOf(here, next) : state.heading;
      path.push(next); here = next;
      if (slow(here)) break;
    }
    state.fled++;
    return path;
  }

  // Who catches the animal, given each hound's run this turn (hounds have already moved). -1: nobody.
  // The elk's antlers: both hounds must reach it the same turn (run over it, or end on or next to it).
  function caughtBy(state, paths) {
    const t = state.deer, over = (h) => paths[h].includes(t);
    if (state.animal.buff === 'antlers') {
      const reach = (h) => over(h) || manhattan(state.hounds[h], t) <= 1;
      if (!state.hounds.every((_, h) => reach(h))) return -1;
      const c = state.hounds.findIndex((_, h) => over(h));
      return c >= 0 ? c : 0;
    }
    return state.hounds.findIndex((_, h) => over(h));
  }

  // Is the animal drawn? It must be in sight; the fox only shows with a hound right beside it.
  function animalVisible(state) {
    if (state.status !== 'play') return true;
    if (!state.sniffed.has(state.deer)) return false;
    if (state.animal.buff !== 'shadow') return true;
    const [x, y] = xy(state.deer);
    return state.hounds.some((h) => { const [hx, hy] = xy(h); return Math.max(Math.abs(hx - x), Math.abs(hy - y)) <= 1; });
  }

  function pathTo(from, to, passable) {
    if (from === to) return [];
    const prev = new Map([[from, -1]]);
    const q = [from];
    while (q.length) {
      const c = q.shift();
      if (c === to) break;
      for (const n of neighbors(c)) if (!prev.has(n) && passable(n)) { prev.set(n, c); q.push(n); }
    }
    if (!prev.has(to)) return [];
    const path = [];
    for (let c = to; c !== from; c = prev.get(c)) path.unshift(c);
    return path;
  }

  // Resolve a whole turn. plans: Map(houndIndex -> destination). Hounds without a plan stay.
  // Returns { caught, catcher, houndPaths: [[...], ...], deerPath }.
  function loose(state, plans) {
    const res = { caught: false, catcher: -1, houndPaths: state.hounds.map(() => []), deerPath: [] };
    if (state.status !== 'play') return res;
    plans = plans || new Map();

    // validate against positions at the start of the turn
    for (const [h, d] of plans) {
      if (!reachable(state, h, plans).has(d)) plans.delete(h);
      else res.houndPaths[h] = houndPath(state, h, d);
    }
    for (const [h, d] of plans) state.hounds[h] = d;

    // a hound that runs over or onto the animal catches it (the elk needs both)
    res.catcher = caughtBy(state, res.houndPaths);
    res.caught = res.catcher >= 0;

    if (res.caught) {
      state.status = 'won';
    } else {
      res.deerPath = animalStep(state);
      for (const p of res.deerPath) state.trail.push({ i: p, t: state.turn });
      if (res.deerPath.length) state.deer = res.deerPath[res.deerPath.length - 1];
      else state.trail.push({ i: state.deer, t: state.turn });
    }
    state.log.push(state.deer);

    // sense: only what is in sight of a hound right now
    state.sniffed = visible(state);
    const readTurn = state.turn + 1;
    for (const i of state.sniffed) state.seen.set(i, scentAt(state, i, readTurn));

    if (state.status === 'play') {
      if (state.turn >= MAX_TURNS) state.status = 'lost';
      else state.turn++;
    }
    return res;
  }

  function visible(state) {
    const v = new Set();
    for (const h of state.hounds) {
      const [hx, hy] = xy(h);
      for (let dy = -SIGHT_R; dy <= SIGHT_R; dy++) for (let dx = -SIGHT_R; dx <= SIGHT_R; dx++) {
        const x = hx + dx, y = hy + dy;
        if (dx * dx + dy * dy <= SIGHT && x >= 0 && y >= 0 && x < SIZE && y < SIZE) v.add(idx(x, y));
      }
    }
    return v;
  }

  // Scent radiates from every spot the animal stood on, weaker with straight-line distance and with age.
  // 0 none, 1 faint, 2 noticeable, 3 strong, 4 overpowering
  function scentAt(state, i, now) {
    const [x, y] = xy(i);
    const { fall, life } = state.animal;
    let best = -Infinity;
    for (const { i: p, t } of state.trail) {
      const age = now - 1 - t;
      if (age > life) continue;
      const [px, py] = xy(p);
      const d = Math.hypot(px - x, py - y);
      best = Math.max(best, 10 - fall * d - DECAY * age); // fresh scent is strongest; old trail fades
    }
    if (best >= 8) return 4;
    if (best >= 6) return 3;
    if (best >= 4) return 2;
    if (best >= 2) return 1;
    return 0;
  }
  const scentLevel = (state, i) => scentAt(state, i, state.turn);

  // Par: how long an all-seeing pack needs on this seed, plus slack for having to search.
  function chasePlans(state) {
    const plans = new Map();
    const toDeer = bfs(state.deer, (i) => !isWild(state, i), Infinity);
    for (let h = 0; h < state.hounds.length; h++) {
      const opts = [...reachable(state, h, plans)];
      if (!opts.length) continue;
      opts.sort((a, b) => (toDeer.get(a) ?? 99) - (toDeer.get(b) ?? 99) || a - b);
      plans.set(h, opts[0]);
    }
    return plans;
  }
  function par(seed, animalId) {
    const g = newGame(seed, animalId);
    while (g.status === 'play') loose(g, chasePlans(g));
    return Math.min(MAX_TURNS, (g.status === 'won' ? g.turn : MAX_TURNS) + PAR_SLACK);
  }

  function shareText(state, label) {
    // the share grid is the board at half size: each square sums up a 2×2 block
    const rows = [];
    const squares = ['🟩', '🟨', '🟧', '🟥', '🟪'];
    for (let y = 0; y < SIZE; y += 2) {
      let row = '';
      for (let x = 0; x < SIZE; x += 2) {
        const block = [idx(x, y), idx(x + 1, y), idx(x, y + 1), idx(x + 1, y + 1)];
        const sniffed = block.filter((i) => state.seen.has(i)).map((i) => state.seen.get(i));
        const wildCount = block.filter((i) => isWild(state, i)).length;
        if (state.status === 'won' && block.includes(state.deer)) row += state.animal.emoji;
        else if (block.includes(state.map.camp)) row += '⛺';
        else if (sniffed.length) row += squares[Math.max(...sniffed)];
        else if (wildCount >= 2) row += '⬛';
        else if (block.filter((i) => isTree(state, i)).length >= 2) row += '🌲';
        else row += '⬜';
      }
      rows.push(row);
    }
    const head = state.status === 'won'
      ? `Bloodhound ${label} ${state.animal.emoji} caught in ${state.turn} (par ${par(state.seed, state.animal.id)})`
      : `Bloodhound ${label} ${state.animal.emoji} got away`;
    return head + '\n' + rows.join('\n');
  }

  const api = {
    SIZE, HOUNDS, HOUND_STEPS, SIGHT, SIGHT_R, MAX_TURNS, MIN_START_DIST, LANDMARK_GAP, DECAY, ANIMALS, ANIMAL_ORDER, dailyAnimal,
    rng, seedFromString, idx, xy, manhattan, neighbors, depthFrom,
    generate, newGame, reachable, houndPath, loose, animalStep, noticed, lineClear, caughtBy, animalVisible, visible, scentAt, scentLevel, par, chasePlans, shareText,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Hunt = api;
})(typeof window !== 'undefined' ? window : globalThis);

const test = require('node:test');
const assert = require('node:assert');
const H = require('../hunt.js');

const SEEDS = Array.from({ length: 60 }, (_, i) => H.seedFromString('2026-12-' + i));
const firstMove = (g, h) => [...H.reachable(g, h)][0];

test('generation: 2 hounds on open tiles, deer far from camp', () => {
  for (const s of SEEDS) {
    const m = H.generate(s);
    assert.strictEqual(m.hounds.length, 2);
    assert.ok(H.manhattan(m.deer, m.camp) >= H.MIN_START_DIST);
    for (const h of m.hounds) assert.ok(!m.trees.has(h));
    assert.ok(!m.trees.has(m.deer));
  }
});

test('nothing is revealed before the first loose', () => {
  const g = H.newGame(SEEDS[0]);
  assert.strictEqual(g.seen.size, 0);
  H.reachable(g, 0);
  assert.strictEqual(g.seen.size, 0);
  H.loose(g, new Map());
  assert.ok(g.seen.size >= 4);
});

test('same seed and same plans give an identical hunt', () => {
  const a = H.newGame(SEEDS[3]), b = H.newGame(SEEDS[3]);
  for (let t = 0; t < 10; t++) {
    const pa = new Map([[0, firstMove(a, 0)]]), pb = new Map([[0, firstMove(b, 0)]]);
    H.loose(a, pa); H.loose(b, pb);
  }
  assert.deepStrictEqual(a.log, b.log);
});

test('reachable excludes the other hound, its planned tile, and anything past 2 steps; trees end a run', () => {
  for (const s of SEEDS) {
    const g = H.newGame(s);
    const d0 = firstMove(g, 0);
    const plans = d0 === undefined ? new Map() : new Map([[0, d0]]);
    for (const i of H.reachable(g, 1, plans)) {
      assert.notStrictEqual(i, g.hounds[0]);
      assert.notStrictEqual(i, d0);
      assert.ok(H.manhattan(i, g.hounds[1]) <= 2);
      const path = H.houndPath(g, 1, i);
      assert.ok(path.slice(0, -1).every((t) => !g.map.trees.has(t)), 'only the last tile of a run may be a tree');
    }
  }
});

test('a run that passes over the deer catches it', () => {
  const g = H.newGame(SEEDS[1]);
  const h = [0, 1].find((k) => H.reachable(g, k).size > 0);
  const dest = [...H.reachable(g, h)].find((d) => H.houndPath(g, h, d).length === 2);
  if (dest === undefined) return;
  g.deer = H.houndPath(g, h, dest)[0]; // deer stands mid-run
  const res = H.loose(g, new Map([[h, dest]]));
  assert.ok(res.caught);
  assert.strictEqual(g.status, 'won');
  assert.strictEqual(H.reachable(g, h).size, 0);
});

test('invalid plans are ignored', () => {
  const g = H.newGame(SEEDS[2]);
  const before = g.hounds.slice();
  const far = [...Array(H.SIZE * H.SIZE).keys()].find((i) => H.manhattan(i, g.hounds[0]) > 2);
  H.loose(g, new Map([[0, far]]));
  assert.strictEqual(g.hounds[0], before[0]);
});

test('the deer never steps onto a hound', () => {
  for (const s of SEEDS) {
    const g = H.newGame(s);
    for (let t = 0; t < H.MAX_TURNS - 1; t++) {
      H.loose(g, new Map());
      assert.strictEqual(g.hounds.indexOf(g.deer), -1);
    }
  }
});

test('scent fades with distance and with age', () => {
  const g = H.newGame(SEEDS[5]);
  g.trail = [{ i: H.idx(5, 5), t: 0 }];
  g.map.trees.clear();
  assert.strictEqual(H.scentAt(g, H.idx(5, 5), 1), 4);  // fresh, on the spot
  assert.strictEqual(H.scentAt(g, H.idx(6, 5), 1), 3);  // d = 1
  assert.strictEqual(H.scentAt(g, H.idx(7, 5), 1), 2);  // d = 2
  assert.strictEqual(H.scentAt(g, H.idx(5, 5), 4), 3);  // 3 turns old: weaker
  assert.strictEqual(H.scentAt(g, H.idx(5, 5), 9), 1);  // 8 turns old: faint
  assert.strictEqual(H.scentAt(g, H.idx(5, 5), 10), 0); // 9 turns old: gone
});

test('a fresher spot outscores an older one at the same distance', () => {
  const g = H.newGame(SEEDS[5]);
  g.map.trees.clear();
  g.trail = [{ i: H.idx(5, 5), t: 0 }, { i: H.idx(9, 5), t: 4 }];
  assert.ok(H.scentAt(g, H.idx(9, 6), 5) > H.scentAt(g, H.idx(5, 6), 5));
});

test('the last turn without a catch loses and locks input', () => {
  const g = H.newGame(SEEDS[6]);
  for (let t = 0; t < H.MAX_TURNS; t++) H.loose(g, new Map());
  assert.strictEqual(g.status, 'lost');
  assert.strictEqual(H.reachable(g, 0).size, 0);
  assert.strictEqual(H.loose(g, new Map()).caught, false);
});

test('the deer never moves more than 1 tile a turn', () => {
  for (const s of SEEDS) {
    const g = H.newGame(s);
    while (g.status === 'play') {
      const before = g.deer;
      H.loose(g, H.chasePlans(g));
      if (g.status !== 'won') assert.ok(H.manhattan(before, g.deer) <= 1);
    }
  }
});

test('hounds only sense tiles within radius 3 of where they stand now', () => {
  for (const s of SEEDS.slice(0, 10)) {
    const g = H.newGame(s);
    for (let t = 0; t < 5 && g.status === 'play'; t++) {
      H.loose(g, new Map([[0, firstMove(g, 0)]].filter((e) => e[1] !== undefined)));
      for (const i of g.sniffed) {
        const [x, y] = H.xy(i);
        assert.ok(g.hounds.some((h) => { const [hx, hy] = H.xy(h); return (hx - x) ** 2 + (hy - y) ** 2 <= 10; }));
      }
    }
  }
});

test('a deer that hears a hound never steps closer to the pack', () => {
  for (const s of SEEDS) {
    const g = H.newGame(s);
    g.deer = [...H.reachable(g, 0)].find((d) => H.manhattan(d, g.hounds[0]) === 2) ?? g.deer;
    const near = (i) => Math.min(...g.hounds.map((h) => H.manhattan(h, i)));
    if (near(g.deer) > g.animal.hear) continue;
    const before = near(g.deer);
    const step = H.animalStep(g);
    if (step.length) assert.ok(near(step[0]) >= before);
  }
});

test('par is the same every time for a seed and stays within the turn limit', () => {
  for (const s of SEEDS.slice(0, 15)) {
    const p = H.par(s);
    assert.strictEqual(p, H.par(s));
    assert.ok(p >= 1 && p <= H.MAX_TURNS);
  }
});

// an open field with the animal at (5,5) facing a given way, hounds parked far off in a corner,
// landmarks at meadow (5,15), pond (14,15), thicket (14,5)
function field(animal, heading) {
  const g = H.newGame(SEEDS[7], animal);
  g.map.trees.clear(); g.map.wild.clear(); g.map.water.clear();
  g.map.spots = { meadow: H.idx(5, 15), pond: H.idx(14, 15), thicket: H.idx(14, 5) };
  g.hounds = [H.idx(H.SIZE - 1, 0), H.idx(H.SIZE - 2, 0)];
  g.deer = H.idx(5, 5); g.heading = heading; g.turn = 2;
  g.next = 0; g.fleeing = false; g.unseen = 0; g.fled = 0; g.trail = [{ i: g.deer, t: 0 }];
  return g;
}
const at = (g) => H.xy(g.deer).join(',');
const moveOnce = (g) => { const p = H.animalStep(g); if (p.length) g.deer = p[p.length - 1]; return p; };

test('every animal: same seed, same plans, same hunt (no randomness in movement)', () => {
  for (const a of H.ANIMAL_ORDER) {
    const x = H.newGame(SEEDS[4], a), y = H.newGame(SEEDS[4], a);
    while (x.status === 'play') { H.loose(x, H.chasePlans(x)); H.loose(y, H.chasePlans(y)); }
    assert.deepStrictEqual(x.log, y.log, a);
  }
});

test('trees slow hounds: a run stops on entering one, and a hound in one gets a single step', () => {
  const g = H.newGame(SEEDS[8]);
  g.map.trees.clear();
  g.hounds = [H.idx(5, 5), H.idx(0, 0)];
  g.map.trees.add(H.idx(6, 5));
  const r = H.reachable(g, 0);
  assert.ok(r.has(H.idx(6, 5)));      // can enter the tree
  assert.ok(!r.has(H.idx(7, 5)) || H.houndPath(g, 0, H.idx(7, 5)).every((t) => t !== H.idx(6, 5))); // never through it
  g.hounds[0] = H.idx(6, 5);
  for (const i of H.reachable(g, 0)) assert.strictEqual(H.manhattan(i, g.hounds[0]), 1);
});

test('a spooked animal never darts closer to the nearest hound when it has another way', () => {
  for (const s of SEEDS) {
    const g = H.newGame(s, 'deer');
    g.hounds = [H.xy(g.deer)[0] < H.SIZE - 2 ? g.deer + 2 : g.deer - 2, g.hounds[1]];
    if (g.hounds[0] === g.hounds[1]) continue;
    const near = (i) => Math.min(...g.hounds.map((h) => H.manhattan(h, i)));
    const before = near(g.deer), step = H.animalStep(g);
    if (step.length) assert.ok(near(step[0]) >= before);
  }
});

test('the daily animal rotates, never repeating two days running', () => {
  const days = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map(H.dailyAnimal);
  assert.strictEqual(new Set(days).size, 5);
  assert.notStrictEqual(H.dailyAnimal('2026-12-31'), H.dailyAnimal('2027-01-01'));
});

// ---------- buffs ----------
const put = (g, ...hs) => { g.hounds = hs.map(([x, y]) => H.idx(x, y)); };

test('the boar moves 2 through trees and stops on reaching open ground', () => {
  const g = field('boar', 1);
  for (let x = 0; x < H.SIZE; x++) for (let y = 3; y <= 7; y++) g.map.trees.add(H.idx(x, y)); // a wide belt of trees
  put(g, [5, 8], [0, H.SIZE - 1]);   // flushes it from below
  const p = moveOnce(g);
  assert.strictEqual(p.length, 2);
  assert.ok(p.every((i) => g.map.trees.has(i)));
  const o = field('boar', 1);
  put(o, [5, 7], [0, H.SIZE - 1]);   // all open: one step, which ends on open ground
  assert.strictEqual(moveOnce(o).length, 1);
});

test('one hound running over the elk does not catch it', () => {
  const g = field('elk', 1);
  put(g, [3, 5], [0, H.SIZE - 1]);
  const res = H.loose(g, new Map([[0, H.idx(5, 5)]]));
  assert.strictEqual(res.caught, false);
  assert.strictEqual(g.status, 'play');
  assert.strictEqual(g.hounds.indexOf(g.deer), -1);
});

test('the elk is caught when both hounds reach it in the same turn', () => {
  const g = field('elk', 1);
  put(g, [4, 5], [5, 3]);
  const res = H.loose(g, new Map([[0, H.idx(6, 5)], [1, H.idx(5, 4)]]));
  assert.ok(res.caught);
  assert.strictEqual(g.status, 'won');
});

test('a hound already standing next to the elk counts toward the pincer', () => {
  const g = field('elk', 1);
  put(g, [3, 5], [5, 4]);
  assert.ok(H.loose(g, new Map([[0, H.idx(5, 5)]])).caught);
});

test('the fox is hidden unless a hound is next to it', () => {
  const g = field('fox', 1);
  put(g, [7, 5], [0, H.SIZE - 1]);
  g.sniffed = H.visible(g);
  assert.ok(g.sniffed.has(g.deer));
  assert.strictEqual(H.animalVisible(g), false);
  put(g, [6, 6], [0, H.SIZE - 1]);
  g.sniffed = H.visible(g);
  assert.strictEqual(H.animalVisible(g), true);
  const d = field('deer', 1);
  put(d, [7, 5], [0, H.SIZE - 1]); d.sniffed = H.visible(d);
  assert.strictEqual(H.animalVisible(d), true);
});

test('running over a hidden fox still catches it', () => {
  const g = field('fox', 1);
  put(g, [3, 5], [0, H.SIZE - 1]);
  assert.ok(H.loose(g, new Map([[0, H.idx(5, 5)]])).caught);
});

test('the hounds start side by side, neither behind the other', () => {
  let level = 0;
  for (const s of SEEDS) {
    const m = H.generate(s);
    const [a, b] = m.hounds;
    assert.ok(H.manhattan(a, b) <= 2);
    if (H.depthFrom(m, a) === H.depthFrom(m, b)) level++;
  }
  assert.ok(level >= SEEDS.length * 0.9, `side by side on ${level} of ${SEEDS.length} maps`);
});

// ---------- wonky forest ----------
test('the forest is a blob covering 60-85% of the box, with everything inside it', () => {
  const shapes = new Set();
  for (const s of SEEDS) {
    const m = H.generate(s);
    const forest = H.SIZE * H.SIZE - m.wild.size;
    assert.ok(forest >= H.SIZE * H.SIZE * 0.6 && forest <= H.SIZE * H.SIZE * 0.85);
    for (const i of [m.camp, m.deer, ...m.hounds]) assert.ok(!m.wild.has(i));
    for (const t of m.trees) assert.ok(!m.wild.has(t));
    shapes.add([...m.wild].sort((a, b) => a - b).join());
  }
  assert.strictEqual(shapes.size, SEEDS.length, 'every map has its own shape');
});

test('every open tile in the forest can be reached from camp', () => {
  for (const s of SEEDS) {
    const m = H.generate(s);
    const seen = new Set([m.camp]), q = [m.camp];
    while (q.length) for (const n of H.neighbors(q.shift())) if (!seen.has(n) && !m.trees.has(n) && !m.wild.has(n)) { seen.add(n); q.push(n); }
    for (let i = 0; i < H.SIZE * H.SIZE; i++) if (!m.trees.has(i) && !m.wild.has(i)) assert.ok(seen.has(i));
  }
});

test('nobody ever enters the deep woods', () => {
  for (const a of H.ANIMAL_ORDER) for (const s of SEEDS.slice(0, 20)) {
    const g = H.newGame(s, a);
    for (let h = 0; h < 2; h++) for (const i of H.reachable(g, h)) assert.ok(!g.map.wild.has(i));
    while (g.status === 'play') {
      const res = H.loose(g, H.chasePlans(g));
      for (const p of [...res.deerPath, ...res.houndPaths.flat()]) assert.ok(!g.map.wild.has(p), a);
    }
  }
});

test('a hound senses a radius-3 disc around itself', () => {
  const g = field('deer', 1);
  put(g, [10, 10], [0, H.SIZE - 1]);
  const v = H.visible(g), has = (dx, dy) => v.has(H.idx(10 + dx, 10 + dy));
  assert.ok(has(3, 0) && has(3, 1) && has(2, 2) && has(0, -3));
  assert.ok(!has(3, 2) && !has(4, 0));
});

// ---------- routines and escapes ----------
test('every animal stays off hounds and out of the pond, and never outpaces the hounds', () => {
  for (const a of H.ANIMAL_ORDER) for (const s of SEEDS.slice(0, 30)) {
    const g = H.newGame(s, a);
    for (let t = 0; t < H.MAX_TURNS && g.status === 'play'; t++) {
      const before = g.deer;
      const res = H.loose(g, H.chasePlans(g));
      if (g.status === 'won') break;
      assert.ok(res.deerPath.length <= 2, a);
      for (const p of res.deerPath) assert.ok(!g.map.water.has(p) && !g.map.wild.has(p), a);
      if (a !== 'boar') assert.ok(res.deerPath.slice(0, -1).every((i) => !g.map.trees.has(i)), a);
      assert.strictEqual(g.hounds.indexOf(g.deer), -1, a);
      assert.ok(H.manhattan(before, g.deer) <= 2, a);
    }
  }
});

test('landmarks are spread out, far from camp, and the animal starts on its route', () => {
  for (const s of SEEDS) {
    const m = H.generate(s);
    const { pond, meadow, thicket } = m.spots;
    for (const i of [pond, meadow, thicket]) {
      assert.ok(H.manhattan(i, m.camp) >= H.MIN_START_DIST);
      assert.ok(!m.trees.has(i) && !m.wild.has(i) && !m.water.has(i));
    }
    const gap = H.LANDMARK_GAP;
    assert.ok(H.manhattan(pond, meadow) >= gap && H.manhattan(pond, thicket) >= gap && H.manhattan(meadow, thicket) >= gap);
    assert.ok(H.neighbors(pond).some((n) => m.water.has(n)));
    assert.ok(m.water.size >= 1 && m.water.size <= 6);
    for (const a of H.ANIMAL_ORDER) {
      const g = H.newGame(s, a);
      assert.ok(a && H.ANIMALS[a].route.some((k) => g.map.spots[k] === g.deer));
    }
  }
});

test('a calm animal walks its route in order, one tile every turn', () => {
  for (const a of H.ANIMAL_ORDER) {
    const g = field(a, 1);
    const stops = H.ANIMALS[a].route.map((k) => g.map.spots[k]);
    const reached = [];
    for (let t = 0; t < 80; t++) {
      const before = g.deer;
      const p = moveOnce(g);
      assert.strictEqual(p.length, 1, a + ' moves every turn');
      assert.strictEqual(H.manhattan(before, g.deer), 1);
      const goal = g.next;                       // the landmark it was walking to
      if (g.deer === stops[goal]) reached.push(goal);
    }
    const expect = [];
    for (let k = 0; expect.length < reached.length; k++) expect.push(k % stops.length);
    assert.deepStrictEqual(reached, expect, a);
  }
});

test('seen, it escapes; out of sight for 2 turns, it goes back to its route', () => {
  const g = field('deer', 1);
  put(g, [5, 7], [0, H.SIZE - 1]);
  moveOnce(g);
  assert.strictEqual(g.fleeing, true);
  put(g, [0, H.SIZE - 1], [1, H.SIZE - 1]);      // the pack is gone
  moveOnce(g); assert.strictEqual(g.fleeing, true);
  moveOnce(g); assert.strictEqual(g.fleeing, true);
  moveOnce(g); assert.strictEqual(g.fleeing, false);
});

test('the deer spots a hound 5 tiles away across open ground, and trees block its view', () => {
  const g = field('deer', 1);
  put(g, [10, 5], [0, H.SIZE - 1]);
  assert.strictEqual(H.noticed(g), true);            // 5 away: outside sight, but the deer sees it
  put(g, [11, 5], [0, H.SIZE - 1]);
  assert.strictEqual(H.noticed(g), false);           // 6 away
  put(g, [10, 5], [0, H.SIZE - 1]);
  g.map.trees.add(H.idx(8, 5));
  assert.strictEqual(H.noticed(g), false);
  assert.strictEqual(H.lineClear(g, g.deer, H.idx(10, 5)), false);
  g.map.trees.delete(H.idx(8, 5)); g.map.trees.add(H.idx(9, 5));
  put(g, [9, 5], [0, H.SIZE - 1]);
  assert.strictEqual(H.noticed(g), false);           // 4 away, hiding in a tree
  const r = field('rabbit', 1);
  put(r, [9, 5], [0, H.SIZE - 1]);
  assert.strictEqual(H.noticed(r), false);           // other animals don't have the deer's eyes
});

test('the deer bounds straight away', () => {
  const g = field('deer', 1);
  put(g, [3, 5], [0, H.SIZE - 1]);
  const seen = [];
  for (let k = 0; k < 3; k++) { moveOnce(g); seen.push(H.xy(g.deer).join(',')); }
  assert.deepStrictEqual(seen, ['6,5', '7,5', '8,5']);
});

test('a running rabbit bursts 2 tiles every other turn, zigzagging: a hop away, then a hop aside, switching sides', () => {
  const g = field('rabbit', 1);
  const chase = () => put(g, [H.xy(g.deer)[0] - 2, H.xy(g.deer)[1]], [0, H.SIZE - 1]);   // a hound keeps 2 behind it
  chase(); const a = moveOnce(g);
  chase(); const mid = moveOnce(g);
  chase(); const b = moveOnce(g);
  assert.strictEqual(a.length, 2); assert.strictEqual(mid.length, 1); assert.strictEqual(b.length, 2);
  const side = (p) => H.xy(p[1])[1] - H.xy(p[0])[1];
  assert.ok(side(a) !== 0 && side(b) !== 0 && Math.sign(side(a)) !== Math.sign(side(b)), `${a.map(H.xy)} | ${b.map(H.xy)}`);
});

test('the boar charges through trees for its thicket, and open ground slows it', () => {
  const g = field('boar', 1);
  for (let x = 0; x < H.SIZE; x++) for (let y = 3; y <= 7; y++) g.map.trees.add(H.idx(x, y)); // a wide belt of trees
  put(g, [5, 8], [0, H.SIZE - 1]);
  const p = moveOnce(g);
  assert.strictEqual(p.length, 2);
  assert.ok(p.every((i) => g.map.trees.has(i)));
  assert.ok(H.manhattan(g.deer, g.map.spots.thicket) < H.manhattan(H.idx(5, 5), g.map.spots.thicket));
  const o = field('boar', 1);
  put(o, [5, 7], [0, H.SIZE - 1]);
  assert.strictEqual(moveOnce(o).length, 1);
});

test('the fox doubles back along its own trail', () => {
  const g = field('fox', 1);
  for (let k = 0; k < 3; k++) { const p = moveOnce(g); g.trail.push({ i: g.deer, t: k + 1 }); }
  const came = g.trail[g.trail.length - 2].i;
  const [fx, fy] = H.xy(g.deer), [cx, cy] = H.xy(came);
  put(g, [fx + (fx - cx), fy + (fy - cy)], [0, H.SIZE - 1]);   // a hound right ahead of it
  moveOnce(g);
  assert.strictEqual(g.deer, came);
});

test('the elk stands its ground for a turn, then trots off', () => {
  const g = field('elk', 1);
  put(g, [5, 8], [0, H.SIZE - 1]);
  assert.strictEqual(moveOnce(g).length, 0);
  assert.strictEqual(moveOnce(g).length, 1);
});

test('no escape ever steps closer to the nearest hound', () => {
  for (const a of H.ANIMAL_ORDER) for (const s of SEEDS.slice(0, 30)) {
    const g = H.newGame(s, a);
    for (let t = 0; t < H.MAX_TURNS && g.status === 'play'; t++) {
      H.loose(g, H.chasePlans(g));
      if (g.status !== 'play') break;
      const near = (i) => Math.min(...g.hounds.map((h) => H.manhattan(h, i)));
      const before = near(g.deer);
      const snap = JSON.stringify([g.heading, g.next, g.fleeing, g.unseen, g.fled, g.back]);
      const p = H.animalStep(g);
      if (g.fleeing) { let d = before; for (const i of p) { assert.ok(near(i) >= d, a); d = near(i); } }
      [g.heading, g.next, g.fleeing, g.unseen, g.fled, g.back] = JSON.parse(snap);
    }
  }
});

// Balance check: a bot that only knows what a player would know, played on many seeds per animal.
// It chases the animal when it can see it, else heads for the freshest strong scent it remembers,
// else sweeps unexplored ground with the two hounds spread apart.
// Usage: node tools/bot.js [games per animal] [animal ...]
const H = require('../hunt.js');
const N = H.SIZE;

function play(seed, animal) {
  const g = H.newGame(seed, animal);
  const mem = new Map();      // tile -> { l: level, t: turn read }
  const visited = new Set();
  while (g.status === 'play') {
    let target = null;
    const seenIt = g.turn > 1 && H.animalVisible(g);
    if (seenIt) target = g.deer;
    if (target == null) {
      let best = 0;
      for (const [i, { l, t }] of mem) { const v = l - 0.5 * (g.turn - t); if (v > best) { best = v; target = i; } }
    }
    const plans = new Map();
    for (let h = 0; h < 2; h++) {
      const r = [...H.reachable(g, h, plans)];
      if (!r.length) continue;
      let score;
      if (target != null) {
        const t = target;
        // in sight: both hounds close straight in (the elk needs both). Chasing scent: keep a little apart.
        const apart = !seenIt;
        score = (a) => H.manhattan(a, t) + (apart && h && H.manhattan(a, plans.get(0) ?? g.hounds[0]) < 2 ? 1 : 0);
      } else {
        score = (a) => {
          const [ax, ay] = H.xy(a);
          let un = 0;
          for (let dy = -H.SIGHT_R; dy <= H.SIGHT_R; dy++) for (let dx = -H.SIGHT_R; dx <= H.SIGHT_R; dx++) {
            const x = ax + dx, y = ay + dy;
            if (dx * dx + dy * dy <= H.SIGHT && x >= 0 && y >= 0 && x < N && y < N && !visited.has(H.idx(x, y))) un++;
          }
          return -un + (plans.size ? -0.3 * H.manhattan(a, [...plans.values()][0]) : 0);
        };
      }
      r.sort((a, b) => score(a) - score(b) || a - b);
      plans.set(h, r[0]);
    }
    H.loose(g, plans);
    for (const i of g.sniffed) {
      visited.add(i);
      const l = g.seen.get(i);
      if (l > 0) mem.set(i, { l, t: g.turn }); else mem.delete(i);
    }
  }
  return g;
}

const med = (a) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : '-'; };
const n = Number(process.argv[2]) || 300;
const which = process.argv.length > 3 ? process.argv.slice(3) : H.ANIMAL_ORDER;
for (const a of which) {
  let wins = 0, atPar = 0;
  const turns = [], pars = [];
  for (let s = 0; s < n; s++) {
    const seed = H.seedFromString('t' + s);
    const g = play(seed, a), p = H.par(seed, a);
    pars.push(p);
    if (g.status === 'won') { wins++; turns.push(g.turn); if (g.turn <= p) atPar++; }
  }
  console.log(a.padEnd(7), 'bot wins', (100 * wins / n).toFixed(0) + '%', 'median', med(turns),
    '| par median', med(pars), '| at/under par', (100 * atPar / n).toFixed(0) + '%');
}

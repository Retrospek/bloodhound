(function () {
  'use strict';
  const H = window.Hunt, P = window.Pix, K = window.Kennel;
  const N = H.SIZE, T = P.T;
  const $ = (id) => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEP = reduced ? 0 : 95;          // ms per tile when running
  const REVEAL = reduced ? 0 : 260;       // ms for mist to clear
  const MIST = 0.8;                       // morning mist: the grass shows through, nothing else

  const board = $('board');
  const ctx = board.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  let game, label, daily;
  let ground, mist, trees, hazy, wildLayer, landLayer;
  let plans = new Map();
  let selected = -1, hover = -1, busy = false;
  // what the player has been shown so far (game state runs ahead during animation)
  let shownSeen = new Map(), revealAt = new Map(), fading = new Map(); // fading: idx -> {lvl, t} as fog rolls back in
  let hounds = [], deer = null;   // display tokens

  // ---------- dates ----------
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const prettyDate = () => new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  // ---------- sizing ----------
  function fit() {
    const wide = innerWidth > 900;
    const avail = wide ? Math.min(innerWidth - 400, innerHeight - 130) : Math.min(innerWidth - 84, 600);
    // crisp whole-number scaling when there's room (2x or 3x on desktops), else fit, no smaller than 14px tiles
    const base = N * T;
    const scale = avail >= base * 2 ? Math.min(3, Math.floor(avail / base)) : Math.max(N * 14, avail) / base;
    board.style.setProperty('--board', Math.round(base * scale) + 'px');
  }

  // ---------- tokens ----------
  const tok = (i) => { const [x, y] = H.xy(i); return { x, y, path: [], t0: 0, flip: false, from: i }; };
  function runAlong(token, start, path, delay) {
    token.from = start; token.path = path.slice(); token.t0 = performance.now() + (delay || 0);
  }
  function tokenPos(token, now) {
    if (!token.path.length) return token;
    const k = STEP ? (now - token.t0) / STEP : Infinity;
    if (k <= 0) { const [x, y] = H.xy(token.from); return { x, y, running: false }; }
    const pts = [token.from, ...token.path];
    if (k >= pts.length - 1) {
      const [x, y] = H.xy(pts[pts.length - 1]);
      token.x = x; token.y = y; token.path = [];
      return token;
    }
    const s = Math.floor(k), f = k - s;
    const [ax, ay] = H.xy(pts[s]), [bx, by] = H.xy(pts[s + 1]);
    if (bx !== ax) token.flip = bx < ax;
    return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, running: true };
  }

  // ---------- drawing ----------
  function tileRect(i) { const [x, y] = H.xy(i); return [x * T, y * T]; }

  function draw(now) {
    ctx.drawImage(ground, 0, 0);

    // mist over everything the pack can't sense right now; it clears and rolls back in with a short fade
    for (let i = 0; i < N * N; i++) {
      if (game.map.wild.has(i)) continue;   // deep woods are drawn on top, never misted
      const [x, y] = tileRect(i);
      if (!shownSeen.has(i)) {
        const f = fading.get(i);
        const k = f && REVEAL ? Math.min(1, (now - f.t) / REVEAL) : 1;
        if (k < 1) P.drawScent(ctx, f.lvl, x, y, false); else if (f) fading.delete(i);
        ctx.globalAlpha = MIST * k; ctx.drawImage(mist, x, y, T, T, x, y, T, T); ctx.globalAlpha = 1;
        continue;
      }
      const t = revealAt.get(i);
      if (t && REVEAL && now - t < REVEAL) {
        ctx.globalAlpha = MIST * (1 - (now - t) / REVEAL);
        ctx.drawImage(mist, x, y, T, T, x, y, T, T);
        ctx.globalAlpha = 1;
      }
      P.drawScent(ctx, shownSeen.get(i), x, y, false);
    }
    ctx.drawImage(landLayer, 0, 0);   // pond, meadow and thicket are always in view
    const [cx, cy] = tileRect(game.map.camp);
    if (!game.hounds.includes(game.map.camp)) P.drawTent(ctx, cx, cy);
    // trees still in the mist look hazy
    for (const i of game.map.trees) {
      const [x, y] = tileRect(i);
      ctx.drawImage(shownSeen.has(i) ? trees : hazy, x, y, T, T, x, y, T, T);
    }
    ctx.drawImage(wildLayer, 0, 0);

    // planning overlays
    if (selected >= 0 && !busy) {
      const reach = H.reachable(game, selected, plans);
      for (const i of reach) corners(i, i === hover ? '#ffffff' : 'rgba(255,255,255,.75)', i === hover);
    }
    for (const [h, dest] of plans) {
      planArrow([game.hounds[h], ...H.houndPath(game, h, dest)]);
      const [x, y] = tileRect(dest);
      const [hx] = H.xy(game.hounds[h]);
      P.drawDog(ctx, K.data.pack[h], 'stand', x, y, H.xy(dest)[0] < hx, 0.5);
    }

    // creatures, back to front
    const items = [];
    if (deer && deer.shown) { const p = tokenPos(deer, now); items.push({ y: p.y, d: () => P.drawAnimal(ctx, game.animal.id, p.running ? 'run' : 'stand', Math.round(p.x * T), Math.round(p.y * T), deer.flip) }); }
    hounds.forEach((t, h) => {
      const p = tokenPos(t, now);
      const idle = !p.running && !reduced && Math.floor((now + h * 700) / 450) % 6 === 0;
      const frame = p.running ? (Math.floor(now / 90) % 2 ? 'run' : 'stand') : idle ? 'wag' : 'stand';
      items.push({ y: p.y, d: () => {
        P.drawDog(ctx, K.data.pack[h], frame, Math.round(p.x * T), Math.round(p.y * T), t.flip);
        if (h === selected && !busy) arrow(Math.round(p.x * T) + 8, Math.round(p.y * T) - 1 - (reduced ? 0 : Math.floor(now / 250) % 2));
      } });
    });
    items.sort((a, b) => a.y - b.y).forEach((it) => it.d());

    // anything standing in the trees shows through the leaves
    const inTrees = new Set();
    for (const t of [...hounds, ...(deer && deer.shown ? [deer] : [])]) {
      const p = tokenPos(t, now), i = H.idx(Math.round(p.x), Math.round(p.y));
      if (game.map.trees.has(i)) inTrees.add(i);
    }
    ctx.globalAlpha = 0.6;
    for (const i of inTrees) { const [x, y] = tileRect(i); ctx.drawImage(shownSeen.has(i) ? trees : hazy, x, y, T, T, x, y, T, T); }
    ctx.globalAlpha = 1;
  }
  // a chunky pixel arrow along the planned run, from the hound to just short of its destination
  function planArrow(pts) {
    if (pts.length < 2) return;
    const c = (i) => { const [x, y] = tileRect(i); return [x + 8, y + 8]; };
    const segs = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = c(pts[k]); let [bx, by] = c(pts[k + 1]);
      if (k === pts.length - 2) { bx -= Math.sign(bx - ax) * 6; by -= Math.sign(by - ay) * 6; } // stop where the head starts
      segs.push([ax, ay, bx, by]);
    }
    const [ax, ay, bx, by] = segs[segs.length - 1];
    const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
    const line = (w, col) => {
      ctx.fillStyle = col;
      for (const [x1, y1, x2, y2] of segs) ctx.fillRect(Math.min(x1, x2) - w, Math.min(y1, y2) - w, Math.abs(x2 - x1) + 2 * w, Math.abs(y2 - y1) + 2 * w);
    };
    // head: a stepped triangle, 4 rows deep, pointing along (dx, dy)
    const head = (grow, col) => {
      ctx.fillStyle = col;
      for (let r = 0; r < 4; r++) {
        const half = 3 - r + grow, along = r + (grow ? 0 : 0);
        const px = bx + dx * along, py = by + dy * along;
        if (dx) ctx.fillRect(px - (grow && r === 3 ? 0 : 0), py - half, 1 + (grow ? 1 : 0), 2 * half + 1);
        else ctx.fillRect(px - half, py, 2 * half + 1, 1 + (grow ? 1 : 0));
      }
    };
    line(2, '#142519'); head(1, '#142519');
    line(1, '#f6d55c'); head(0, '#f6d55c');
  }
  function corners(i, col, fill) {
    const [x, y] = tileRect(i);
    if (fill) { ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x, y, T, T); }
    ctx.fillStyle = col;
    for (const [a, b, w, h] of [[0, 0, 3, 1], [0, 0, 1, 3], [13, 0, 3, 1], [15, 0, 1, 3], [0, 15, 3, 1], [0, 13, 1, 3], [13, 15, 3, 1], [15, 13, 1, 3]]) ctx.fillRect(x + a, y + b, w, h);
  }
  function arrow(x, y) {
    ctx.fillStyle = '#142519';
    ctx.fillRect(x - 3, y - 4, 7, 1); ctx.fillRect(x - 2, y - 3, 5, 1); ctx.fillRect(x - 1, y - 2, 3, 1);
    ctx.fillStyle = '#f6d55c';
    ctx.fillRect(x - 2, y - 4, 5, 1); ctx.fillRect(x - 1, y - 3, 3, 1); ctx.fillRect(x, y - 2, 1, 1);
  }
  function loop(now) { draw(now); requestAnimationFrame(loop); }

  // ---------- side panel ----------
  function spriteCanvas(id, size, locked) {
    const c = document.createElement('canvas');
    c.width = T; c.height = T;
    const x = c.getContext('2d');
    P.drawDog(x, id, 'stand', 0, 0, false);
    if (locked) {
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = '#0f1d13'; x.fillRect(0, 0, T, T);
    }
    if (size) { c.style.width = c.style.height = size + 'px'; }
    return c;
  }
  function renderPack() {
    const el = $('pack');
    el.textContent = '';
    K.data.pack.forEach((id, h) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hcard' + (h === selected ? ' sel' : '') + (plans.has(h) ? ' ready' : '');
      b.appendChild(spriteCanvas(id));
      const txt = document.createElement('span');
      txt.innerHTML = `<b></b><small>${plans.has(h) ? 'Ready to run' : 'Staying put'}</small>`;
      txt.querySelector('b').textContent = K.nameOf(id);
      b.appendChild(txt);
      b.addEventListener('click', () => { if (!busy && game.status === 'play') select(selected === h ? -1 : h); });
      el.appendChild(b);
    });
  }
  function renderLegend() {
    const names = ['Faint', 'Noticeable', 'Strong', 'Overpowering'];
    const ul = $('legend');
    ul.textContent = '';
    names.forEach((n, k) => {
      const li = document.createElement('li');
      const c = document.createElement('canvas');
      c.width = T; c.height = T;
      P.drawScent(c.getContext('2d'), k + 1, 0, 0, false);
      li.appendChild(c);
      li.append(n);
      ul.appendChild(li);
    });
    // the three landmarks the animals walk between, drawn as they look on the map
    const marks = { Pond: { water: new Set([0]) }, Meadow: { meadow: true }, Thicket: { thicket: true } };
    for (const [n, m] of Object.entries(marks)) {
      const li = document.createElement('li');
      const c = document.createElement('canvas');
      c.width = T; c.height = T;
      const tile = P.makeLandmarks(7, 1, { water: m.water || new Set(), trees: new Set(), wild: new Set(),
        spots: { meadow: m.meadow ? 0 : -99, thicket: m.thicket ? 0 : -99 } });
      c.getContext('2d').drawImage(tile, 0, 0);
      li.appendChild(c);
      li.append(n);
      ul.appendChild(li);
    }
  }
  function renderSide() {
    $('turnNum').textContent = game.turn;
    $('turnMax').textContent = H.MAX_TURNS;
    $('loose').disabled = busy || game.status !== 'play';
    board.classList.toggle('busy', busy);
    renderPack();
    const s = K.data.stats;
    const bits = [`Hunts ${s.hunts}`, `Catches ${s.catches}`];
    if (s.best !== Infinity) bits.push(`Best ${s.best} turns`);
    if (s.streak) bits.push(`Daily streak ${s.streak}`);
    $('stats').textContent = bits.join('   ');
  }
  const say = (m) => { $('status').textContent = m; };

  // ---------- game flow ----------
  function start(practice, brief = true) {
    daily = !practice;
    label = daily ? todayKey() : 'practice';
    const seed = daily ? H.seedFromString(label) : (Math.random() * 2 ** 32) >>> 0;
    const animal = daily ? H.dailyAnimal(label) : H.ANIMAL_ORDER[Math.floor(Math.random() * H.ANIMAL_ORDER.length)];
    game = H.newGame(seed, animal);
    ground = P.makeGround(seed, N);
    mist = P.makeMist(seed, N);
    trees = P.makeTrees(seed, N, game.map.trees);
    wildLayer = P.makeWild(seed, N, game.map.wild);
    landLayer = P.makeLandmarks(seed, N, game.map);
    hazy = document.createElement('canvas');
    hazy.width = hazy.height = N * T;
    const hx = hazy.getContext('2d');
    hx.drawImage(trees, 0, 0);
    hx.globalCompositeOperation = 'source-atop';
    hx.fillStyle = 'rgba(232,240,222,.45)';
    hx.fillRect(0, 0, N * T, N * T);
    plans = new Map(); selected = -1; busy = false;
    shownSeen = new Map(); revealAt = new Map(); fading = new Map();
    game.par = H.par(seed, animal);
    hounds = game.hounds.map(tok);
    deer = Object.assign(tok(game.deer), { shown: false });
    $('when').textContent = `${daily ? prettyDate() : 'Practice'}: ${the()} hunt`;
    $('end').hidden = true;
    say('Click a hound, then a tile up to 2 steps away. Loose them to see what they sense.');
    renderSide();
    if (brief) showBrief();
  }

  // ---------- the animal card ----------
  const the = () => game.animal.name.toLowerCase();
  const aName = () => (/^[aeiou]/i.test(game.animal.name) ? 'an ' : 'a ') + the();
  function showBrief() {
    const c = $('briefArt'), x = c.getContext('2d');
    x.clearRect(0, 0, T, T);
    P.drawAnimal(x, game.animal.id, 'stand', 0, 0, false);
    $('briefTitle').textContent = daily ? `Today you're hunting ${aName()}` : `Practice: you're hunting ${aName()}`;
    const ul = $('briefRules');
    ul.textContent = '';
    for (const r of game.animal.rules) { const li = document.createElement('li'); li.textContent = r; ul.appendChild(li); }
    $('brief').hidden = false;
    $('go').focus();
  }

  function select(h) { selected = h; renderSide(); }

  function tileAt(e) {
    const r = board.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N);
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : H.idx(x, y);
  }

  board.addEventListener('pointermove', (e) => { hover = tileAt(e); });
  board.addEventListener('pointerleave', () => { hover = -1; });
  board.addEventListener('pointerdown', (e) => {
    if (busy || game.status !== 'play') return;
    const i = tileAt(e);
    if (i < 0) return;
    const h = game.hounds.indexOf(i);
    if (h >= 0) {
      // clicking the selected hound again cancels its run
      if (h === selected && plans.has(h)) { plans.delete(h); say(`${K.nameOf(K.data.pack[h])} will stay put.`); }
      select(h === selected ? -1 : h);
      return;
    }
    for (const [ph, d] of plans) if (d === i && ph !== selected) { select(ph); return; }
    if (selected >= 0 && H.reachable(game, selected, plans).has(i)) {
      plans.set(selected, i);
      const other = game.hounds.findIndex((_, k) => k !== selected && !plans.has(k));
      select(other);
      if (plans.size === game.hounds.length) say('Both hounds have their orders. Loose them when ready.');
      return;
    }
    select(-1);
  });

  function loose() {
    if (busy || game.status !== 'play') return;
    busy = true;
    const was = game.hounds.slice();
    const deerWasShown = deer.shown;
    const deerFrom = game.deer;
    const res = H.loose(game, plans);
    plans = new Map(); selected = -1;
    hounds.forEach((t, h) => { if (res.houndPaths[h].length) runAlong(t, was[h], res.houndPaths[h]); });
    renderSide();
    const runTime = Math.max(0, ...res.houndPaths.map((p) => p.length)) * STEP;

    setTimeout(() => {
      const now = performance.now();
      if (res.caught) {
        deer.shown = true; const [x, y] = H.xy(game.deer); deer.x = x; deer.y = y; deer.path = [];
        reveal(now);
        say(`${K.nameOf(K.data.pack[res.catcher])} caught the ${the()} on turn ${game.turn}!`);
        return finish();
      }
      reveal(now);
      const seeNow = H.animalVisible(game);   // the fox stays hidden unless a hound is right beside it
      if (seeNow && deerWasShown && res.deerPath.length) runAlong(deer, deerFrom, res.deerPath);
      else { const [x, y] = H.xy(game.deer); deer.x = x; deer.y = y; deer.path = []; }
      deer.shown = seeNow;

      say('');

      busy = false;
      if (game.status === 'lost') { say(`The ${the()} got away. Its last spot is shown on the map.`); return finish(); }
      renderSide();
    }, runTime + 30);
  }

  function reveal(now) {
    const next = new Map();
    for (const i of game.sniffed) {
      next.set(i, game.seen.get(i));
      if (!shownSeen.has(i)) { revealAt.set(i, now); fading.delete(i); }
    }
    for (const [i, lvl] of shownSeen) if (!next.has(i)) fading.set(i, { lvl, t: now });
    shownSeen = next;
  }

  function finish() {
    busy = true;
    renderSide();
    const won = game.status === 'won';
    const share = H.shareText(game, label);
    const fresh = K.record({ won, turns: game.turn, daily, dateKey: label, share });
    setTimeout(() => endScreen(won, share, fresh), won ? 900 : 700);
  }

  function endScreen(won, share, fresh, doneToday) {
    $('endTitle').textContent = doneToday ? "You've hunted today" : won ? `Caught the ${the()} on turn ${game.turn}` : `The ${the()} got away`;
    $('endBody').textContent = doneToday
      ? 'A new animal comes tomorrow. You can keep practising on random forests until then.'
      : won ? (game.turn < game.par ? `Par was ${game.par}. You beat it by ${game.par - game.turn}.` : game.turn === game.par ? `Right on par.` : `Par was ${game.par}.`)
      : `After ${H.MAX_TURNS} turns it was still out there. Par was ${game.par}.`;
    const u = $('unlocks');
    u.textContent = '';
    for (const id of fresh || []) {
      const d = document.createElement('div');
      d.className = 'unlock';
      d.appendChild(spriteCanvas(id));
      const t = document.createElement('span');
      t.textContent = `${K.nameOf(id)} joined your kennel`;
      d.appendChild(t);
      u.appendChild(d);
    }
    $('share').textContent = share;
    $('copy').textContent = 'Copy result';
    $('copy').dataset.share = share;
    $('end').hidden = false;
    $('copy').focus();
    renderSide();
  }

  // ---------- kennel ----------
  function openKennel() {
    const wrap = $('dogs');
    wrap.textContent = '';
    for (const u of K.UNLOCKS) {
      const have = K.data.unlocked.includes(u.id);
      const inPack = K.data.pack.includes(u.id);
      const card = document.createElement('div');
      card.className = 'dog' + (inPack ? ' in' : '') + (have ? '' : ' locked');
      card.appendChild(spriteCanvas(u.id, 80, !have));
      if (have) {
        const inp = document.createElement('input');
        inp.value = K.nameOf(u.id);
        inp.maxLength = 14;
        inp.setAttribute('aria-label', 'Dog name');
        inp.addEventListener('change', () => { K.rename(u.id, inp.value); inp.value = K.nameOf(u.id); renderSide(); });
        card.appendChild(inp);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.textContent = inPack ? 'In your pack' : 'Take on the hunt';
        b.disabled = inPack;
        b.addEventListener('click', () => { K.togglePack(u.id); openKennel(); renderSide(); });
        card.appendChild(b);
      } else {
        const n = document.createElement('b');
        n.textContent = 'Locked';
        card.appendChild(n);
        const p = document.createElement('p');
        p.className = 'hint';
        p.textContent = u.hint;
        card.appendChild(p);
      }
      wrap.appendChild(card);
    }
    $('kennel').hidden = false;
  }

  // ---------- wiring ----------
  $('loose').addEventListener('click', loose);
  $('practice').addEventListener('click', () => start(true));
  $('again').addEventListener('click', () => start(true));
  $('kennelBtn').addEventListener('click', openKennel);
  $('endKennel').addEventListener('click', () => { $('end').hidden = true; openKennel(); });
  $('go').addEventListener('click', () => { $('brief').hidden = true; });
  // How to play: from the side panel it just opens; from the animal card it hides the card and brings it back after
  $('howBtn').addEventListener('click', () => HowTo.open());
  $('briefHow').addEventListener('click', () => { $('brief').hidden = true; HowTo.open(() => { $('brief').hidden = false; $('go').focus(); }); });
  $('closeKennel').addEventListener('click', () => { $('kennel').hidden = true; });
  $('closeEnd').addEventListener('click', () => { $('end').hidden = true; if (game.status !== 'play') start(true); });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('copy').dataset.share); $('copy').textContent = 'Copied'; }
    catch { $('copy').textContent = 'Copy failed. Select the grid above instead.'; }
  });
  document.addEventListener('keydown', (e) => {
    if (HowTo.isOpen()) return;     // the how-to sheet handles its own keys
    if (!$('brief').hidden) return; // its button has focus, so Enter and Space start the hunt
    if (!$('kennel').hidden || !$('end').hidden) {
      if (e.key === 'Escape') { $('kennel').hidden = true; if (!$('end').hidden) $('closeEnd').click(); }
      return;
    }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); loose(); }
    else if (e.key === '1' || e.key === '2') { if (!busy && game.status === 'play') select(+e.key - 1); }
    else if (e.key === 'Escape') select(-1);
  });
  addEventListener('resize', fit);
  new ResizeObserver(fit).observe(document.documentElement);

  fit();
  renderLegend();
  const done = K.dailyDone(todayKey());
  if (done) {
    start(true, false);
    endScreen(done.won, done.share, [], true);
  } else {
    start(false);
  }
  // first visit: the how-to sheet comes before anything else, then whatever card was waiting
  if (!HowTo.seen()) {
    const waiting = ['brief', 'end'].filter((id) => !$(id).hidden);
    waiting.forEach((id) => { $(id).hidden = true; });
    HowTo.open(() => waiting.forEach((id) => { $(id).hidden = false; if (id === 'brief') $('go').focus(); }));
  }
  requestAnimationFrame(loop);
  // debugging hook, only when running locally: the live site doesn't hand out the animal's position
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') window.__hunt = () => game;
})();

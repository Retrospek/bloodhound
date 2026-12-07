// How to play: a short sheet of five steps, each a little pixel scene drawn with the game's own sprites.
// Opens on the first visit and from the "How to play" links. window.HowTo.open(onClose)
(function () {
  'use strict';
  const P = window.Pix, H = window.Hunt, K = window.Kennel;
  const T = P.T, W = 7, Ht = 5;               // each scene is 7×5 tiles
  const $ = (id) => document.getElementById(id);
  const at = (x, y) => y * W + x;

  // ---------- drawing helpers ----------
  function base(ctx, seed, trees) {
    const g = P.makeGround(seed, W);
    ctx.drawImage(g, 0, 0, W * T, Ht * T, 0, 0, W * T, Ht * T);
    if (trees) ctx.drawImage(P.makeTrees(seed, W, new Set(trees.map(([x, y]) => at(x, y)))), 0, 0);
  }
  // mist everywhere outside a hound's 3-tile sight (dx² + dy² ≤ 10)
  function fog(ctx, seed, hx, hy) {
    const m = P.makeMist(seed, W);
    ctx.globalAlpha = 0.86;
    for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) {
      if ((x - hx) ** 2 + (y - hy) ** 2 > 10) ctx.drawImage(m, x * T, y * T, T, T, x * T, y * T, T, T);
    }
    ctx.globalAlpha = 1;
  }
  // the same chunky yellow arrow the board uses, through tile centres
  function arrow(ctx, pts) {
    const c = ([x, y]) => [x * T + 8, y * T + 8];
    const segs = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = c(pts[k]); let [bx, by] = c(pts[k + 1]);
      if (k === pts.length - 2) { bx -= Math.sign(bx - ax) * 6; by -= Math.sign(by - ay) * 6; }
      segs.push([ax, ay, bx, by]);
    }
    const [ax, ay, bx, by] = segs[segs.length - 1];
    const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
    const line = (w, col) => { ctx.fillStyle = col; for (const [x1, y1, x2, y2] of segs) ctx.fillRect(Math.min(x1, x2) - w, Math.min(y1, y2) - w, Math.abs(x2 - x1) + 2 * w, Math.abs(y2 - y1) + 2 * w); };
    const head = (grow, col) => {
      ctx.fillStyle = col;
      for (let r = 0; r < 4; r++) {
        const half = 3 - r + grow, px = bx + dx * r, py = by + dy * r;
        if (dx) ctx.fillRect(px, py - half, 1 + grow, 2 * half + 1); else ctx.fillRect(px - half, py, 2 * half + 1, 1 + grow);
      }
    };
    line(2, '#142519'); head(1, '#142519'); line(1, '#f6d55c'); head(0, '#f6d55c');
  }
  // white corner ticks: a tile you can send the selected hound to
  function corners(ctx, x, y) {
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    for (const [a, b, w, h] of [[0, 0, 3, 1], [0, 0, 1, 3], [13, 0, 3, 1], [15, 0, 1, 3], [0, 15, 3, 1], [0, 13, 1, 3], [13, 15, 3, 1], [15, 13, 1, 3]]) ctx.fillRect(x * T + a, y * T + b, w, h);
  }
  // a small dotted path between tiles (the animal's routine)
  function dots(ctx, pts, col) {
    ctx.fillStyle = col;
    for (let k = 0; k < pts.length - 1; k++) {
      let [x, y] = pts[k];
      const [tx, ty] = pts[k + 1];
      while (x !== tx || y !== ty) {
        const nx = x + Math.sign(tx - x), ny = nx !== x ? y : y + Math.sign(ty - y);
        for (let s = 1; s <= 3; s++) {
          const px = Math.round((x + (nx - x) * s / 4) * T + 7), py = Math.round((y + (ny - y) * s / 4) * T + 7);
          ctx.fillRect(px, py, 2, 2);
        }
        x = nx; y = ny;
      }
    }
  }
  const dog = (ctx, h, x, y, flip) => P.drawDog(ctx, K.data.pack[h], 'stand', x * T, y * T, !!flip);
  const beast = (ctx, id, x, y, flip, frame) => P.drawAnimal(ctx, id, frame || 'stand', x * T, y * T, !!flip);
  function alert(ctx, x, y) {   // a little "!" over a startled animal
    ctx.fillStyle = '#142519'; ctx.fillRect(x * T + 6, y * T - 7, 4, 8);
    ctx.fillStyle = '#f6d55c'; ctx.fillRect(x * T + 7, y * T - 6, 2, 4); ctx.fillRect(x * T + 7, y * T - 1, 2, 1);
  }

  // ---------- the five steps ----------
  const STEPS = [
    {
      title: 'Send out your hounds',
      body: () => 'Click a hound, then any tile up to 2 steps away. Plan both hounds, then press Loose the hounds (or Space) and they run together. A tree ends a run, and a hound that starts in a tree only gets 1 step.',
      draw(ctx) {
        base(ctx, 11, [[4, 0], [5, 3], [0, 4]]);
        for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) {
          const d = Math.abs(x - 2) + Math.abs(y - 2);
          if (d >= 1 && d <= 2 && !(x === 2 && y === 3)) corners(ctx, x, y);
        }
        arrow(ctx, [[2, 2], [3, 2], [4, 2]]);
        dog(ctx, 0, 2, 2); dog(ctx, 1, 2, 3);
        P.drawDog(ctx, K.data.pack[0], 'stand', 4 * T, 2 * T, false, 0.5);
      },
    },
    {
      title: 'Sniff out the trail',
      body: () => 'Your hounds sense 3 tiles around them. The rest of the forest is fog. Scent runs from yellow (faint) to red (strong) and fades with age, so red means the animal was just here.',
      draw(ctx) {
        base(ctx, 23, [[0, 0], [6, 4], [5, 0]]);
        fog(ctx, 23, 2, 3);
        for (const [x, y, l] of [[0, 2, 1], [1, 1, 1], [2, 1, 2], [3, 1, 2], [4, 1, 3], [5, 2, 4]]) P.drawScent(ctx, l, x * T, y * T, false);
        dog(ctx, 0, 2, 3);
      },
    },
    {
      title: 'Learn its routine',
      body: () => 'Every animal walks between the pond, the meadow and the thicket in a set order, one tile every turn. The card at the start of each hunt tells you its route, so you can get ahead of it.',
      draw(ctx) {
        base(ctx, 37, [[6, 3], [6, 4], [4, 4], [5, 2]]);
        const map = { water: new Set([at(5, 0), at(6, 0), at(6, 1)]), trees: new Set([at(6, 3), at(6, 4), at(4, 4), at(5, 2)]), wild: new Set(),
          spots: { pond: at(5, 1), meadow: at(1, 2), thicket: at(5, 4) } };
        ctx.drawImage(P.makeLandmarks(37, W, map), 0, 0);
        dots(ctx, [[1, 2], [5, 1], [5, 4], [1, 2]], '#f4efd8');
        beast(ctx, 'deer', 2, 2);
      },
    },
    {
      title: 'Once it sees you, it bolts',
      body: () => 'When an animal is inside a hound\'s sight, it runs in its own way, and each one has a special trick. Lose it for 2 turns and it settles back into its routine.',
      draw(ctx) {
        base(ctx, 41, [[3, 0], [6, 4], [0, 0]]);
        fog(ctx, 41, 1, 2);
        arrow(ctx, [[4, 2], [5, 2], [6, 2]]);
        dog(ctx, 0, 1, 2);
        beast(ctx, 'deer', 4, 2, false, 'run');
        alert(ctx, 4, 2);
      },
    },
    {
      title: 'Catch it',
      body: () => `Run a hound onto the animal, or straight through it, to make the catch. You have ${H.MAX_TURNS} turns. Beat par and share your hunt.`,
      draw(ctx) {
        base(ctx, 53, [[5, 0], [6, 3], [0, 4]]);
        arrow(ctx, [[1, 2], [2, 2], [3, 2]]);
        dog(ctx, 0, 1, 2);
        beast(ctx, 'rabbit', 2, 2, true);
        dog(ctx, 1, 4, 3, true);
      },
    },
  ];

  // ---------- the sheet ----------
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let step = 0, onClose = null;
  const art = $('howArt'), ctx = art.getContext('2d');

  function render(dir) {
    const s = STEPS[step];
    ctx.clearRect(0, 0, art.width, art.height);
    s.draw(ctx);
    $('howTitle').textContent = s.title;
    $('howBody').textContent = s.body();
    $('howBack').disabled = step === 0;
    $('howNext').textContent = step === STEPS.length - 1 ? 'Start hunting' : 'Next';
    [...$('howPips').children].forEach((b, k) => { b.setAttribute('aria-current', k === step ? 'step' : 'false'); });
    if (dir) {   // the new step slides in from the side you're heading toward
      $('howPanel').animate(
        reduced ? [{ opacity: 0 }, { opacity: 1 }]
                : [{ opacity: 0, transform: `translateX(${dir * 12}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
  }
  function go(k) {
    if (k < 0 || k >= STEPS.length || k === step) return;
    const dir = Math.sign(k - step);
    step = k; render(dir);
  }
  function close() {
    $('howto').hidden = true;
    try { localStorage.setItem('bloodhound.howto', '1'); } catch (e) { /* private mode: it shows again next time */ }
    const cb = onClose; onClose = null;
    if (cb) cb();
  }
  function open(cb) {
    onClose = cb || null;
    step = 0; render(0);
    $('howto').hidden = false;
    $('howNext').focus();
  }

  const pips = $('howPips');
  STEPS.forEach((s, k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pip';
    b.setAttribute('aria-label', `Step ${k + 1}: ${s.title}`);
    b.addEventListener('click', () => go(k));
    pips.appendChild(b);
  });
  $('howBack').addEventListener('click', () => go(step - 1));
  $('howNext').addEventListener('click', () => (step === STEPS.length - 1 ? close() : go(step + 1)));
  $('howSkip').addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if ($('howto').hidden) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(step + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(step - 1); }
    else if (e.key === 'Escape') close();
  }, true);

  const seen = () => { try { return localStorage.getItem('bloodhound.howto') === '1'; } catch (e) { return false; } };
  window.HowTo = { open, seen, isOpen: () => !$('howto').hidden };
})();

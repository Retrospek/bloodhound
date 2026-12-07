// Bloodhound kennel: collected dogs, names, chosen pack, stats, today's daily. localStorage only.
(function (root) {
  'use strict';
  const KEY = 'bloodhound.v1';

  // How each dog joins the kennel. Looks only: no dog plays differently.
  const UNLOCKS = [
    { id: 'shaka', hint: 'Starts in your kennel', test: () => true },
    { id: 'frank', hint: 'Starts in your kennel', test: () => true },
    { id: 'rusty', hint: 'Catch your first deer', test: (s) => s.catches >= 1 },
    { id: 'moss', hint: 'Finish 10 hunts', test: (s) => s.hunts >= 10 },
    { id: 'bramble', hint: 'Catch a deer in 10 turns or fewer', test: (s) => s.best <= 10 },
    { id: 'pepper', hint: 'Catch 5 deer', test: (s) => s.catches >= 5 },
    { id: 'juniper', hint: 'Win 3 daily hunts in a row', test: (s) => s.streak >= 3 },
    { id: 'clover', hint: 'Catch a deer in 7 turns or fewer', test: (s) => s.best <= 7 },
  ];

  function fresh() {
    return {
      names: {},
      unlocked: ['shaka', 'frank'],
      pack: ['shaka', 'frank'],
      stats: { hunts: 0, catches: 0, best: Infinity, streak: 0, lastDailyWin: null },
      daily: null,
    };
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (!d) return fresh();
      const f = fresh();
      d.stats = Object.assign(f.stats, d.stats);
      if (d.stats.best === null) d.stats.best = Infinity;
      return Object.assign(f, d);
    } catch { return fresh(); }
  }
  let data = load();
  function save() {
    const out = JSON.parse(JSON.stringify(data, (k, v) => (v === Infinity ? null : v)));
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch { /* storage full or blocked */ }
  }

  const nameOf = (id) => data.names[id] || root.Pix.breed(id).name;
  function rename(id, name) {
    const n = String(name).trim().slice(0, 14);
    if (n) data.names[id] = n; else delete data.names[id];
    save();
  }
  function togglePack(id) {
    if (!data.unlocked.includes(id)) return;
    if (data.pack.includes(id)) return; // always two in the pack; pick another to swap
    data.pack = [data.pack[1], id];
    save();
  }

  const dayBefore = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    const t = new Date(y, m - 1, d - 1);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  };

  // Record a finished hunt. Returns the ids of any dogs that just joined.
  function record({ won, turns, daily, dateKey, share }) {
    const s = data.stats;
    s.hunts++;
    if (won) { s.catches++; s.best = Math.min(s.best, turns); }
    if (daily) {
      if (won) { s.streak = s.lastDailyWin === dayBefore(dateKey) ? s.streak + 1 : 1; s.lastDailyWin = dateKey; }
      else s.streak = 0;
      data.daily = { date: dateKey, won, turns, share };
    }
    const fresh = [];
    for (const u of UNLOCKS) if (!data.unlocked.includes(u.id) && u.test(s)) { data.unlocked.push(u.id); fresh.push(u.id); }
    save();
    return fresh;
  }

  root.Kennel = {
    UNLOCKS,
    get data() { return data; },
    nameOf, rename, togglePack, record,
    dailyDone: (key) => data.daily && data.daily.date === key ? data.daily : null,
  };
})(window);

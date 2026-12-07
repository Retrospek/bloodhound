# 24×24 board, animal buffs, fading scent: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grow the hunt to 24×24, give each animal its own buff, and make scent fade with age.

**Architecture:** All rules live in `hunt.js` (pure, works in Node and the browser). `ui.js` draws, and `sprites.js` already takes the board size as a parameter. Balance is checked by an info-limited bot that moves from the scratchpad into `tools/bot.js`, so it survives.

**Tech stack:** Vanilla JS with no build step. Tests use `node:test` (`node --test tests/`). The game is served by `python -m http.server 5178`.

**Spec:** `docs/specs/2026-12-06-big-board-buffs-design.md`

## Global constraints
- `SIZE = 24`. Hounds: 2, with 2 steps each. Sight `dx²+dy² ≤ 5` unless tuning changes it.
- Same seed and same plans give an identical hunt for every animal. The only randomness is the seeded `state.rand`.
- Every open tile is reachable from camp.
- No text hints in the status line.
- The project is not in git, so there are no commit steps. Run the full test suite at the end of each task.
- Bump the `?v=` on script and CSS links in `index.html` (currently 6 → 7) when UI files change.

## Review focus
1. **A hound standing in a tree, next to the deer.** The deer must not see it (a tree under the hound blocks the view), but it can still hear it at range 2. Test this in Task 3.
2. **One hound runs over the elk while the other is far away.** That is not a catch, and the elk must step off the hound's tile without being caught. Test this in Task 3.
3. **A fox caught unseen.** Running over it while it is hidden still wins, and the catch is drawn. Test this in Task 4 (manual check).
4. **A boar that starts in the open.** It gets 1 step, and the step ends if it lands in the open. Test this in Task 3.
5. **Small screens on a 24×24 board.** Tiles must stay tappable (at least 14px) on a 375px-wide phone. Check this in Task 4.

---

### Task 1: 24×24 board and fading scent

**Files:** Modify `hunt.js` (constants, `scentAt`), `tests/hunt.test.js`.

**Interfaces.** Produces `SIZE = 24` and `DECAY` (exported). `scentAt(state, i, now)` now returns the level using `best = max(10 − fall·d − DECAY·age)`.

- [ ] **Step 1. Rewrite the test `scent falls off with straight-line distance, not with age` as `scent fades with distance and with age`.** On a `field('deer', 1)` board, trail `[{i: idx(5,5), t: 0}]`:
  - at `now = 1` (age 0): (5,5) → 4, (6,5) → 3, (7,5) → 2;
  - at `now = 3` (age 2): (5,5) → 3;
  - at `now = 9` (age 8): (5,5) → 1;
  - at `now = 11`: (5,5) → 0.
  Also add a test, `a fresher spot outscores an older one at equal distance`.
- [ ] **Step 2.** Run `node --test tests/`. The new scent tests fail. Note any other failures caused by size: `generation` uses `>= 9`, and `field()` may assume 12.
- [ ] **Step 3.** In `hunt.js`:
  - set `SIZE = 24`;
  - add `const DECAY = 1` and export it;
  - in `scentAt`, subtract `DECAY * age`;
  - set `MIN_START_DIST` to 18 and `MAX_TURNS` to 28 as starting values (Task 5 tunes both);
  - update the generation test to use `MIN_START_DIST`, which you should export.
- [ ] **Step 4.** Run `node --test tests/`. Everything passes.

### Task 2: The buff hooks: sight, sprint, thick hide

**Files:** Modify `hunt.js` (`ANIMALS`, `animalStep`, new `spotted`, `lineClear`), `tests/hunt.test.js`.

**Interfaces.**
- `ANIMALS[id].buff` is one of `'eyes' | 'sprint' | 'hide' | 'shadow' | 'antlers'`.
- Deer adds `see: 5`.
- `ANIMALS[id].rules` gains a third line stating the buff. The copy comes from the spec's Buff and Counter columns, written as one plain sentence.
- `lineClear(state, from, to) → boolean` is true when no tree tile lies strictly between the two tiles and `to` (the hound's tile) is not a tree.
- `spooked(state) → boolean` replaces the inline `minHoundDist(...) <= a.hear`. It also returns true if `buff === 'eyes'` and some hound is within Euclidean `see` with `lineClear(state, deer, hound)`.

Steps:

- [ ] **Step 1. Write the failing tests:**
  - `the deer spots a hound 5 tiles away across open ground`. Deer at (5,5), hound at (10,5), no trees. `H.spooked(g)` is true.
  - `trees block the deer's view`. Same as above, with a tree at (8,5). The result is false.
  - `a hound hiding in a tree next to the deer is heard, not seen`. Hound in a tree at (7,5): `spooked` is true, because hearing is 2. At (8,5), on a tree with nothing in between: false.
  - `a spooked rabbit hops 2 every turn`. On turns 1 and 2 its path length is 2 in the open.
  - `the boar moves 2 through trees and stops on reaching open ground`. A tree corridor along a row, with a hound 2 tiles away: its path length is 2 and all the tiles are trees. Starting in the open, the path has length ≤ 1.
- [ ] **Step 2.** Run the tests. They fail with `spooked is not a function` or with the wrong path lengths.
- [ ] **Step 3.** Implement the following:
  - `lineClear`: trace the integer tiles from the animal to the hound (Bresenham).
  - `spooked`.
  - In `animalStep`:
    - Rabbit: `spookEvery = 1` while spooked.
    - Boar: when spooked it uses `hop: 2`, and the tree rule is reversed (`isTree` and `!isTree` swap) for both the step budget and the stop condition.
  - Set deer `hear` to 2.
  - Export `spooked` and `lineClear`.
- [ ] **Step 4.** Run `node --test tests/`. Everything passes. Update the old tests where the spec deliberately changed behaviour, and say which ones:
  - "every animal … stops when it enters trees" now excludes the boar;
  - "never outpaces the hounds" still holds, because the rabbit's and boar's 2 equals the hounds' 2.

### Task 3: Antlers (elk catch) and shadow (fox visibility) in the rules

**Files:** Modify `hunt.js` (`loose`, new `animalVisible`), `tests/hunt.test.js`.

**Interfaces.**
- `animalVisible(state) → boolean` decides whether the animal is drawn. It is true when the animal's tile is in `state.sniffed`, with one exception: when `buff === 'shadow'` it is true only if some hound is at Chebyshev distance ≤ 1, or the hunt is over.
- `loose` is unchanged when called, but the catch is decided by `caughtBy(state, houndPaths) → number` (the catcher's index, or -1).

Steps:

- [ ] **Step 1. Write the failing tests:**
  - `one hound running over the elk does not catch it`. Status stays `play`, and the elk is no longer on a hound's tile after the turn.
  - `the elk is caught when both hounds reach it in the same turn`. One hound runs over it, and the other ends orthogonally next to it. The result is `won`.
  - `a hound already standing next to the elk counts toward the pincer`.
  - `the fox is hidden unless a hound is next to it`. With hound distance 2 it is in sight but `animalVisible` is false. At diagonal distance 1 it is true.
  - `running over a hidden fox still catches it`.
- [ ] **Step 2.** Run the tests and confirm they fail.
- [ ] **Step 3.** Implement `caughtBy`:
  - For the elk, a hound "reaches" it if its path includes the elk's tile, or its final tile is orthogonally adjacent to that tile.
  - It is caught only if every hound reaches it.
  - For the other animals, the rule is unchanged.
  - Export `caughtBy` and `animalVisible`.
- [ ] **Step 4.** Run `node --test tests/`. Everything passes.

### Task 4: UI for the bigger board, fox shadow and the buff card line

**Files:** Modify `index.html` (canvas `width/height="384"`, `?v=7`), `ui.js` (`fit()`, deer token visibility, catch draw), `sprites.js` (header comment only).

- [ ] **Step 1.** Update `fit()`:
  - use base 384 instead of 192;
  - integer scale 2 when `avail ≥ 768`, otherwise `avail / 384`, with a floor so each tile is at least 14px (about 336px);
  - keep the `--board` CSS variable.
- [ ] **Step 2.** In `draw()`, draw the animal only when `H.animalVisible(game)` is true. On a catch or a loss it is always shown.
- [ ] **Step 3.** The brief card already lists `rules`, so the third line shows up on its own. Check that it fits without scrolling at 440px card width.
- [ ] **Step 4.** Manual check in the Browser pane (`bloodhound` launch config, practice hunts only, never the daily, and don't finish hunts in the user's stored stats):
  - the board is 768px on desktop and crisp;
  - on the mobile preset the board fits and tiles are tappable;
  - the fox is hidden at distance 2 and shown when adjacent;
  - the arrow and fog are correct at the edges of the board.
  Restore the desktop preset afterwards.

### Task 5: Tune on the bot and record the results

**Files:** Create `tools/bot.js`, adapted from the scratchpad's `bot5.js`. It needs the 24×24 sizes and the buffs: the bot may only use `seen`, `sniffed` and `animalVisible`, and for the elk it must try to pincer. Modify `hunt.js` constants and the spec's "Tuning" section.

- [ ] **Step 1.** Running `node tools/bot.js 300` prints, for each animal: win %, median par, and the % of runs at or under par.
- [ ] **Step 2.** Tune these until every animal lands at 55–80%:
  - `MAX_TURNS`
  - `MIN_START_DIST`
  - `DECAY`
  - each animal's `hear`, `see` and `life`
  - `SIGHT`, only as a last resort

  If no setting gets there within MAX_TURNS ≤ 32, try `SIZE = 20` and report it to the user instead of forcing it.
- [ ] **Step 3.** Write the final values and bot numbers into the spec under `## Tuning`. Update the `rules` text for any changed ranges (for example "spots hounds 5 tiles away").
- [ ] **Step 4.** Run `node --test tests/`. Everything passes, including `par … within the turn limit`.

# Bloodhound: Flat Hunt (MVP) design

Approved 2026-12-06.

## Intent
A daily, shareable forest hunt: you are the hunter with 5 bloodhounds trying to catch a deer
in a fogged 12x12 forest, in as few turns as possible. One of two planned dailies; the 3D one comes later.
Calm, painterly nature aesthetic (muted greens, paper-white fog, drizzle). Clicks must feel instant.

## Goals
- Same hunt for everyone each day (date-seeded map, start positions and deer behaviour).
- Real hunt feel: moving prey, a scent trail to follow, limited sight.
- Single HTML file, no build step.

## Non-goals (for now)
- The 3D daily. Streaks, stats, sound, tutorial, mobile drag.
- "Cornered" win rule (parked in docs/ideas/cornered-win-rule.md).

## Rules
- 12x12 grid. Terrain: grass, or tree (impassable). Trees visible from the start; everything else fogged.
- Generation: scattered trees + a few clumps/rows; retry until all open tiles are connected
  and the deer start is at least 9 Manhattan from camp.
- Camp on one edge; 5 hounds start on/around camp.
- Turn: each hound may move up to 2 orthogonal steps through open tiles (not through trees or
  other hounds). Click hound -> reachable tiles glow -> click tile -> moves instantly. Then "Loose the hounds".
- Deer: if any hound within Manhattan 2 it bolts 2 steps maximizing distance to nearest hound;
  otherwise wanders 1 step (seeded RNG, slight bias away from hounds). Never onto hounds or trees.
- Sight: each hound reveals the 3x3 around it. Deer visible only inside revealed tiles this turn.
- Scent: every tile the deer occupies gets scent = turn number; freshness fades over 6 turns.
  Revealed tiles remember the scent reading taken when last seen.
- Win: a hound moves onto the deer (checked on hound move, and if the deer can't avoid it).
  Score = turns used. Lose after 20 turns (deer escapes).
- End screen: turns, share emoji grid, "random hunt" button.

## Approaches
- Single HTML + vanilla JS + DOM grid (chosen): instant, zero setup, easy to share.
- Vite + React: more structure, unnecessary at this size.
- Canvas engine (Phaser etc.): overkill for a turn-based grid.

# Flat hunt v3: live sight, a slow deer that hears you

Playtest feedback (2026-12-06): once you smelled anything, the trail pointed straight at a deer that stood still, so the hunt had no challenge after the first reading.

## Changes (agreed in chat)
- **Live sight.** Each hound senses tiles within a radius of 2 (dx² + dy² ≤ 5, 21 tiles). Only tiles inside a hound's sight right now show scent and the deer. Everything else is fog, including tiles visited before. Trees stay as hazy silhouettes in the fog, as before.
- **Slow deer.** The deer moves at most 1 tile a turn; hounds move 2. The 2-tile bolt is removed.
- **Hearing.** When any hound is within 3 tiles (Manhattan), the deer steps away every turn, picking the neighbour that is farthest from the hounds with the most open room. Otherwise it grazes as before (25% stay, else a random step that doesn't approach a hound).
- **No text hints.** The opening compass line and the per-dog "smells…" lines are removed. The status line only explains controls.
- **Par.** Each hunt has a par shown on the end screen and in the share text. My call: par = turns an all-seeing chaser bot needs on that seed, plus slack tuned by simulation.

## Not now
- The fox (dropped by the user).
- The cornered win rule (parked in docs/ideas).

## Tuning (bot simulation, 400 seeds)
The first pass (old scent, 20 turns) let a simple scent-following bot win 88% in a median of 9 turns. Hounds at twice the deer's speed make the catch automatic once found, so difficulty has to come from searching. Settled values:
- Scent: `10 - 2.5·d`, no age falloff (a trail no longer shows which way the deer went), lasts 10 turns.
- 16 turns, deer starts ≥10 tiles from camp, par slack 2.
- Result: bot wins 64%, at or under par 48%, par median 11.
- Next lever if it's still easy: a bigger board (14×14 or 16×16 dropped the bot's catch rate noticeably in testing).

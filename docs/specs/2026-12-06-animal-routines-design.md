# Animal routines and fixed escapes

## Why
The user felt the animals didn't act like animals. Their rule: an animal always moves in a fixed pattern **until it is seen**, then switches to its escape. The escape is also fixed: same map, same moves, no randomness. The research we looked at backs this up:
- In theHunter, animals keep a daily round between drinking, feeding and resting spots.
- Prey either run straight away or dodge sideways. Hares zigzag.
- Real escape paths are fairly fixed.
- A predator that learns the pattern can cut it off.

The user approved the landmark loop and the escapes below, and asked to "utilize those behaviors now".

## Landmarks
- Every map gets three landmarks, visible from turn 1 and never covered by fog:
  - **Pond:** 3–6 water tiles that nobody can enter. Its landmark tile is the open drinking spot beside the water.
  - **Meadow:** the most open spot.
  - **Thicket:** the open tile with the most trees around it.
- Each landmark is at least 9 tiles (Manhattan) from camp and at least 8 from the other landmarks. If that fails, generation retries.
- Every open tile is still reachable from camp.

## Routines (calm: not seen)
Each animal moves 1 tile **every** turn, by the shortest path, to the next landmark on its route. On arriving it heads straight for the one after, with no pauses.

| Animal | Route | Escape once seen |
|---|---|---|
| Deer | meadow → pond → thicket | Bounds straight away. Ties go to its current heading. |
| Rabbit | meadow → thicket (its burrow) | Zigzags: 2 tiles a turn, one away and one sideways, switching sides each turn. |
| Boar | thicket → pond (to wallow) | Charges back toward the thicket, 2 tiles a turn through trees. |
| Fox | thicket → meadow → pond | Doubles back along its own trail. |
| Elk | pond → meadow | Stands its ground for 1 turn, facing you, then trots away. If a hound is already next to it, it moves at once. |

- **Pathing.** It takes the shortest path around the pond and the deep woods. Trees are walkable. Ties break N, E, S, W. Hound tiles are avoided.
- **Start.** It starts on the landmark of its route that is farthest from camp and walks toward the next one.

## Seen, escape and back to the routine
- **Seen:** the animal's tile is inside a hound's sight circle (radius 3) after the hounds move. The buffs still apply:
  - The deer also reacts to a hound it can spot within 5 tiles with a clear line of sight.
  - The fox counts as seen only when a hound is right next to it.
- **While seen:** it escapes. Once it is out of sight, it keeps escaping for 2 more turns, then picks its route back up toward its next landmark.
- **No escape step brings it closer to the nearest hound.** If every step would, it uses the general away step: the neighbour farthest from the nearest hound, ties broken forward, right, left, back. If even that is closer, it stays put.
- **Unchanged:**
  - The trees rule: entering a tree ends the move. For the boar it's reversed.
  - The sprint, thick hide, antlers and shadow buffs.
  - Fading scent.
  - Catching.

The `hear` ranges, every-other-turn movement and the seeded random darting are all removed.

## Look
The pond is drawn as pixel water. The meadow gets a flower patch and the thicket a mushroom ring, always visible. The animal card names the route and the escape in plain words.

## Plan (done in this session)
1. **Generation.** Add the pond, the landmarks and the start on the route. Tests: landmarks spread apart, every tile reachable, nobody enters water.
2. **Rules.** Add route walking, the seen/escape/resume states and the five escapes. Tests:
   - it walks its route in order, 1 tile a turn;
   - the escape starts when seen and stops 2 turns after it is lost;
   - the rabbit zigzag switches sides;
   - the fox's first escape step is the tile it came from;
   - the elk stands for 1 turn;
   - the boar heads for the thicket;
   - no escape step is ever closer.
3. **Drawing.** Draw the water, flowers and mushrooms, and write the card text.
4. **Tuning.** Re-run `tools/bot.js`, aiming for 55–80%, and record the results here.

## Built and tuned (tools/bot.js, 300 seeds per animal)
- **Easier by default.** Routines made most animals easier: deer 87%, boar 84%, fox 80%. Landmarks are now at least **12** tiles from camp, and MAX_TURNS is **20**.
- **The rabbit was too hard (34%).** Even an all-seeing chaser caught it only half the time. Two changes:
  - It now bursts 2 tiles every **other** escape turn and moves 1 in between.
  - It zigzags *toward its burrow* in the thicket, which a player can cut off.
- **The zigzag.** The second hop of each burst goes sideways, switching sides from burst to burst.

| Animal | Bot wins | Median catch turn | Par median | Bot at or under par |
|---|---|---|---|---|
| Deer | 78% | 15 | 17 | 54% |
| Fox | 72% | 13 | 14 | 48% |
| Rabbit | 60% | 15 | 18 | 45% |
| Elk | 56% | 15 | 16 | 31% |
| Boar | 76% | 14 | 16 | 63% |

The bot doesn't use landmarks or the routes. A player who reads the card and heads for the right landmark should beat these numbers. If real playtests feel too easy, the next lever is fewer turns or more distance from camp.

## Update: 18×18 board (user request)
The 24×24 board felt too big, so SIZE is now 18. Landmarks sit at least 9 from camp and 6 from each other (`LANDMARK_GAP`). The pond is at least `0.45·SIZE` from camp. The canvas is 288 logical, shown at a whole-number 2× or 3× scale when there's room.

MAX_TURNS is now **14**. Bot results (300 seeds): deer 73%, fox 75%, rabbit 54%, elk 64%, boar 73%. Par median is 11–14. At 15 turns, deer and fox reached 81%.

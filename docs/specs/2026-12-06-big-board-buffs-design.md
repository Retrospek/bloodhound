# 24×24 board, animal buffs, fading scent

## Why
The user wants a bigger hunt, and wants each daily animal to feel different, not just to have different numbers. Each animal gets one buff with a clear way to beat it. Scent should fade over time, so you don't get a trail that is very old but reads as if it still matters.

## Decided by the user
- The board is 24×24.
- Each animal gets a buff. The user picked the deer's: it spots hounds 5 tiles away and runs.
- Scent loses strength turn by turn. The tile the animal just left is strongest, and older parts of the trail fade faster.
- The buff table I proposed went unchallenged and the user added the scent request on top, so I take the table as approved.

## The buffs
| Animal | Buff | Rule | Counter |
|---|---|---|---|
| Deer | Keen eyes | It is spooked if a hound is within 5 tiles (Euclidean) and the straight line between them crosses no tree tile. A tree under the hound or anywhere in between blocks the view. It still hears hounds within 2 (Manhattan). | Approach through trees, which are slow. |
| Rabbit | Sprint | When spooked it hops 2 tiles **every** turn. Calm, it still hops 2 every other turn. Entering a tree still ends its hop. | Push it into cover. |
| Boar | Thick hide | The tree rule is reversed for the boar. When spooked it moves up to 2 tiles a turn. Trees don't slow it, but entering an open tile ends its move, and if it starts the turn in the open it gets 1 step. Calm, it holds still in cover as now. | Drive it into open ground. |
| Fox | Shadow | The fox is only drawn when a hound is on a tile next to it (including diagonals). Its scent shows as normal. Running over it still catches it. | Hunt by scent. |
| Elk | Antlers | It is caught only when, after the hounds move, **both** hounds have reached it that turn. A hound reaches it if its run passed over the elk's tile, or it ends on that tile or right next to it (orthogonally). A hound that didn't move but stands next to it also counts. | Pincer it. |

Each animal's card gets a third line that states the buff in plain words.

## Fading scent
- Scent at a tile is `10 − fall·distance − DECAY·age`, using the best spot on the trail. `age` is the number of turns since the animal stood there.
- DECAY starts at 1 per turn. A trail goes from overpowering when fresh to nothing after about 8 turns. Each animal's `life` stays as a hard cutoff.
- Trade-off, which I'll mention to the user and don't need them to decide: a fading trail now shows which way the animal went. That is the hint removed in v3. The bigger board and the buffs should make up for it, and the bot simulation will tell us.

## 24×24 board
- `SIZE` becomes 24. Generation, the connectivity guarantee and the tree density stay as they are.
- MAX_TURNS, MIN_START_DIST, the animals' hearing and sight radius, and DECAY are tuned with the bot simulation. The target is a bot catch rate of about 55–80% per animal, close to what we have now. My call: hounds keep 2 steps and a sight radius of 2, unless the bot can't find anything.
- The canvas is 384×384 logical at 16px tiles. It shows at 768px (2×) when there is room, and scales down on smaller screens. If hunts drag, the fallback is 20×20.

## Left to the builder
- How line of sight is traced (Bresenham or sampling) is up to the builder, as long as a tree tile strictly between the two tiles, or under the hound, blocks it.
- Spook ranges and turn counts are set by tuning, and the results get recorded here.

## Not now
Hosting the game for other people, which was offered for afterwards. The 3D daily. The cornered rule, which is still parked.

## Tuning (tools/bot.js, 300 seeds per animal)
Settled values: SIZE 24, MAX_TURNS 28, MIN_START_DIST 18, DECAY 1, sight radius 2, hounds 2 steps. Map generation scales its tree lines and thickets with the area.
- Rabbit hearing 2 → 1, because with sprint at hearing 2 it won only 49%.
- Elk hearing 2 → 1. The bot tops out around 50% on the elk whatever its settings are, because it never plans a pincer. It just sends both hounds straight in, and that alone took it from 25% to 50%. A player who reads the card should do better, so this is the hardest day of the week on purpose.

| Animal | Bot wins | Median catch turn | Par median | Bot at or under par |
|---|---|---|---|---|
| Deer | 69% | 19 | 21 | 48% |
| Fox | 64% | 21 | 20 | 33% |
| Rabbit | 65% | 19 | 21 | 45% |
| Elk | 50% | 22 | 20 | 17% |
| Boar | 66% | 20 | 21 | 38% |

The share grid is the board at half size (12×12), where each square stands for a 2×2 block.

## Update: wonky forest shape (approved by the user, same day)
- Each map's forest is a blob inside the 24×24 box. Its outline is a wobbly circle: radius `R0·(1 + Σ aₖ·sin(nₖθ + φₖ))` with three seeded waves, around a centre nudged off the middle. It covers 60–85% of the box, and generation retries otherwise.
- Everything outside the outline is **deep woods** (`map.wild`). Nobody can enter it, and it's drawn as dark, packed pines that are always visible (no mist). Animals treat it like the edge of the map.
- Trees, camp, hounds and the animal are all inside the blob. Every open tile inside can be reached from camp. Camp sits on the rim.
- "Side by side" for the hound start now means the same depth along the direction from camp toward the forest's centre.
- Share grid: a 2×2 block that is mostly deep woods shows as ⬛.
- Plan (small, done here): (1) rules: generate the blob and keep `wild` out of hound runs, animal steps, the par chaser and cover counting, with tests that nothing ever enters `wild`, every open tile is reachable, and coverage is 60–85%; (2) draw the deep woods layer in `sprites.js`/`ui.js` and skip mist there; (3) re-run `tools/bot.js` and record the numbers.

### Tuning after the wonky forest (300 seeds per animal)
The smaller playable area made hunts easier: at 28 turns the deer won 83% and the boar 81%. MAX_TURNS is now **24**.

| Animal | Bot wins | Median catch turn | Par median | Bot at or under par |
|---|---|---|---|---|
| Deer | 74% | 16 | 17 | 50% |
| Fox | 59% | 17 | 17 | 34% |
| Rabbit | 68% | 15 | 17 | 46% |
| Elk | 51% | 19 | 17 | 12% |
| Boar | 69% | 18 | 18 | 42% |

## Update: hounds sense 1 tile further (user request)
Sight radius goes from 2 to 3 (dx² + dy² ≤ 10). Movement stays at 2 steps. Finding the animal got easier, so MAX_TURNS goes from 24 to **22**. Bot wins: deer 82%, fox 62%, rabbit 78%, elk 51%, boar 69%. Deer and rabbit sit slightly high. That's acceptable for now, because the animal behaviour rework is next and will be retuned anyway.

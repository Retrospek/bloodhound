# Daily animals

The user asked for a different animal each day, each with its own behaviour, on a new map. Movement follows fixed rules, with no randomness after the map is made, so players can reason from the scent. A card at the start shows today's animal and its rules (the user chose this). Every animal is slower than the hounds on average.

## Shared rules
- Each animal has a heading (N, E, S, W), set from the seed.
- Grazing step: go forward if open; else turn right, else left, else back. (The fox prefers left.) Trees, hounds and the edge block it.
- Spooked step (a hound within its hearing range, Manhattan): pick the neighbour (or staying put) that is farthest from the nearest hound, then the one with the most open neighbours. Ties break forward, right, left, back, stay.
- Catch: any hound's run passes over or ends on the animal.

## Roster
| Animal | Calm | Spooked | Hears | Scent (falloff per tile, lasts) |
|---|---|---|---|---|
| Deer | 1 step every turn | 1 step away | 3 | 2.5, 10 turns |
| Rabbit | 2-tile hop on even turns only | hops away on even turns, freezes on odd turns | 2 | 3.2, 6 turns (faint) |
| Boar | holds still in the thickest cover | 1 step away | 1 (adjacent) | 1.8, 10 turns (strong) |
| Fox | walks a small loop: 2 steps, then turns left | 1 step away, then resumes its loop | 3 | 2.5, 10 turns |
| Elk | 1 step on even turns only | 1 step away every turn | 3 | 1.8, 12 turns (wide) |

- The boar starts on the open tile with the most tree neighbours, at least 10 tiles from camp.
- Daily animal: the five rotate by calendar day, so the same animal never comes up two days running. Practice hunts pick at random.
- Par is computed per seed and animal with the same all-seeing chaser bot.
- Share text uses 🦌 🐇 🐗 🦊 🫎.

## Card
Shown at the start of each hunt: the animal's sprite, its name, and its rules in one or two plain lines. Dismissed with a "Start the hunt" button.

## Not now
- The fox as a decoy (dropped earlier).
- The 3D daily.

## Tuning (bot, 300 seeds each)
Deer 71% wins, fox 75%, rabbit 81%, elk 66% (hearing cut from 4 to 3; at 4 it was 49%), boar 69%. Par median is 10 for every animal, and the bot is at or under par 46–65% of the time. The rabbit stays the easiest day; variety across the week is fine, and par is per animal.

## Update: trees slow, escapes are erratic (user request, same day)
- Trees no longer block anyone. Hounds and animals can enter a tree tile, but entering one ends that move, and starting a turn in one allows a single step. The rabbit keeps its 2-tile hop in the open.
- Calm movement stays rule-based. Turning only happens at the edge of the forest (or at a hound).
- Spooked movement is erratic: a seeded random pick among neighbours that don't bring it closer to the nearest hound. Same seed, same hunt for everyone. Cornered, it takes the least bad step or stays.
- Retuned hearing: boar 1 → 3 (it now bursts out of cover), elk 3 → 2.
- Bot results (300 seeds): deer 55%, fox 81%, rabbit 77%, elk 70%, boar 69%.

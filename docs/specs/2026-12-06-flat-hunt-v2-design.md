# Bloodhound: Flat Hunt v2 design

Approved 2026-12-06. Supersedes the hound count, reveal timing, scent model and look of
2026-12-06-flat-hunt-design.md; everything not mentioned there still holds.

## Why
5 hounds let one basic strategy win. The hunt should be harder, more uncertain, and have a
reason to come back (a kennel of collectible dogs) without favouring long-time players.

## Rules changes
- **2 hounds**: Shaka (white with grey patches) and Frank (grey) by default. 2 steps each.
  Sim: naive bot wins ~41% with 2 hounds vs 75% with 5.
- **Plan, then loose.** During a turn you only set each hound's destination (ghost path).
  Nothing is revealed until Loose. Then: hounds run (catch if a run passes the deer),
  deer reacts, then readings appear for every tile a hound ran over plus the 3x3 around each hound.
- **Scent by Euclidean distance.** Every tile the deer has stood on in the last 8 turns gives off
  scent: score = 10 - 1.6 * distance - 1.0 * age; bands Faint (>=2), Noticeable (>=4),
  Strong (>=6), Overpowering (>=8). Old spots still haze the map: a guide and a nuisance.
- Deer bolts only when a hound is adjacent (ALARM = 1): rewards stalking. Naive bot wins ~28%.
- Opening hint (compass direction) stays.

## Kennel (cosmetic only)
- Dogs differ only in looks, so daily scores stay fair. Rename any unlocked dog; pick 2 per hunt.
- Unlocks: Rusty (first catch), Moss (10 hunts), Bramble (catch in <=10), Pepper (5 catches),
  Juniper (3 daily wins in a row), Clover (catch in <=7). Practice hunts count, except the streak.
- Saved in localStorage, along with today's daily result (daily is one attempt; practice is unlimited).

## Look
Pixel art on a canvas (192x192 logical, integer-scaled). Bright spring-green banded grass with
tufts, varied pixel trees (oak, pine, shrub, dead), pale pixel mist for fog, dithered warm scent
overlay (yellow to red), full-body pixel dogs that run along their paths. Pixelify Sans for type.
Sprites are original, drawn in the spirit of the user's references.

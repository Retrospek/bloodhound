# Idea: "Cornered" win rule (parked)

Status: parked. The MVP uses the **Caught** rule (a hound steps onto the deer's tile).

## The rule
The deer is trapped when it has **no legal move**: every orthogonal neighbour of its tile
is a tree, a hound, or the map edge. You win at the end of the turn in which that becomes true.

## Why it's interesting
- Feels like closing a snare rather than playing tag.
- Trees become walls you use, not just obstacles. Map reading matters more.
- Rewards positioning several hounds together over sprinting one hound at the deer.

## Things to settle before building it
- Does the check happen after the hounds move, after the deer moves, or both?
- Does a hound standing *on* the deer still count as caught, or is only cornering a win?
- Must the cornering hounds be able to *see* the deer (radius 1), or does it count blind?
- Deer AI must look ahead at least one step, or it walks into dead ends and the rule is trivial.
- Generation should check that the deer can't be cornered at its start position.
- Par score probably needs recomputing, since cornering takes more turns than catching.

# 035. Keep one recoverable landmark per map seed

[Frontier](../../src/frontier.rs) picks the type independently of the
placement search. Keeping a single contested site preserves the existing
opening routes and avoids stacking bonuses on larger maps. The same seed
always gives the same reward. Saves without a type keep their original
treasury and checkpoint shape.

Library and sanctuary effects follow the saved claimant. Citizens and the
Tower enter the usual worker and building systems once on arrival. A Tower
can be repaired or destroyed. The save loader accepts a pre-Copper Tower
only at its claimed fortress, for its owner and at the base tier. Stone reinforcement is allowed. Retaining
the claim after destruction prevents another scout from replacing it.

Run `mise run art:events` to compare silhouettes in both renderers and
exercise claims through the offline game. The frontier tests cover both
sides and legacy saves. To retire the variant rules, assign the treasury
to new maps and retain the saved types for games already underway.

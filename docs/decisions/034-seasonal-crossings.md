# 034. Keep seasonal crossings and ruin claims in the simulation

The simulation decides which crossings can be used. [Weather](../../src/outlook.rs)
derives the closure from the saved clock and event deck. At onset the game
replans only routes still approaching the north ford. Replanning every route
redirected workers who had already been ordered to cross south when a
pontoon was available. [Navigation](../../src/navigation.rs) excludes the
north ford for both sides until recovery. A unit already on the deck can
finish crossing. Planks protect travelling speed on the banks.

[Frontier](../../src/frontier.rs) picks one ruin with a separate seeded
draw. A claim records the side and game second. The first Canine Scout
within 56 units wins 24 coins. The lower unit ID breaks a same-tick tie.
This reward leaves the early ore requirements for research intact.
The same placement check protects the stone pillars from buildings and
walls. In practice, the vacant camp on the opposite bank stays passable.
The [exploration grid](../../ui/visibility.js) records a last sighting so
the player can find the ruin again without seeing a rival claim it in fog.
Save format 35 includes these rules for new matches. Earlier matches keep
their existing weather and have no ruin. Herd positions still use the
[seasonal food rules](027-seasonal-food.md).

## Verification

Run `mise run play` offline. Choose Twin Fords, Dynamic fronts, seed 3,
one rival and full visibility. The north ford changes from open to warning
at 90 seconds, closes at 130 and reopens at 160. Try a direct order on
the closed ford, then order a crossing by clicking the opposite bank.

The frontier tests in `mise run test` compare workers from the same save
at 89 seconds. Evacuating a worker from (500, 140) to (360, 140) preserves
normal speed. Leaving the worker in the zone reduces speed to 65%.
They also cover a dry map, both sides' detours, the position of a migrating
herd and the one-time reward after reloading.

For the practice regression, choose Twin Fords, seed 320, zero rivals and
an unexplored map. The ruin is at (1211, 340). The previous route stopped
at (1135, 330), outside the reward radius, because the game treated an
empty camp as a siege target. The browser test `auditRuin` in
`mise run check:browser` sends a scout past the ruin, reloads the scouting
report and directs the scout back to collect the reward.

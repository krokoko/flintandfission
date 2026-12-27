# M4 trials · Irrigation, Modular Spans and delivery routes

Run `mise run balance` from the repository root. The [runner](../src/balance.rs)
plays seeds 1 through 48 twice per profile, swapping the findings between
the two starting positions. A 180-second truce lets both economies fund a
study. Matches end at elimination or 20 game minutes. Both controllers
pay normal costs and choose their assigned finding when revealed. Sparse
maps have fewer trees and half the timber per deposit.

## Prehistoric route review

After mirroring the opening crews’ work positions, one fogged match ended
before a rival completed its study. A camp with enough food and timber
for Copper, a Workshop and a study can now build the Toolmakers’ Camp
before the usual time threshold. The truce, study costs and match limit
stay the same. Both sides adopted their findings in all 576 rerun matches.

| Visibility | Profile | Irrigation wins | Spans wins | Draws | Timeouts |
| --- | --- | ---: | ---: | ---: | ---: |
| Fully revealed | Small | 51 | 36 | 1 | 8 |
| Fully revealed | Sparse | 47 | 45 | 0 | 4 |
| Fully revealed | Twin Fords | 72 | 20 | 0 | 4 |
| Unexplored | Small | 43 | 51 | 2 | 0 |
| Unexplored | Sparse | 50 | 44 | 1 | 1 |
| Unexplored | Twin Fords | 81 | 15 | 0 | 0 |

The [opening comparisons](epoch-history.md#mirrored-opening-review) check
travel and food timing. They cannot establish strategic parity. In
particular, Irrigation still wins decisively on Twin Fords. Keep this
question separate from opening food yields. The tables below preserve
the earlier M4 baseline.

## Paired economies

| Visibility | Profile | Irrigation wins | Spans wins | Draws | Timeouts |
| --- | --- | ---: | ---: | ---: | ---: |
| Fully revealed | Small | 75 | 21 | 0 | 0 |
| Fully revealed | Sparse | 64 | 31 | 1 | 0 |
| Fully revealed | Twin Fords | 52 | 44 | 0 | 0 |
| **Fully revealed** | **Total** | **191** | **96** | **1** | **0** |
| Unexplored | Small | 65 | 29 | 2 | 0 |
| Unexplored | Sparse | 51 | 42 | 2 | 1 |
| Unexplored | Twin Fords | 51 | 41 | 0 | 4 |
| **Unexplored** | **Total** | **167** | **112** | **4** | **5** |

Both sides adopted the assigned finding in all 576 matches. Irrigation
completed its field test every time. Spans completed it 75, 56 and 74 times
with full visibility and 69, 79 and 65 times under fog, in table order.
Spans troops used temporary decks in 85 and 76 river matches respectively.
Irrigation led across all profiles. The truce and assigned findings limit
what these results can predict about human play.

## Where the four Twin Fords timeouts stalled

Each row sums both armies after the truce. One troop observed for one
second counts once. Near camp means within 155 units of the enemy settlement
on the far bank. Damage time counts seconds when either settlement was below
full health, including periods when it was being repaired.

| Seed | Irrigation side | On bridge | Across river | Near camp | Damage time |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 5 | 0 | 2,411 | 342 | 0 | 0 |
| 23 | 1 | 941 | 605 | 3 | 0 |
| 28 | 1 | 1,774 | 634 | 5 | 88 |
| 37 | 1 | 2,433 | 464 | 8 | 22 |

Every timed-out controller retained a raid target. Across the four matches,
attackers spent 2,045 troop-seconds on hostile ground and only 16 close to
the objective. Seed 5 never reached the perimeter. On seeds 28 and 37,
settlement damage occurred despite very brief contact. Three matches ended
with both settlements at full health. One ended with no fighters left.
Compare regrouping after crossing with sending isolated replacements in M5.

## Delivery-route experiments

The runner starts each Small seed three times per visibility setting, with
no truce or assigned findings. Only side 0 receives the intervention.
For the first 180 seconds it samples each loaded worker once per second.
Exposure means an enemy fighter capable of engaging workers is within 155.
Coverage counts exposed samples within an operating friendly Tower’s range.

- **Baseline** uses the regular controller.
- **Escort** assigns the first Clubman or Rock Thrower to the first loaded
  worker whenever the selected carrier changes.
- **Tower** reserves a legal site 90 units from a loaded worker and sends a
  worker without cargo to build there at normal cost. All 48 starts per
  visibility setting placed the foundation.

| Visibility | Policy | Matches exposed / 48 | Loaded seconds | Exposed | Covered | Workers at end |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Fully revealed | Baseline | 25 | 14,128 | 275 | 8 | 227 |
| Fully revealed | Escort | 32 | 13,801 | 448 | 6 | 206 |
| Fully revealed | Tower | 14 | 14,239 | 156 | 51 | 246 |
| Unexplored | Baseline | 32 | 13,877 | 495 | 0 | 220 |
| Unexplored | Escort | 34 | 13,828 | 488 | 0 | 214 |
| Unexplored | Tower | 21 | 14,231 | 281 | 70 | 236 |

Early Towers cut exposed seconds by about 43% in both modes. Escort duty
increased exposure on revealed maps and changed little under fog. The escort
switched assignments more than 1,400 times across 48 games in each mode.
Try a persistent route guard before generalizing to all escort tactics.
Worker totals include recruitment and losses.

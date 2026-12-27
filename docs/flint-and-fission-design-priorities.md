# What should a Flint & Fission match let you do?

[Roadmap](roadmap.md) · [Skirmish design](rts-research.md) · [Trial history](experiments.md) · [Player handbook](flint-and-fission.html)

**Decision for revision 116.** Keep the fourteen epochs. Give players a way to choose how much history to play. First prove that one settlement can survive long enough for an early decision about land, labor or research to change a later war. Keep fast conquest available to players who want to win before that happens.

Imagine finding metal across the river. A short game might turn on whether you escort the miners or raid the opposing depot. In a long game, the same crossing might supply an industrial town. If the bridge falls, can you switch to a costly inland route, counterattack, or move production? That is the test for a new system. It should change a decision players can see and reverse at a price.

## Match goals

Allow short campaigns and long skirmishes. Preserve free settlement placement and let the player automate repetitive work while retaining direct control of every group.

## How much history is actually played?

These are **computer versus computer** runs of the current simulation. Each row starts in Prehistoric. Take the highest final epoch across all sides per match, including defeated sides. Times are simulation time. A time limit in the test harness stops observation.

| Setup | Matches | Median duration | Furthest epoch per match |
| --- | ---: | ---: | --- |
| Small, Hard and Relaxed swap seats, 20 minute limit | 500 | 5m 08s | 99 Prehistoric, 375 Copper, 26 Bronze |
| Medium, Hard and Relaxed swap seats, 60 minute limit | 24 | 6m 46.5s | 2 Prehistoric, 11 Copper, 5 Bronze, 3 Iron, 2 Classical, 1 Renaissance |
| Medium, Normal against Normal, 60 minute limit | 25 | 16m 24s | 4 Prehistoric, 8 Copper, 4 Iron, 1 Classical, 1 Feudal, 6 Renaissance, 1 Age of Sail |

498 small duels and all 49 medium duels ended by conquest. Even the longest equal-difficulty duel (45m 08s) ended before Steam was reached. Map size, difficulty, seeds and cutoff vary across rows. The rows describe exposure to content, not the cause of an early defeat. Seat rotations share a map. None of these estimates how long a human will play.

A useful counterexample comes from four players on medium seed 402. Across four rotations each at Prehistoric, Feudal, Motor and Orbital starts, **2 of 16** finished by ten minutes and **11 of 16** by thirty. Three of four Orbital starts were still unresolved at thirty minutes. Inspect their final attacks before calling them stuck. One map cannot justify slowing every match.

Reproduce from the root with the [trial runner](../src/trials.rs). Compare JSON fields `seconds`, `outcome` and the maximum of `sides[].age`. The first command is the simulation portion of the soak check.

```sh
mise run simulate 1 250 1200
mise run simulate conquest 1 12 3600 2 2 0
mise run simulate mirror 1 25 3600 2 2 0
for limit in 600 1800; do
  for age in 0 5 10 13; do
    mise run simulate conquest 402 1 "$limit" 4 2 "$age"
  done
done
```

There is also a hard constraint. [Advancement](../src/payments.rs) takes 45 and 75 seconds, then 90 through 140 seconds in five-second increments. At [ten ticks per second](../src/lib.rs), thirteen sequential timers total **23m 05s** before any delays for prerequisites, savings or attacks. A Prehistoric start in the 20-minute challenge cannot reach Orbital. This is fine for a score challenge. A later start can showcase advanced units but skips the experience of building up to them.

## Playable experiment

**Revision 118 update.** [Empire Building trials](experiments.md#empire-building) met the two proposed deployment thresholds on both sets of maps. Standard retains the original rules. Historical windows and match style are independent choices. Human testing and the unresolved two-hour game on seed 42 remain open.

1. **Measure where the journey ends.** Run the same 25 Normal seeds with identical opponents and rules for each variant. Record first attack, first irreversible loss of production, research started and interrupted, first use of each new capability and the last meaningful fight. Inspect replays for the earliest defeats and longest stalemates. Separate an undefended settlement, a resource shortage, a blocked route and an opponent saving too long. Check whether a defeated economy ever recovers. Keep timeouts in the denominator.
2. **Offer two ways to play.** Keep current conquest as the control. In [skirmish setup](../ui/index.html) retain seed, teams, weather, starting epoch and objectives. Add an optional final epoch where progression stops and play continues. Disable incompatible race settings. Explain the difference between rival raid frequency, simulation speed and advancement time. Show the chosen rules on retry, resume and the results screen.
3. **Change one lever per trial.** For the long game, first try more distance between starting settlements with comparable nearby supplies. Then separately test earlier investment in local defense by rivals. Keep costs, timers and legal attacks fixed. Measure travel downtime and whether a rush can still punish an exposed investment. Only revisit prices if solvent, defended towns consistently fail a specific payment. Keep [previous economy findings](experiments.md#economy-across-fourteen-epochs) as the baseline.
4. **Proposed decision thresholds.** For a 60-minute long-game trial, aim for at least 13 of 25 matches to deploy a Steam-era capability and at least five to deploy an Atomic-era one. Review every timeout for productive play. Require a separate uninterrupted Prehistoric-to-Orbital playthrough with a live rival, a save and resume, and a response to an Orbital threat. Preserve the original quick preset on the same seeds. These are initial design targets, not measured preferences.
5. **Watch people play.** Pair six players across both presets, alternating order. Include builders, raiders and research-focused players. Ask each to predict the next unlock, explain what changed their plan and point to a moment they could have recovered. Record abandoned matches and waiting as well as wins. If late ages appear only after long idle stretches, reject the variant. If people prefer a selected historical window, improve that first.

## What earns development time alongside progression?

| Order | Investment | Evidence required before expanding it |
| --- | --- | --- |
| Now | Direct control and fair rivals | Replay a retreat under fire, retarget a moving enemy, divert a mixed army around a blocked ford and recover after depot loss. A manual move must interrupt pursuit. Show blocked orders and charge only accepted abilities. Compare paired positions differing only behind fog. Rival orders must respect scouting, memory, costs and cooldowns. |
| Now | Scale and readability | At the current supported limit, send four armies through two crossings while workers deliver and defenses fire. Count stranded units, time to first movement, arrivals, simulation time and frame times separately. Compare against an open field on the same machine. Fix failures before raising caps. Verify silhouettes, sound, weather warnings and selection at normal zoom without leaking hidden threats. |
| Next | Distinct paths through history | Audit all 13 transitions with one economic or combat decision, a visible tell and an available response each. Start with a river depot network versus dispersed upland stores. The former saves travel but risks a single raid, the latter ties up builders. Test both on wet and dry seeds. Give each a viable recovery path. Keep required studies legible and specialization optional. |
| Next | Delegation players can revoke | First let players assign idle citizens to a named depot with a worker limit and a food reserve. Preview assignments, explain shortages, exclude manually assigned workers and allow immediate cancellation. Compare clicks, lost deliveries and unwanted reassignments with manual play. Then try defending a marked crossing with a named group, a pursuit boundary and a recall order. Replay deterministically offline. |
| Later | Diplomacy and sharing | Try one visible, expiring safe-passage agreement with clear breach consequences. Share a versioned seed, rules, objectives and starting forces between two offline installs. Verify identical starts and reject unsupported versions clearly before funding an editor or campaign tools. |

Keep the approved grounded artwork. Prioritize changes that help players recognize an age, a threat or a job. Keep optional weather readable and give players time to respond. Defer additional epochs, mandatory borders, a global campaign, broad naval expansion and autonomous strategic agents until the core match passes these tests. A model may suggest a plan. Rust remains responsible for legal orders and deterministic outcomes.

# Flint & Fission experiments

Start with `mise run setup`. The normal check includes generated Rust tests,
ten headless matches, and the existing Playwright scenarios. The Quality workflow
runs Bombadil separately as an advisory pilot and retains failed traces for seven days.

## Compare openings

`mise run simulate` emits a JSON object per match on stdout. Progress and the
parameters of the current trial go to stderr. The optional arguments in order
are initial seed, number of consecutive maps, simulation seconds per match,
players including seat zero, map size and starting epoch index. Defaults are
42, 1, 300, 2, 1, 0. Size zero is the classic duel. Sizes 1 through 3 are
small through large. Epochs run from 0 through 13. Fog and weather are on.

- `mise run simulate 42 1 300` repeats both starts for seed 42.
- `mise run simulate 3 2 320 4 2 13` plays eight four-way Orbital Age matches.
- `mise run simulate mirror 1 250 1200` plays 250 Normal duels to measure seat effects.
- `mise run simulate:balance` runs the ten-match CI sample.
- `mise run test:soak` runs 10,000 cases per generated property and 500 rotated duels.

The runner rotates the first N entries of Hard, Relaxed, Normal, Normal across
the same map. Mirror uses Normal in every seat and runs each map once. Seat
zero follows the human victory rules even though AI issues its orders. A defeat
ends observation, so several other factions can still be standing. A timeout
means the observation window ended. Avoid assigning a winner in either ambiguous case.

Each side's `opening_progress` records the first whole second with a completed
required hall, a teaching site, all required studies, both resource balances
at the epoch price, and an advancement order. The keys are `hall`, `center`,
`study`, `funds` and `order`. A null means the condition was never observed.
The `completed` field gives the recorded second of the first transition.
`remaining_ticks` gives the live opening countdown at match end (10 ticks
per second). It is null after completion, cancellation or elimination.
An active order also establishes that the price was paid. The timestamps
need not describe simultaneous conditions. The outcome describes the
opening transition at the end of observation. It does not infer why an
opponent chose to spend resources. Orbital starts report `final`.

Read the seat records for resource flows, population, epoch times, first discovery,
school and elimination. A 120-second gap without resource credits or debits is a
possible stall worth reviewing. Mean step time includes AI orders and excludes
checkpoint validation. It varies by machine. Compare everything else on identical
builds. Every minute, including time zero, the trial loads a checkpoint and compares
one more simulated second against uninterrupted play. Resumable final states must
also round-trip. Finished games only produce scores.

## Reproduce a failure

Run `mise run test:properties` for generated command histories. Proptest shrinks
a failure and records its regression seed under `proptest-regressions/`. Keep
the failing seed with a fix. A separate bounded check compares every building
and construction percentage with a wider integer refund calculation.

Run `mise run test:bombadil 60s` on Apple Silicon macOS or Linux x64/arm64 with
Chrome installed. The npm package supplies the runner. The test uses a separate
browser profile and a copy of the offline build with seed 42. It explores buttons,
the world and the minimap. It checks stock, population, construction, clock and
population display agreement, stranded result overlays and default browser errors.
The observer checks sampled frames. Playwright remains responsible for exact journeys
and geometry. The pilot cannot establish that every visible pixel is correct.

Inspect the printed trace with `mise run inspect:bombadil target/battle-EXAMPLE.bin`.
Replay on the same revision with `mise run test:bombadil -- --reproduce target/battle-EXAMPLE.bin`.
Keep the browser variant the same. Trace replay can diverge with frame timing.
Promote reproducible failures to deterministic Rust or Playwright regressions.

## Verification layers

Following [Deterministic Harness](https://github.com/spugachev/deterministic-harness),
choose the smallest check capable of disproving a proposed change. Escalate
to broader checks before release. Keep a minimal regression for every failure.

| Task | Evidence |
|---|---|
| `mise run test:kani` | Four [payment proofs](decisions/024-bounded-payments.md) using the production module |
| `mise run verify:quick` | Native lint and unit tests, generated cases, catalog and command models, Kani, ten rotated matches |
| `mise run check` | Required CI gates including proofs, coverage, architecture, dependencies, MutationHQ and Playwright |
| `mise run verify:deep` | Required gates, 10,000 cases per generated property, 750 balance trials and exploratory browser checks |

The finite command model executes all 625 length-four sequences of starting
an epoch, canceling, reloading, an unauthorized cancellation and waiting half
an epoch. An independent state machine predicts stock, remaining time and age
after each command. Its fixture has one payment and no external income. The
browser pilot is advisory in the Quality workflow and required in the deep run.
These checks cover a single-threaded engine. Revisit protocol model checking
and scheduler exploration when multiplayer introduces concurrent order delivery.

## Compare balance between builds

Run `mise run balance:report` to compare with the [Build 70 reference](balance-70.json).
The reference records small maps 1 through 250, Prehistoric starts, fog,
weather and a 1,200-second limit. Each map runs twice with Hard and Relaxed
swapping seats and once with both opponents on Normal. Only completed victories
and defeats count as wins. Median observed durations include timeouts.
The raw trials and summary are in `target/balance/`. Keep these files when
investigating regressions. Each row identifies the seed, starting configuration
and strategy. Older builds have no strategy labels. Seat comparisons include
strategy variation. Use controlled follow-up trials to isolate causes.

## Campaign decisions

Build 71 increased matches with an epoch advance from 167 to 348 of 500
paired games and from 176 to 224 of 250 Normal games. Median times rose
from 239.5 to 414 seconds and 388 to 480 seconds respectively. Five games
hit the limit, up from two. Neither schedule flagged 120 seconds of economic
inactivity. Keep the [earlier reference](balance-69.json) for historical comparisons.

Run the separate follow-up with `mise run simulate 251 120 1200` and
`mise run simulate mirror 251 120 1200`. Advancement rose from 72 to 164
of 240 paired games and 76 to 104 of 120 Normal games. One paired game
flagged inactivity on seed 258, rotation zero. The losing side had one
population left at defeat. Warden won 38 of 60 Normal appearances, down
from 40. Tower openings still lead. Strategy, map and seat vary together,
so isolate the effect of tower placement before changing prices or damage.

## Optional offline decision experiment

Run `mise run experiment:prepare` once to install Strands Decider 0.5.0
in a separate Python environment and cache about 4.5 GB of pinned weights.
Run `mise run experiment:decider` on a Mac with sufficient free memory.
The client and required checks never load the model.

The underlying `mise run simulate experiment 371 6 900` runs both seat
rotations. At 90 seconds Rust restores three copies per duel and changes
only seat one's pace preset, which also sets doctrine. The model gets only
that seat's observation. Outcomes stay in the evaluator. A defeat for seat
zero counts as a win for the evaluated rival. Use Standard if confidence
is below 0.90 or the response took over one second. This retrospective
filter does not interrupt slow inference.

The first 12 decisions changed zero presets, with six Standard wins,
about 0.5 seconds median inference and 11.2 GiB peak process memory on
macOS. This offers no evidence of better play. Keep the rule-based AI.
Before adoption, evaluate a smaller model, calibrate confidence on separate
maps, enforce a hard deadline and verify saved plan replay.

## Controlled tower openings

Run `mise run balance:towers` to compare 700 Normal duels on small maps
401–500. Each seed restores one Prehistoric opening seven times. The control
has two Vanguards. The next six runs change one seat at a time, testing
three plans in both seats against the unchanged Vanguard.

| Plan | Proactive tower construction | Preferred plot |
|---|---|---|
| Warden | From second 35 | Standard building search |
| Delayed | From second 55 | Standard building search |
| Inner | From second 35 | Local (320, 255), then standard search |

All plans can react to a visible threat from second 35. Construction still
requires a valid plot, workers and payment. The report counts wins for
the changed seat, or seat zero for the control. Timeouts earn no wins.
First tower times measure completion. Compare actual positions against
the same seat in the Warden run because the preferred plot can be blocked.
Raw results live in `target/towers.jsonl`. For a single seed use
`mise run simulate towers mirror 401 1 1200`. These experiments change
only headless orders. They do not change tower stats or saved skirmish settings.

## Siege follow-up

Repeat the controlled tower schedule above and run
`mise run simulate towers mirror 501 100 1200` for 100 more maps.
Each set gives the early Warden plan 200 appearances across both seats.

| Early Warden wins | Seeds 401–500 | Seeds 501–600 |
|---|---:|---:|
| Build 72 | 112 | 123 |
| Build 73 | 111 | 104 |

The second set accounts for most of the difference. Across all 200 maps
the changed commander won 125 of 200 in seat zero and 90 of 200 in seat
one. Inspect this seat effect before attributing the result to a single
tactic. Terrain, military decisions and economy can interact. The comparison
includes all campaign changes and leaves tower prices and damage unchanged.

For recovery regressions run `mise run verify:quick`. The busy-town test
queues a scout, removes every worker and verifies exactly one replacement
in the other settlement. The farm test gives a town one load on the field
and exactly enough timber for a replacement, then checks spending and staffing.
The saved flank test follows a real wave order through reload and 40 more steps.

## Starting position checks

Run `mise run balance:seats` to cross two camp assignments with both orders
of issuing commands. The experiment uses seeds 401–600, Normal Vanguards,
small maps and a 1,200-second limit. All four runs start from the same
opening. The swap exchanges home districts, starting citizen positions and
the four local deposit slots. Reversing commands changes which commander
issues orders first each second. Combat and production still follow their
regular schedule. Swapped games are experimental and never saved.

| Decided games | Original behavior | Build 74 |
|---|---:|---:|
| Left camp wins | 461 / 797 | 388 / 800 |
| Seat zero wins | 380 / 797 | 398 / 800 |
| First commander wins | 403 / 797 | 416 / 800 |

These are paired observations on 200 maps. They do not establish equal
odds on every terrain. The changes include deployment geometry, district
assignment and strategy. Inspect `target/seats.jsonl` to separate each
seed's results. For one map run `mise run simulate seats mirror 401 1 1200`.

For a longer economic test, run `mise run simulate 71 1 2400 4 3 2`.
With the old 120-food replacement threshold three rotations timed out.
With the next epoch's price as the reserve target and a second farm,
one rotation timed out. This is one map with four difficulty rotations.
Use other seeds to estimate how well this carries over.

## Four-player supply trials

Run `mise run simulate 72 3 2400 4 3 2` for seeds 72–74 with four
difficulty rotations per map, Bronze openings and a 40-minute limit.
Each doctrine has 12 starts. The columns show factions advancing at least
once, factions operating a Barracks over 400 units from home, and median
gross spending on fighter orders in food and timber. Training totals
exclude structures, technology and retraining. They are trial diagnostics
and do not change saved games.

| Doctrine | Advanced | Forward | Food | Timber |
| --- | ---: | ---: | ---: | ---: |
| Pioneer | 4 | 2 | 1402.5 | 557.5 |
| Scholar | 6 | 0 | 1105 | 529.5 |
| Vanguard | 5 | 1 | 1602.5 | 621.5 |
| Warden | 8 | 3 | 1180 | 599.5 |

Build 74 had 25 advances beyond Bronze across 48 starts, two timeouts,
eight seat-zero defeats and two victories. The new run had 23 advancing
factions, 189 successful checkpoint comparisons and no 120-second economic
stalls. All 12 games ended in seat-zero defeat. A defeat stops observation
even if several rivals remain. Median observed duration fell from 795 to
680 seconds. This cannot establish faster conquest or better balance.
Starts share terrain and doctrine within each seed. Spending also depends
on survival time. Check additional maps before tuning difficulty.

## Independent doctrine rotations

Run `mise run simulate cross 72 3 900 4 3 2` to repeat this four-player
comparison. For each seed, cross four difficulty rotations with four cyclic
doctrine shifts. Terrain, starting districts and command order stay fixed.
Each camp receives every doctrine under each difficulty rotation. Replay
uses the same shift. The JSON includes camp coordinates and snapshots of
surviving factions every 300 seconds while the game is still running.

Across 48 Bronze starts on large maps, 593 replay comparisons passed and
no faction went 120 seconds without an economic transaction. At 600 seconds
the surviving factions in ongoing games had these median fighter costs.

| Doctrine | Observed | Advanced beyond Bronze | Food | Timber |
| --- | ---: | ---: | ---: | ---: |
| Vanguard | 30 | 8 | 1232.5 | 528.5 |
| Scholar | 27 | 17 | 1025 | 499 |
| Pioneer | 29 | 17 | 1180 | 538 |
| Warden | 26 | 13 | 1120 | 514.5 |

Seat zero lost 14 of 16 runs on seed 72, two on 73 and seven on 74.
Its only win came on 74. The remaining 24 runs reached the 15-minute
limit. A defeat ends observation for every survivor. These are repeated
runs on three maps, so compare early contact and exposure by district
before changing doctrine costs or attributing the variation to terrain.

## District comparisons

Use `mise run simulate districts 72 3 900 4 3 2` for a 15-minute Bronze
comparison on three large maps. The runner pairs the original and current
layouts under both forward and reverse command order for every difficulty
rotation. Each pair uses the same simulation rules and doctrines. The
layout search happens before obstacle placement, so a different choice
of camps may also move lakes, woods and deposits.

Each side reports `first_contact` as the first observed second and opponent
seat with a fighter inside 420 units of the starting camp. Sampling happens
once a second before combat removes casualties. `first_camp_hit` records the game
clock at the first ordinary combat hit on the starting settlement. This
excludes environmental damage. A missing observation is null. Compare
early events over a common time window because the trial ends at seat
zero's result even if other factions survive.

The regression test `district_search_keeps_separation_and_reduces_exposure_gaps`
compares seeds 1–100 in each configuration. For each map, the gap is the
largest distance to a nearest rival minus the smallest such distance.
The table shows mean gaps in map units. These are straight-line distances.

| Size | Factions | Layouts changed | Previous gap | Current gap |
| --- | ---: | ---: | ---: | ---: |
| Medium | 3 | 50 | 436 | 270 |
| Medium | 4 | 63 | 507 | 286 |
| Large | 3 | 52 | 760 | 453 |
| Large | 4 | 68 | 843 | 361 |

## Terrain and conquest

Run `mise run simulate conquest 72 3 2400 4 3 2` for three large Bronze
maps with four difficulty rotations each. The offline observer follows the
free-for-all until one faction survives, all fall together or the clock
runs out. Compare `seat_zero_result` and the first side's `fall` with
`outcome`, `winner` and `seconds`. A null winner can mean a draw or timeout.
In Build 78 on seed 72, rotation zero, seat zero fell at 549 seconds. Seat two
won at 1700 seconds. Ordinary gameplay and saved games still end at defeat.

Run `mise run simulate routes 76 3 1200 4 3 2` to compare four versions
of each map and difficulty rotation. The runner uses the original terrain,
removes groves, removes lakes, then removes both. It keeps starting camps,
deposits, weather settings and doctrines fixed and restores the same
variant for each checkpoint. Observation settings are external to saves.
Use generated maps for this experiment. Classic Twin Fords is excluded.

For each ordered pair of camps, `opening_routes` reports straight-line
distance and the length of the planned walking route between points 60
units north of the settlements. A null planned length means no route was
found. These probes measure initial paths. Scouting, later construction
and combat also affect arrival times. Removing lakes can affect water
access, and removing either obstacle can expose new building plots.
Compare the same seed and rotation before drawing conclusions.

## Long siege campaigns

Run `mise run simulate conquest 72 6 2400 4 3 2` for 24 large four-way
Bronze openings. Use seeds 72–74 for the initial investigation and
75–77 as a second group. Compare matching seeds and difficulty rotations.
Build 78 reached 17 conquests. In its four unresolved games on the first
three maps, no siege engine reached the enemy camp during minutes 30–40.
The surviving armies still had targets and fighters on the march.

In conquest and terrain trials, each side's `front` object covers the last
600 seconds of the scheduled time limit. Shorter limits start sampling at
the opening. A null object means the side or match ended before sampling.
Count only observed seconds when comparing different match lengths.

- `samples`, `no_target` and `no_march` count seconds observed, seconds without
  a raid target and seconds without a fighter on a route. A stationary
  fighter may be in combat.
- `last_hit` is the last observed second of net capital health loss in the
  window. `losses` counts troops lost.
- `arrivals` and `siege` count distinct fighters and engines observed inside
  420 units of an enemy capital. `escorted` counts engines observed there
  with a following unit within 65 units. Proximity alone does not guarantee
  the shield intercepted a shot. Sampling after combat misses units killed
  on arrival. The separate first-contact measurement samples before combat.

An economic warning reports 120 seconds without a transaction. Inspect
casualties and settlement damage before interpreting it as a planning fault.

### Following a siege crew

The `marches` object tracks land engines throughout a conquest or terrain
trial. Start when an engine is first seen more than 420 units from its
own capital. Stop on its first observed arrival within 420 units of any
hostile capital (`arrived`), disappearance from the field (`missing`), or
the end of observation for that side (`active`). A disappearance can
include transport. An engine killed before its first sample is invisible
to this count.

Each transition from having a follower within 65 units to having none
adds one to `separations`. The three bins use straight-line distance from
home, below 1,000 units, 1,000 to under 2,000, and 2,000 or farther.
`joined` counts the reverse transition, including first contact with a
late escort. `joined_at_post` counts the subset within 240 units of a
working friendly settlement or barracks more than 400 units from home.
One engine can cross the threshold repeatedly. Compare these events
separately from engine counts.

On seeds 72–77 with all four rotations above, Build 80 finished 21 of 24
matches by 40 minutes, up from 20 in Build 79. Median observed duration
rose from 29:34 to 30:27. The same opening routes produced 155 arrivals,
361 disappearances and 75 still under observation at the end, compared
with 157, 375 and 62. Escort separation counts changed from 18/34/106 to
17/39/100. These results leave engine survival uncertain. The extra finish
came on seed 72, rotation 2.

### Escort recovery

Build 81 closes the record on first disappearance, even if a transport
later unloads the same engine. Each gap belongs to the distance band
where it began. The following arrays use the same bands as `separations`.

- `sustained` counts gaps with eight consecutive post-combat samples
  outside escort range. A gap can still end in recovery.
- `restored` counts gaps that closed before observation stopped.
  Divide `wait_seconds` by `restored` for mean time without an escort
  in these cases. This includes a returning follower. It excludes the
  first escort and gaps that never closed.
- `missing_in_gap` counts disappearances during a gap. It excludes
  arrivals and engines that never had a nearby escort.

Run `mise run simulate conquest 72 18 2400 4 3 2` to compare 72 openings
on 18 maps. Seeds 84–89 extend the previous 48 games. Keep each seed,
rotation and opening route identical. The Build 80 control used the
same observer as Build 81. The gap columns cover distances of at least
2,000 units. Arrivals count engines across the entire map.

| Passing troops eligible for escort | Conquests | Arrivals | Sustained gaps | Mean time to recover |
| --- | ---: | ---: | ---: | ---: |
| None (Build 80) | 61 | 479 | 47 | 8.06 s |
| Any unescorted crew | 58 | 465 | 53 | 8.22 s |
| Either vacant escort role | 57 | 467 | 49 | 9.58 s |
| Damaged unescorted crew (Build 81) | 61 | 476 | 46 | 7.69 s |

On the six additional maps, both builds finished 20 games. Distant
recoveries took 10.03 s on average in Build 80 and 8.93 s in Build 81.
Across all maps the disappearance count during distant gaps went from
137 to 138. The observations support a limited rescue order, with no
clear gain in overall survival.

### Siege departures

Each side's `marches.causes` breaks down `missing`. The same categories
in `distant_gap_causes` cover only engines disappearing during gaps that
began at least 2,000 units from home. Each engine is counted once.

- `combat` records a lethal hit in the simultaneous volley, including on
  the turn the faction falls.
- `transport` and `expedition` identify soldiers still aboard a vehicle
  or away through a gate when sampled.
- `eliminated` counts remaining disappearances on faction defeat.
- `other` keeps unclassified removals separate from confirmed kills.

The trial runner samples after combat, so a unit that boards and sinks
in the same second may have no surviving transport record. The volley
list exists only in test and balance builds and is excluded from saves.
Compare identical starting routes with
`mise run simulate conquest 72 18 2400 4 3 2`.

The Build 81 control recorded 137 combat deaths during distant gaps.
Turning toward shooters throughout a march yielded 150 at a 28-unit
offset and 151 at 18 units. Turning only with an empty route yielded
139 and left stationary crews with queued orders exposed. Build 82
also turns while a building is in reach. It recorded 135 such deaths,
477 arrivals and 61 finished conquests across 72 games. Total observed
siege combat deaths stayed at 978. These counts describe the sample
and do not establish a general survival advantage.


## Early discovery requirements · 20 December 2026

Run `mise run simulate 42 3 900 2 2 1` for Copper and `mise run simulate 42 3 900 2 2 2` for Bronze. Each command runs two rotations per seed on Medium. Each row covers twelve faction starts across six games. The median uses only factions that completed the advance.

| Start | Finished both studies | Ordered advance | Advanced | Median time to advance |
| --- | ---: | ---: | ---: | ---: |
| Copper | 12 | 8 | 8 | 349 s |
| Bronze | 12 | 11 | 11 | 490 s |

Both Copper matches on seed 42 ended in conquest before 200 seconds. All four factions there had finished both studies by second 56. The remaining Bronze faction on seed 44 had both studies but never reached the resource threshold during observation. All twelve matches passed replay checks. These results establish that rivals can progress with the new gates. They do not measure the cost of the change against a control build.

## Rival epoch reserves

Revision 108 compares the previous rules with paid orders under the same
fog, prices and starting balances. From Bronze onward, a rival in its saving
period tries the epoch order before spending on the village. It defers
extra housing, refits, Engineer training and surplus purchases. Repairs,
food production and worker replacement remain available. From Classical
onward, five fighters allow the rival to save for at least the first 60
seconds of each 120-second cycle once the opening grace period has passed.
Danger, recovery and losses still take priority.

Run each command on both versions. The first two batches informed the
choice of window. The third uses separate maps with the window fixed.

```sh
mise run simulate 42 10 1800 2 2 5
mise run simulate 102 12 1800 2 2 5
mise run simulate 202 16 1800 2 2 5
mise run simulate 42 10 900 2 2 2
mise run simulate 42 10 900
```

Each pair shows previous and revised counts. Advances and funds pending
count factions by opening outcome. Timeouts count matches.

| Opening | Factions | Advanced | Funds pending | Timeouts |
| --- | ---: | ---: | ---: | ---: |
| Feudal, first two batches | 88 | 50 → 57 | 19 → 16 | 3 → 3 |
| Feudal, separate maps | 64 | 39 → 39 | 13 → 12 | 0 → 2 |
| Bronze | 40 | 32 → 32 | 4 → 1 | 11 → 10 |
| Prehistoric | 40 | 30 → 30 | 0 → 0 | 0 → 0 |

An 80-second trial produced 64 advances in the first two batches, but
only five of 22 Vanguards remained standing at the end of observation.
The previous rules left 16 standing and the 60-second window left 13.
On separate maps that count went from eight to nine. Standing includes
unfinished games. The separate maps showed no gain in completed advances,
so these runs do not establish a general improvement in win rate or pace.
Compare doctrines independently of difficulty before increasing savings again.

The funded Feudal regression failed on the old recruitment decision.
It now checks the fourth and fifth fighter, the end of the window,
a one-timber shortfall, the defense override and payment of the full cost.

## Rival army decisions

Revision 109 uses the same damage bonuses in combat, recruitment and
withdrawal. The original rules failed three tests. A rival missed a Lancer
order against a Crossbowman, an injured Lancer stood against a Pikeman
and two pairs at opposite camps counted as a group of four.

Rivals count visible threats, prefer the most common matchup they can
answer and pay through the usual training queue. A Swordsman already
covering a Crossbowman counts toward the same need as a Lancer. The
specialist order stops at three counters per matchup. Regular recruitment
continues independently. Siege equipment and escorts retain priority
against fortified objectives.

At half health or below, an exposed fighter can withdraw at equal
numbers when a visible enemy has a damage bonus against it. On long
campaigns four available fighters must gather within 550 units of one
member to leave early without a siege engine. The escort route and
fourth-wave release remain available.

Run on both versions with the same seats and observation limit.

```sh
mise run simulate 42 10 1200 2 2 5
mise run simulate 202 10 1200 2 2 5
```

| Feudal duels | Revision 108 | Revision 109 |
| --- | ---: | ---: |
| Matches reaching the 20-minute limit out of 40 | 12 | 11 |
| Median observed seconds including timeouts | 687 | 691 |
| First advances out of 80 factions | 53 | 54 |
| Factions ending with funds pending | 14 | 16 |
| Factions with a 120-second economic gap | 0 | 0 |

The revised matches passed 536 replay checks. These small differences
are a pacing check. They do not establish a win-rate advantage.

For a separate check of long marches, run
`mise run simulate conquest 72 3 2400 4 3 2`. Eleven of 12 four-player
Bronze matches ended in conquest. Seed 72, rotation zero reached the
40-minute limit. Across 266 replay checks and 222 tracked siege marches,
51 engines reached a hostile camp, 128 fell in combat, seven disappeared on faction elimination and 36
were still active when observation ended. These are first arrivals, not
a count of successful attacks. See [the tracking rules](#long-siege-campaigns).

## Shield coverage and siege crews

Revision 110 adds three fields to each side’s `marches.cover` in conquest
and terrain trials. They count all observed missile attacks on land siege
crews, including shots before departure and after first arrival.

- `shots` counts incoming missile hits.
- `reduced` counts hits where a shield lowered damage after armor and
  the one-point minimum.
- `prevented` sums the difference in damage for those hits. It includes
  overkill, so it cannot be read as extra surviving health.

These counters stay outside saves and rival decisions. The previous
behavior with counters enabled reproduced the outcomes and durations of
all 12 revision 109 matches. Compare both runs with
`mise run simulate conquest 72 3 2400 4 3 2`.

| Three Bronze maps, four rotations each | Previous | Revised |
| --- | ---: | ---: |
| Conquests within 40 minutes | 11 | 12 |
| Median observed time | 19m 32s | 22m 34s |
| First arrivals per tracked march | 51/222 (23.0%) | 65/248 (26.2%) |
| Combat losses before arrival | 128/222 (57.7%) | 137/248 (55.2%) |
| Reduced missile hits | 7/582 (1.2%) | 26/554 (4.7%) |
| Damage prevented | 10 | 31 |
| Replay checks | 266 | 297 |

More engines reached a camp in eight rotations, fewer in three and the
same number in one. Longer games also allow more departures. These
matches compare the combined changes and do not isolate the effect of
individual orders.

A controlled five-volley test keeps the ram alive between volleys.
The guard reduces both shots when the archers line up or stand at right
angles. Only one shot per volley gets reduced when they face each other
across the ram. The previous guard missed the second shot at right
angles. The two-point shield reduction is unchanged.

For long campaigns, a rival can pay for one Shield Guard per land engine
up to three during counter recruitment. It can replace a distant escort
once a local replacement is available. A newly assembled group can wait
at home or a forward post for cover. The fourth-wave release still takes
priority.

A separate run of `mise run simulate conquest 75 3 2400 4 3 2` on the
revised build produced nine conquests in 12 games and 363 replay checks.
Crews reached camp on 78 of 359 marches. Guards reduced 52 of 821 hits,
preventing 76 damage. These maps have no matched control in this pass.

## Raids on exposed work sites

Revision 111 gives a land attack a second objective from the Bronze Age
onward. The rival needs a current view of a working economic building
150–620 units from its target settlement. It rules out empty farms and
sites with a visible defending fighter or armed building within 240 units.
It prefers sites with visible workers nearby, then the shortest distance
from home. A settlement report alone cannot trigger the diversion.

After assigning escorts, the rival leaves at least four available fighters
for the main attack. It can send up to two riders or scout vehicles above
half health around the flank. Every fourth wave stays together. If the
flank route fails, the unit tries the main objective. The trial field
`raid_orders` counts successful route assignments per faction. It cannot
tell whether the unit survived the trip or hit the target.

The original Workshop regression sent both riders to the Settlement.
The revised test follows the separate routes through actual damage to the
Workshop. Further tests cover lost sight, defenders, truces, depleted farms,
a small army and a survivor who previously stayed in a three-on-one fight.

A trial allowing healthy troops to retreat during regrouping when
outnumbered three to one ended in seven conquests across the first
12 campaigns. The final rule restricts that early retreat to an isolated
mobile raider near a visible hostile economic site. Ordinary wounded-unit
withdrawal and home defense still apply.

Repeat both batches with matching difficulty rotations.

```sh
mise run simulate conquest 72 3 2400 4 3 2
mise run simulate conquest 75 3 2400 4 3 2
```

| Four-player Bronze campaigns | Revision 110 | Revision 111 |
| --- | ---: | ---: |
| Conquests within 40 minutes | 21/24 | 20/24 |
| Median observed duration | 26m 21s | 27m 16s |
| Siege arrivals per march | 143/607 | 142/625 |
| Siege missile hits reduced by shields | 78/1375 | 69/1427 |

The revised build passed 666 replay checks. Nine matches included at
least one diversion, with 18 individual raid orders in total. The first
three maps accounted for 15 orders. This demonstrates that the tactic
occurs in ordinary campaigns. It does not establish a general benefit
to siege outcomes. Track actual damage and lost production before
increasing raid frequency.

## Restoring supplies after a raid

Revision 112 tests recovery with a hostile ram destroying a building.
Run `mise exec -- cargo test raid_recovery` to reproduce the five cases.

- With five lumberjacks and no food, the old rival left every Citizen
  cutting timber. One now gathers local food and delivers it.
- A House under construction used to block a replacement Farm. With
  both local food deposits exhausted, the rival spends 20 timber and
  delivers food without cancelling the House.
- A Bronze settlement can spend its last 55 food on a Coppice when
  both starting woods are exhausted. The test saves during construction
  and compares the restored game through the first timber payment.
- A Citizen carrying timber keeps the load while another switches to food.
- A Depot falls between pickup and delivery. The existing delivery system
  routes the timber to the surviving Settlement after reload. The test
  verifies the amount credited to the carrier.

After a building loss, a rival checks for missing food and timber when
the home defense alarm is clear. The thresholds are the cost of a
Citizen and the timber price of a Farm. It checks inbound cargo before
assigning anyone. Replacement construction uses the same placement and
payment checks as other orders. The loss record persists through the
match, so later shortages can trigger recovery again.

Compare the same 24 campaigns as the [raid experiment](#raids-on-exposed-work-sites).
The economic inactivity flag measures a 120-second gap in all resource
transactions. It cannot identify a shortage of one particular resource.

| Four-player Bronze campaigns | Revision 111 | Revision 112 |
| --- | ---: | ---: |
| Conquests within 40 minutes | 20/24 | 19/24 |
| Median observed seconds | 1636 | 1770.5 |
| Factions completing a first advance | 69/96 | 69/96 |
| Factions with a 120-second economic gap | 0 | 0 |
| Individual raid orders | 18 | 17 |

An earlier version reserved a supplier even when several Citizens were
already providing the resource. It produced 17 conquests. The final rule
reserves the last supplier from routine construction and repairs. It
passed 706 replay checks. The targeted tests establish delivery after
loss. The campaign results show longer observed matches and provide no
evidence of faster overall progression.

## Economy across fourteen epochs

Revision 113 keeps epoch prices and study times unchanged. A rival can
upgrade a Coppice when its two starting woods have less than 300 timber
left and it can still afford two Farms. Defense, recovery and a planned
advance take priority. From Steam onward it can plant a second stand
when the starting woods and treasury each fall below 200 timber. This
requires 95 food before construction, leaving 40 after payment. Rivals
can also hire up to ten Citizens in safe conditions, or seven during the
Vanguard expansion decision. The ordinary hiring, population and payment
rules apply. The final Citizen can return home for emergency timber
instead of chasing a distant deposit between partial deliveries.

### Reproduce the comparison

Run `mise run simulate:economy` for a 30-minute truce on seed 102 at
each starting epoch. A Scholar plays one side on a large map. The other
side issues no orders. The task checks for a paid first advance wherever
one exists and positive receipts of both resources in the final five
minutes. It prints a JSON record for each opening.

For the contested sample, run `mise run simulate 42 3 1200 2 2 AGE` for
each index from 0 through 13, replacing AGE with the index. Repeat with
seed 102 for indices 8 through 13 on separate medium maps. Match seed,
epoch and rotation when comparing builds. A timeout has no winner.

Price and receipts show food / timber. The price excludes buildings and
research. The two time columns give elapsed seconds in the truce run
when all mandatory studies finished and the first advance completed.
Final receipts cover minutes 25–30, including any later epochs reached.
Only the last column comes from duels. It counts factions out of 12
that completed the first advance before observation ended.

| Opening | Price | Study complete | First advance | Last five minutes | Duel advances before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Prehistoric Age | 200 / 150 | 107 | 181 | 1079 / 1230 | 12 → 12 |
| Copper Age | 350 / 250 | 56 | 239 | 368 / 1768 | 10 → 10 |
| Bronze Age | 420 / 300 | 82 | 341 | 1158 / 1068 | 9 → 8 |
| Iron Age | 455 / 325 | 101 | 365 | 460 / 1192 | 9 → 10 |
| Classical Age | 490 / 350 | 101 | 291 | 1266 / 1256 | 8 → 10 |
| Feudal Age | 525 / 375 | 101 | 298 | 1338 / 1712 | 7 → 8 |
| Renaissance | 560 / 400 | 101 | 311 | 1610 / 1936 | 7 → 7 |
| Age of Sail | 595 / 425 | 101 | 317 | 1402 / 1684 | 5 → 8 |
| Steam Age | 630 / 450 | 98 | 359 | 1495 / 1732 | 3 → 10 |
| Industrial Age | 665 / 475 | 98 | 373 | 552 / 1704 | 1 → 7 |
| Motor Age | 700 / 500 | 98 | 380 | 1168 / 1788 | 0 → 2 |
| Atomic Age | 735 / 525 | 98 | 397 | 1132 / 1600 | 1 → 1 |
| Information Age | 770 / 550 | 98 | 416 | 1008 / 1712 | 0 → 1 |
| Orbital Age | — | — | — | 1340 / 1648 | — |

### Results and tradeoffs

First advances rose from 72 to 94 of 156 eligible starts. The 84 duels
included 23 timeouts, up from 17. On the separate 36 late duels the
count rose from five to 11 advances out of 60 eligible starts, with three
timeouts instead of zero. All 1,377 revised replay checks passed. The
longest gap without a transaction across both samples was 97 seconds.

The biggest gains came in Steam and Industrial. The separate Motor,
Atomic and Information openings produced no completed advances. In the
peaceful controls those three advances took over six minutes even though
research finished in 98 seconds. Compare pressure on defended towns and
army spending before increasing income again.

In the first 30 Steam through Information duels, upgrading a single
Coppice gave seven advances. Reducing the price increase after Sail to
15 food and 10 timber per step still gave seven. Restoring prices and
allowing a second stand gave 14. Larger workforces brought the total to
21. These small sequential trials informed the decision. They do not
isolate the value of each change across maps.

Orbital seed 103, rotation zero exposed a 136-second gap when one worker
left after the first timber delivery. The revised worker can stay for
the balance of the Farm price. The recovery payment still requires a
minute without timber income. The longest gap on that map fell to 97
seconds.

## Late-game defense and advancement

Run `mise run simulate 42 3 1200 2 2 AGE` for opening ages 10, 11 and 12.
Repeat with seeds 102–104, then use `mise run simulate 202 5 1200 2 2 AGE`
for a separate comparison. Each map gets both seat rotations. Compare
the previous economy rules with the three-fighter reserve and longer
saving period together. Orders and completions count sides that ordered
or finished at least one advance. Timeouts count matches.

| Sample | Matches | Orders | Completions (Motor / Atomic / Information) | Timeouts | Median duration |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original maps, before | 36 | 10 | 2 / 1 / 1 | 1 | 358.5 s |
| Original maps, after | 36 | 23 | 2 / 7 / 5 | 3 | 400.5 s |
| Fresh maps, before | 30 | 11 | 2 / 3 / 3 | 3 | 399.5 s |
| Fresh maps, after | 30 | 17 | 3 / 4 / 2 | 2 | 406.5 s |

Among capitals that took damage, median time to the first hit rose from
271.5 to 279 seconds on the original maps and held at 294 seconds on
fresh maps. Fighters took 50.2% then 50.8% of combined food and timber
spending on the original maps and 52.8% then 51.7% on fresh maps.
These totals include attackers and defenders. The reserve changes who
marches without requiring a larger army or an income bonus.

More rivals started an advance in both samples. Only one additional
side finished on fresh maps, and Information fell from three to two.
Check what happens between payment and completion in a larger set of
Information games before changing prices or extending the reserve.

On fresh maps under the new rules, five of the eight unfinished orders
were still running at match end. Three sides lost their capital. Both
unfinished Information orders were still running. On seed 203 the order
came one second before the end, and on seed 206 it came 16 seconds
before the end (rotation zero in both cases). Count these separately
from interrupted orders when testing more maps.

## Information Age countdown

Run `mise run simulate 300 40 1200 2 2 12`. Both seat rotations on each
of 40 new maps yielded 80 duels. Of 160 sides, 49 paid for Orbital.

| Result after payment | Sides |
| --- | ---: |
| Reached Orbital | 33 |
| Won by conquest while advancing | 13 |
| Lost their capital while advancing | 3 |
| Interrupted or timed out while advancing | 0 |

The 13 winners had 13 to 135 seconds left on their countdowns. For
completed advances the median difference between the observed order
and the recorded transition was 139 seconds. Orders are sampled once
per second, so this difference is approximate. Replaying all 80 matches
with the extra fields produced identical results after excluding the new
fields and processor timings.

Keep the current price and duration. Counting only completed advances
would treat victories during the countdown as failures. The simulator
now reports both outcomes without changing player rules or controls.

## Empire Building

Revision 118 adds an optional style for players who want to develop a town under pressure. Standard remains the default. Empire Building pays one extra base load when harvested food or timber arrives. Preservation still uses the original amount. Both players and rivals need to bring the cargo home. Rivals also prioritize a legal tower and hold back up to three available local fighters while developing. Direct attacks remain legal from the start.

### Matched trials

Run the two styles on the same medium maps, starting in Prehistoric with two Normal computer players, scouting and dynamic weather. The last command uses a second set of maps held back during tuning.

```sh
mise run simulate mirror 1 25 3600 2 2 0
mise run simulate empire 1 25 3600 2 2 0
mise run simulate empire 26 25 3600 2 2 0
```

| Trial | Median duration | Median first contact | Steam or later | Atomic or later | Orbital | Conquests within 60 minutes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard, seeds 1–25 | 16m 24s | 2m 34s | 0 | 0 | 0 | 25 |
| Empire Building, seeds 1–25 | 19m 48s | 3m 05s | 23 | 5 | 3 | 23 |
| Empire Building, seeds 26–50 | 21m 23s | 3m 09s | 22 | 6 | 1 | 24 |

Each deployment column counts matches where either side fielded a fighter introduced in the specified epoch or later. A single match can count in several columns. The trial records the first game second it sees a live fighter of each unlock age in each side’s `fielded` array. A null entry means none was observed. Sampling once per second can miss short-lived units. This measures production and availability. It cannot establish that a particular unit fought or changed the result. First contact uses the earlier recorded approach to a home district. Durations include unfinished trials at their time limit.

The larger-map experiment on seeds 1–25 produced only one match reaching Steam. With the original medium maps and defensive changes alone, two reached Steam. With extra deliveries alone, ten fielded Steam or later fighters and two fielded Atomic or later fighters. The combined style cleared the [proposed deployment thresholds](flint-and-fission-design-priorities.md) on both sets. Eighteen of the first 25 matches lasted longer than their Standard counterpart. Only one finished under ten minutes compared with twelve on Standard. Keep the choice explicit.

### Follow the unfinished matches

```sh
mise run simulate empire 8 1 7200 2 2 0
mise run simulate empire 10 1 7200 2 2 0
mise run simulate empire 42 1 7200 2 2 0
```

Seeds 8 and 10 ended by conquest at 70m 19s and 71m 54s. Seed 42 remained open after two hours. Both factions still spent resources on fighters in the final five minutes. One reached Orbital at 45m, the other at 116m 59s. The earlier leader's founding settlement never recorded a hit. In the last 600 one-second samples, both sides always had a raid target, each lost 41 troops and neither founding settlement lost health. Only one fighter from the later developer and five from the earlier leader entered the opposing home district in that window. The later developer lost 33 tracked siege engines to combat over the whole game and only one reached its destination. Test regrouping and siege protection on this map before changing global prices or forcing a time limit. The observations cannot exclude route problems for individual units.

Next, watch people play the two styles in alternating order. Ask whether they can recover from a raid, whether they used the new equipment before the next advance and whether the additional income made resource decisions too easy. Keep a full human Prehistoric-to-Orbital game with a save and resume as a separate milestone.

## Long marches and the thirteen transitions

Revision 120 changes one rival decision in Empire Building. After 15 minutes, Motor and later armies marching at least 1,500 units across a medium or large map toward a known enemy settlement try to use a consistent flank. Previously the route reverted to the center once the recent loss window closed. Reinforcements could then leave their slower siege crews behind. The existing route planner still checks both legs and falls back to a direct path. Standard retains its existing response to losses. No sight, combat, prices or production timers changed.

### What happened on seed 42?

With the previous rules the Prehistoric start ran for two hours without a winner. Waiting for five available non-siege fighters after a setback still timed out. Recruiting passing escorts before the engine took damage also timed out. Keeping the flank alone ended the match at **28m 02s**, the same result as combining it with the escort change. We kept just the route change. Both sides were in Motor at the end. This resolves a particular march before Orbital and leaves the separate problem of breaking an established Orbital defense open.

| Medium map, two Normal rivals | Earlier result | Consistent flank |
| --- | ---: | ---: |
| Prehistoric seed 8 | 70m 19s | 66m 24s |
| Prehistoric seed 10 | 71m 54s | 80m 36s |
| Prehistoric seed 42 | Over 120m | 28m 02s |
| Conquests within 60m, Prehistoric seeds 1–50 | 47 | 48 |
| Matches fielding fighters from Steam or later | 45 | 45 |
| Matches fielding fighters from Atomic or later | 11 | 10 |
| Matches fielding Orbital fighters | 4 | 2 |

The change did not shorten every game. Only **2 of 12** separate Orbital starts on seeds 36–47 ended within an hour. Inspect who can damage a defended settlement and how many attackers arrive together before changing unit strength. The previous control is revision 118. Use the same trial commands on each version.

```sh
mise run simulate empire 1 50 3600 2 2 0
mise run simulate empire 36 12 3600 2 2 13
for seed in 8 10 42; do
  mise run simulate empire "$seed" 1 7200 2 2 0
done
```

Early defeats still take different forms. On seed 45 both sides reached Copper at 141 seconds. The losing side spent only 195 food and 40 timber on fighters against 760 and 271. Its founding settlement took the first hit at 292 seconds and fell at 339. On seed 14 recruitment spending was similar, both reached Bronze and the losing settlement fell just 18 seconds after the first hit. Compare worker losses and defender positions in those two openings before prescribing faster recruitment for everyone.

### Did each new age get used?

Count individual factions in the 50 Prehistoric matches above. The numerator counts factions that fielded a fighter introduced in the named age **before** finishing the following advance. Compare the corresponding entry of each side’s `fielded` array with the following completion in `epochs`. The denominator counts factions that reached the age, including those defeated immediately. Heroes can contribute. The decisions below are examples for playtesting. The counts cannot tell which specific option a player chose.

| New age | Fielded / reached | Decision to test | Opposing response |
| --- | ---: | --- | --- |
| Copper | 98 / 100 | Place the first Tower near a supply or protect the town center | Raid the uncovered approach |
| Bronze | 99 / 99 | Escort a Ram Crew or hold Shield Guards at home | Flank the shield and hit the crew |
| Iron | 95 / 96 | Train Pikemen for reach or Swordsmen for close fighting | Keep distance with ranged troops |
| Classical | 90 / 93 | Send Lancers after workers or screen the army | Cover the return route with Pikemen |
| Feudal | 90 / 92 | Wait for a Trebuchet or spend on Crossbowmen | Intercept the slow crew before it sets up |
| Renaissance | 82 / 87 | Protect a Bombard or spread gunpowder troops across two approaches | Force the escort to turn |
| Sail | 73 / 78 | Invest in fishing and docks or use Dragoons inland | Contest the shore or raid the route back to town |
| Steam | 62 / 66 | Screen a Steam mortar with Riflemen or send them forward | Close from a second direction |
| Industrial | 51 / 57 | Save for a Howitzer or reinforce with Gunners now | Pressure the mill before the gun arrives |
| Motor | 36 / 37 | Send Scout cars ahead of tanks or invest in aircraft | Protect approaches and cover the airfield |
| Atomic | 18 / 19 | Expose a Rocket battery for range or guard it with Rangers | Hunt the battery as it moves |
| Information | 8 / 9 | Scout with rovers or commit to a Railgun carrier | Engage the lighter scouts with tanks |
| Orbital | 2 / 3 | Protect a Mass driver or close with Exosuits | Attack the slow weapon before its escort forms |

Industrial had the most missed windows in absolute terms. Inspect those six factions before adding another compulsory study. Three Orbital arrivals provide too little evidence for a general balance conclusion.

### Orders, scouting and supply lines

The [army regressions](../src/bronze_tests.rs) fill two towns to 65 of 65 population each. Five Citizens and sixty soldiers fit the housing supplied in each test town. A truce isolates two-way traffic across both permanent bridges, including reloading mid-crossing. In a separate hostile scenario all sixty ranged troops abandon a focused attack and reach their assigned formation slots after reload. Idle troops may acquire a new enemy after arriving. These are simulation checks, not frame-rate measurements. [Scouting regressions](../src/scouting_tests.rs) check hidden troop pressure, unseen stock changes and memory of demolished defenses.

The [inland depot experiment](../src/economy_tests.rs) uses both mirrored sides of Twin Fords and Standard income. One logger works the same river stand for 600 harvest steps after construction. The second plan buys an additional inland Depot for 25 timber. With both routes safe the single-depot plan nets 247 timber against 222. Removing the riverside Depot during the first loaded trip and reloading changes the result to **55 versus 94**. The backup pays for itself after the raid. The trial charges construction materials but excludes construction time from the work period. Test a dry map and a staffed town before introducing permanent economic bonuses.

## Breaking an Orbital siege

On seed 36 a town with no field troops at the ten-minute sample still had an Orbital Lance. Repeated attacks damaged it but left it standing at the 55-minute sample. The Lance fired at 315 units. The Mass driver had to close to 254 from its center, including 16 for the near wall. Even a tower without a field army could shoot the crew throughout the approach.

Revision 121 gives the building-only Mass driver 310 range and 326 sight in clear weather. A crew with a live view can stop just outside the firing circle. The tower still hits at 315, and a raider can close on an unsupported gun. Fog uses map cells, so a spotter still helps at the limit. The combat search now covers a shot to the near edge of a large keep across cell boundaries. Damage, cost, training time, tower stats and AI income stayed fixed.

Run on revision 120 and the revised build with two computer players in Empire Building on Medium maps.

```sh
mise run simulate empire 36 12 3600 2 2 13
mise run simulate empire 48 24 3600 2 2 13
mise run simulate empire 46 1 7200 2 2 13
mise run simulate empire 1 50 3600 2 2 0
```

| Start and seeds | Conquests within one hour before | After |
| --- | ---: | ---: |
| Orbital 36–47 | 2/12 | 11/12 |
| Orbital 48–71, held back during tuning | 5/24 | 24/24 |
| Prehistoric 1–50 | 48/50 | 48/50 |

The longer weapon with the original sight finished 8 of the first 12. With the revised sight, all ten original timeouts ended within an hour. Seed 46 went the other way, from 18m 33s to 116m 12s in the extended run. On the 24 additional maps the median was 22m 12s and the two seats won 10 and 14 games. Prehistoric winners and elapsed times matched throughout. These trials measure whether a match ends. Human tests should check whether defenders have time to sortie against a gun and whether rebuilding after a raid is practical.

The [Orbital driver regression](../src/bronze_tests.rs) checks fog, return fire, maximum reach across a cell boundary and the inability to shoot troops. It fails with the previous combat rules and passes with the revision.

## The last Orbital siege

At 100 minutes on seed 46, one side had 10,921 food and 42 timber. Both towers were still at 750 HP. A replacement ram could consume part of the wood stock and still leave the army without a weapon that could outrange the tower.

In Empire Building after 30 minutes, an Orbital rival attacking a fortified objective or on a long expedition can hold recruitment for one Mass driver. It needs an operating Launch complex, at least four land fighters, 1,000 food, timber received in the last minute and no driver in the field or queue. An immediate home defense takes priority. The gun still costs 95 food and 140 timber.

With this rule, seed 46 ended in 59m 09s compared with 116m 12s in revision 121. A trial that alternated two minutes of saving with one minute of ordinary spending took 84m 36s. The income check lets raiders interrupt saving and avoids making the decision depend on the clock alone.

- `mise run simulate empire 36 36 3600 2 2 13` finished all 36 games within the hour. The other 35 winners and times stayed the same.
- `mise run simulate empire 1 50 3600 2 2 0` finished 48 games. All winners and times matched revision 121.

## Dispatching idle citizens

The [dry frontier test](../src/economy_tests.rs) uses seed 42 on a Medium inland map with high sand and few lakes. Each trial starts with five idle citizens on one side. Send three to timber, then request five for food. Only two are free. Save and reload before advancing movement and harvest for 600 steps. Each side brought home 304 timber and 160 food in separate runs. The test excludes combat and spending. Reload again and give the crew a move order. All five finish idle. A new assignment takes an explicit request.

## Founding traditions

Run `mise run simulate traditions empire 1 50 3600 2 2 0`. Each seed plays four times with computer control on both sides. Keep the map and doctrines fixed. Shared rules give neither side a tradition. In the other runs the first side takes the named tradition and the rival gets one from its doctrine.

| First side | First side won | Rival won | Still playing at one hour | Median seconds including timeouts |
| --- | ---: | ---: | ---: | ---: |
| Shared rules | 19 | 26 | 5 | 1302 |
| Woodland Clans | 17 | 29 | 4 | 1157 |
| Builders’ Guilds | 23 | 23 | 4 | 1264 |
| Town Militia | 20 | 25 | 5 | 1280 |

The first side finished Quarry guilds 118 times and Foresters 48 times. Protective drill led Siege drill 115 to 24. Some games ended before either choice. Check whether players see a reason to invest in siege before changing prices. Rival traditions also change against the shared baseline, so these results cannot isolate a single bonus.

With Shared rules, 45 of 50 Prehistoric starts ended within an hour, down from 48 in revision 122. Atomic forces appeared in 18 games, up from 10. Extending the five unfinished games to two hours left only seed 15 unresolved. All 36 Orbital starts on seeds 36 through 71 finished within an hour. Test recovery and siege pacing with human players before treating longer games as a gain.

## Delegation and recovery

On seed 42, compare a logging crew with one forward Depot against the same crew with a second store inland. Destroy the forward store while 16 timber is on the road and reload. Net timber after 600 movement and harvest steps includes construction costs. Each side produced the same figures in [the depot test](../src/economy_tests.rs).

| Map | One store | Two stores | One after raid | Two after raid |
| --- | ---: | ---: | ---: | ---: |
| Twin Fords | 247 | 222 | 55 | 94 |
| Medium dry frontier | 295 | 270 | 39 | 78 |

The second store cost 25 timber in peace and gained 39 after destruction on these two routes. This experiment isolates deliveries. Building time and the opportunity cost of pulling builders off other jobs still matter in a live match.

In `planned_and_manual_wood_crews_match_through_delivery_and_recall`, one crew assignment replaces three individual orders to the same sources. Both runs match for timber in transit and in storage up to the first pickup. After recall and reload the full load arrives, and all five citizens become idle. A separate test gives one worker a move order before recall. Only the other two stop. These are simulation order counts. A human can also box-select a group. Measure actual clicks and accidental reassignments in playtests.

## Offline challenge

Open two copies of the same build, share seed 6789 with three opponents, Iron start, Empire Building, Builders’ Guilds and swamps. Compare the serialized simulations before giving orders. Both browser sessions produced identical 14,199-byte starts. Version 1 specifies the standard starting forces. Unknown versions must leave the current setup intact. The [browser check](../scripts/test-view.cjs) also exercises a fixed-team round trip and an unsupported version.

## Orders and rival investment

On 22 December we compared the same starts with the build at `0aa7b41`. A low stone balance used to prompt Quarry guilds even after the last stone worker had switched jobs. Rivals now require an active quarrier as well as low stone and at least 250 timber. Otherwise they choose Foresters. The player still chooses either branch. Prices, damage and starting resources stayed fixed.

| Trial | Before | After |
| --- | ---: | ---: |
| Empire Building, Normal duels won within an hour | 153/168 | 157/168 |
| Median elapsed time including the hour limit | 19m 04s | 20m 00s |
| Standard, Normal duels won within an hour | 83/84 | 84/84 |
| Hard vs Relaxed, Twin Fords wins in 30 minutes | 52 vs 32 | 52 vs 32 |
| Hard vs Relaxed, Small wins in 30 minutes | 47 vs 35 | 47 vs 35 |
| Four players on Large, conquests in 30 minutes | 47/64 | 47/64 |
| Four players on Large, conquests in an hour | 62/64 | 60/64 |

The first six Medium seeds (614–619) improved from 76 to 82 Empire victories. The next four (620–623) stayed at 49 of 56. Adding 612–613 completes every ordered doctrine pairing once per opening epoch. Each doctrine played 84 times. Scholar won 49, Warden 48, Pioneer 35 and Vanguard 25. The same map always gave a doctrine the same seat. Swap seats on unchanged terrain before adjusting recruitment or combat strength.

We extended the eleven unfinished Empire duels to two hours. Six ended. Prehistoric starts 618, 622 and 623, Bronze 612 and Renaissance 622 still had both camps standing. All ten sides logged arrivals at the front and none went longer than 23 seconds without a change in the resource ledger. Check siege survival and resupply in those matches. Faster research alone cannot guarantee a decisive attack.

The truce economy test paid for all thirteen transitions, with first advances between 181 and 416 seconds. In Empire duels, 18 of 24 Copper openings deployed a fighter introduced in Copper. Every other opening did so in 24 of 24 cases. This measures availability in play. Check the six Copper exceptions with players before changing the cost of advancement.

### Repeat the comparison

Run these tasks with `age` set from 0 through 13. The default trials swap difficulty between seats. The two Normal modes keep the seats fixed.

```sh
mise run simulate:economy
for age in 0 1 2 3 4 5 6 7 8 9 10 11 12 13; do
  mise run simulate empire 612 12 3600 2 2 "$age"
  mise run simulate mirror 614 6 3600 2 2 "$age"
  mise run simulate 614 3 1800 2 0 "$age"
  mise run simulate 614 3 1800 2 1 "$age"
done
for age in 0 5 10 13; do
  mise run simulate conquest 614 4 3600 4 3 "$age"
  mise run simulate cross 620 2 1800 4 2 "$age"
done
```

All four unfinished Large matches ended between 77m 42s and 98m 54s when extended to two hours. Reproduce with a 7200-second conquest limit on seeds 614 and 616 at age 0 and seeds 614 and 617 at age 10.

Use conquest to follow all four opponents to the end. In the 128 cross trials, 75 stopped when the first seat was eliminated, 47 reached conquest and six expired. Counting every first-seat defeat as a stalemate would distort the comparison.

### Movement and tactical checks

Run `mise exec -- cargo test crowded_orders`. The original corner order sent 60 troops to 12 distinct positions. The new formation finds 60 positions, including space for twelve siege units. A blocked ramp used to reject an automatic crossing. Both banks now have tests for the second bridge, an available pontoon, an explicit lane and retaining an existing order on failure. A separate test adds a wall after departure and checks the siege unit keeps its destination.

Run `mise exec -- cargo test rival_branches` for the high-timber town without a quarrier. The old decision failed that case. The full suite also exercises private scouting reports, paid counter orders, recovering from food exhaustion, screened siege marches and opposing columns at full housing. These checks cover decisions and destinations. Human play remains necessary to assess crowding, pace and whether players can read a change of tactics.

## Swapping commanders and breaking sieges

Revision 128 compares the rules at `0897768` with the new rules. For each of 12 Medium maps in all 14 epochs we ran two Normal Empire Building duels. The second put each commander in the other camp. The terrain, workers, starting resources, difficulty and command order stayed fixed. This gives each doctrine 168 appearances. The paired games share a map and are not independent observations.

| Conquests within one hour | Original seats before | Swapped before | Original seats after | Swapped after |
| --- | ---: | ---: | ---: | ---: |
| Vanguard | 25 | 23 | 41 | 34 |
| Pioneer | 35 | 59 | 28 | 57 |
| Warden | 48 | 39 | 41 | 38 |
| Scholar | 49 | 37 | 46 | 31 |
| All | 157 | 158 | 156 | 160 |

Swapping camps helped Pioneer considerably. Vanguard struggled in both assignments. The rival code had excluded Vanguard from workforce growth in Classical through Sail and stopped at seven workers from Steam. With a secure town and at least four workers, it can now aim for eight from Classical and ten from Steam when funded and free to spend. The early attack plan, prices, sight rules and short saving window stay in place. Changing hiring alone raised Vanguard wins in the original seats from 25 to 42.

In Standard Orbital games Vanguard keeps the seven-worker target. With ten, five of the 64 Large four-player matches took longer than an hour and two still had no winner after two hours. With seven, only one ran over an hour and that one ended at 79m 57s. This is a recruitment target. The game never removes existing workers when the epoch changes.

### Long attacks

After 40 minutes, armies on Medium and Large maps can take a wider flank toward a known distant settlement. After 80 minutes they widen it again. The army still checks land and compares the detour with a direct march. A trial that reversed the flank after an hour left four paired duels unfinished at two hours, the same as keeping the flank. We kept the consistent direction.

| Test | Before | After |
| --- | ---: | ---: |
| Paired duels completed within two hours | 326/336 | 332/336 |
| Median duel length including timeouts | 19m 42s | 21m 19.5s |
| Four players, 30 minutes | 47/64 | 47/64 |
| Four players, one hour | 60/64 | 63/64 |
| Four players, two hours | 64/64 | 64/64 |

The five original stalls all ended. To count the last ten minutes of each battle we reran it with the limit set to its finishing second. The front counts distinct siege units reaching a hostile capital and how many had an escort nearby. Timber is the amount both sides bought at markets over the whole match. It excludes gathering and includes purchases for other purposes.

| Seed | Opening | End | Siege arrivals | Escorted | Timber bought |
| --- | --- | ---: | ---: | ---: | ---: |
| 612 | Bronze | 87m 32s | 6 | 6 | 896 |
| 618 | Prehistoric | 27m 33s | 7 | 7 | 32 |
| 622 | Prehistoric | 54m 22s | 4 | 4 | 96 |
| 622 | Renaissance | 57m 03s | 7 | 7 | 48 |
| 623 | Prehistoric | 58m 33s | 3 | 2 | 16 |

### Copper deployments

The earlier report counted a fighter in the epoch that introduced its design. In Copper, a Clubman therefore appeared under Prehistoric. The new `fielded_by_training_age` clock records the recruit’s epoch alongside the original `fielded` clock. All 24 factions in the original Copper starts fielded fighters within 54 seconds. Only 18 used a design introduced in Copper. All 24 also deployed Copper-trained fighters in the swapped starts. This removes the reason to force an extra recruitment step or delay advancement.

### Reproduce the runs

```sh
for age in 0 1 2 3 4 5 6 7 8 9 10 11 12 13; do
  mise run simulate empire-pairs 612 12 7200 2 2 "$age"
done
for age in 0 5 10 13; do
  mise run simulate conquest 614 4 7200 4 3 "$age"
done
mise run simulate empire 612 1 5252 2 2 2
```

Group rows by seed and opening epoch. A `doctrine_shift` of 1 indicates the swapped commanders. Count only a recorded winner within the time limit. The simulation records a winning seat, so retrieve its doctrine from the same row. The new market counter is `sides[].timber_bought`. Trial checkpoints preserve it without changing the player save format.

### Fresh maps

For a separate check, run `mise run simulate empire 624 12 7200 2 2 0` with opening indices 0, 2, 6, 10 and 13, then `mise run simulate conquest 624 2 7200 4 3 0` with indices 0 and 13. These runs use the original assignments.

On those 60 duels, Vanguard won 13 within an hour, up from nine. Overall completions fell from 57 to 53 at one hour and from 59 to 57 at two hours. The three remaining games started in Prehistoric on seeds 627, 628 and 634. Four-player completions rose from 13 to 15 of 16 at one hour and from 15 to 16 at two hours. These results support the workforce change and the four-player adjustment. The effect on duel duration varies by map. Keep fresh maps in the next comparison.

Swapping commanders on those three Prehistoric maps ended seed 628 at 26m 29s and seed 634 at 22m 20s. Seed 627 lasted two hours both ways. In its swapped run, Vanguard bought 2,560 timber across the match. In the last ten minutes neither army brought a siege unit to the opposing capital, though nine other fighters arrived. Track where engines are lost between recruitment and arrival before raising resource budgets.

## Where the siege engines went

Revision 129 follows the two Empire Building games on Medium seed 627. The earlier build at `d8193d7` produced 263 observable land siege units in the two games combined. A temporary trace followed each ID once a second from first observation, including time inside the home perimeter. Combat killed 230 before their first arrival at a hostile capital. Of these, 92 were last seen between 500 and 1,000 distance units from the opposing camp. The bottleneck was getting engines through enemy fire. Both armies were already spending on replacements.

The permanent trial report now counts unique land engines seen (`marches.observed`), those ever seen beyond the home perimeter (`departed`) and observed combat losses before that point (`lost_before_departure`). The existing `causes.combat` counts losses after departure and before first arrival. Transport, expeditions and elimination have separate counters. An arrival means reaching the capital perimeter, even if the engine never fires. A later death does not undo an arrival.

After an hour in Empire Building, a long march toward a known settlement now turns inward 72% of the way along the line between the camps. Previously it turned halfway. The widest lateral offset drops from 36% to 32% after 80 minutes to keep the longer flank within the route budget. The army still needs a legal route. Standard games keep their previous approach.

| Seed 627 after the change | Observed | Left home | Lost before departure | Lost in combat en route | Arrived |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pioneer, original | 45 | 38 | 7 | 36 | 1 |
| Vanguard, original | 56 | 55 | 1 | 42 | 13 |
| Vanguard, swapped | 56 | 53 | 3 | 50 | 1 |
| Pioneer, swapped | 57 | 57 | 0 | 51 | 6 |

Pioneer won the original game in 79m 44s. The swapped duel still ran two hours. Across 28 Empire duels that had lasted longer than an hour, 23 finished within two hours, up from 20. These were the long games in the paired 612–623 series, the original 624–635 checks and the swapped seed 627 replay. Four former timeouts ended. Bronze seed 620 in the original seats went from 71m 12s to a timeout. Larger reinforcement waves introduced several additional stalls, so we kept the usual launch cadence.

For a separate check, seeds 636–647 in Prehistoric and Bronze gave 48 starts across both assignments. Completions rose from 45 to 46. The original Prehistoric 638 game finished in 111m 06s. Swapped Bronze starts 640 and 643 still timed out. Some victories took longer. These counts measure completion, not player enjoyment.

```sh
mise run simulate empire-pairs 627 1 7200 2 2 0
mise run simulate empire-pairs 620 1 7200 2 2 2
mise run simulate empire-pairs 636 12 7200 2 2 0
mise run simulate empire-pairs 636 12 7200 2 2 2
```

## Civilization combinations

Start both computer players in Steam with Normal difficulty. Run each of the
81 combinations of founding tradition, Iron charter, Feudal landmark and Steam
reform twice per seed, once in each seat. The trial supplies both players with
16 ore at time zero so Mines is a legal choice. This removes the cost of
unlocking Mines from the comparison. Normal games still require ore receipts.

```sh
mise run simulate civilizations mirror 42 3 900 2 0 8
mise run simulate civilizations mirror 42 3 900 2 1 8
mise run simulate rivals mirror 42 3 900 2 0 8
mise run simulate rivals mirror 42 3 900 2 1 8
```

Each invocation prints 486 JSON lines. Read `build` and `opponent` as four
zero-based choice indices in milestone order. In the first two runs the
opponent always chooses Woodland Clans, Granaries, transport and Night shifts.
In the other two, rotate the four indices one place right, add the seed to
each, and reduce modulo three. Each combination therefore meets all three
alternatives for each milestone over three seeds. The map and doctrines stay
fixed across the seat swap. Count a win when `winner` equals `seat`, and
report games still running at 900 seconds separately.

| Map | Opponent | Wins | Losses | Timeouts | Replay checks |
|---|---|---:|---:|---:|---:|
| Twin Fords | Fixed | 211 | 275 | 0 | 2,481 |
| Small inland | Fixed | 134 | 348 | 4 | 3,027 |
| Twin Fords | Varied | 245 | 240 | 1 | 2,490 |
| Small inland | Varied | 222 | 264 | 0 | 3,020 |

The fixed combination performed especially well inland. With varied opponents
the map still changed which choices did well. Each entry below counts wins
in 162 games for the tested seat, pooling the other three decisions.

| Decision | Options in index order | Twin Fords | Small inland |
|---|---|---|---|
| Founding | Woodland, Builders, Militia | 68 / 91 / 86 | 75 / 76 / 71 |
| Iron | Granaries, Timber yards, Mines | 92 / 74 / 79 | 82 / 71 / 69 |
| Feudal | Transport, Masons, Beacon | 80 / 76 / 89 | 82 / 77 / 63 |
| Steam | Night shifts, Telegraph, Reclaimed timber | 74 / 83 / 88 | 83 / 68 / 71 |

Transport means Harbor guild on Twin Fords and Relay house inland. Computer
commanders use the Beacon only when threatened with eligible defenders at
home. In the varied inland run, 37 of 162 Beacon players never activated it.
Of those, 29 had no recorded hit on the founding settlement. Compare more
inland seeds and defensive orders before tuning armor. The four decisions
are correlated with the opponent's choices and each build sees only three
seeds. These trials cover combinations, not every possible opponent pairing
or the experience of advancing from Prehistoric.

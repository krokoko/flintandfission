# Flint & Fission development roadmap

**Revision 136 · 23 December 2026** · [Design research](rts-research.md) · [Play locally](../README.md)

Build an isometric RTS that runs offline on macOS. One human faces one to three computer opponents. The land, work people do and discoveries a player funds should give each civilization a distinct future. M10 adds browser distribution and optional online multiplayer. Single-player stays playable without an account or cloud service. Campaigns remain outside this plan.

**Phone controls · beta.** Compact touch screens have a separate command bar, pinch zoom and touch orders. Check small-screen readability, heat, audio and long matches on physical iOS and Android devices before calling phone support stable.

**Next delivery · M5–M6.** Follow the [Flint & Fission design priorities and match evidence](flint-and-fission-design-priorities.md) before expanding the catalog. This sequence takes precedence over open milestone order.

- [x] [Compare the same 50 maps](experiments.md#long-marches-and-the-thirteen-transitions), trace early defeats, and test scouting, command overrides and bridge movement at full housing in two 65-population towns.
- [x] Choose the final epoch for all factions, including single-epoch battles. Preserve the limit on retry and resume. [Skirmish rules](../src/rules.rs)
- [x] Offer Standard and Empire Building with independent victory and epoch choices. [Compare fighter deployment and match length](experiments.md#empire-building) on paired maps and fresh seeds.
- [x] Compare regrouping, passing escorts and consistent flanking on seed 42. Keep the flank for late Empire Building expeditions.
- [x] Give Orbital armies [a way through established defenses](experiments.md#breaking-an-orbital-siege). Conquests within an hour rose from 7 to 35 across 36 Orbital starts.
- [x] Investigate [the long siege on seed 46](experiments.md#the-last-orbital-siege). Let established armies save timber for one Mass driver while timber deliveries continue.
- [x] Fit walls to existing towers and gates, mark blocked sections and check the joins in the siege scene.
- [x] Offer three founding traditions with economic or military tradeoffs. Keep Shared rules as the default.
- [x] Add Iron charters, Feudal landmarks, Steam reforms and civilization history. [Test all 81 combinations](experiments.md#civilization-combinations) in both seats.
- [x] Add two optional research decisions in Iron and Feudal. [Compare choices on 50 maps](experiments.md#founding-traditions).
- [x] Let players delegate local defense and let rivals respond to visible forces and exposed workers.
- [x] P1 · [Compare river and dry routes](experiments.md#delegation-and-recovery). Preview a crew near a chosen store, enforce a food floor on dispatch and recall without interrupting newer orders.
- [x] P1 · Name a group, guard a crossing within a fixed radius and recall members still on watch.
- [x] Match the sun, moon, dawn mist and shadows to the solar power clock. Show time to the next change on hover.
- [x] P2 · Offer a timed safe-passage agreement with consequences for breaking it. [Share an offline opening](experiments.md#offline-challenge) and validate it before changing setup.
- [x] [Compare all 14 openings and every ordered doctrine pairing](experiments.md#orders-and-rival-investment). Test blocked ramps, a wall built during a march and 60 troops gathering at a corner.
- [x] [Replay the five prolonged sieges](experiments.md#long-attacks) and measure siege arrivals, escorts and market purchases. All five ended. Four-player conquests within an hour rose from 60 to 63 of 64.
- [x] [Swap commanders between camps](experiments.md#swapping-commanders-and-breaking-sieges). Vanguard won 75 of 168 appearances within an hour, up from 48. Keep the smaller workforce target in Standard Orbital games.
- [x] [Check Copper recruitment](experiments.md#copper-deployments). All 48 factions across the paired starts deployed fighters trained in Copper. Track each design’s first epoch separately.
- [x] [Trace land siege losses](experiments.md#where-the-siege-engines-went). Moving the turn closer to the enemy ended the original seed 627 duel at 79m 44s. The swapped game lasted two hours.
- [ ] Compare combat near the approaches on Prehistoric 627 with commanders swapped and Bronze 620 in the original seats. Check which defenders stop the escorts before changing weapons.
- [ ] Compare clicks, missed deliveries and unwanted reassignments in human play. Check whether a pact offers enough time to move a convoy without making a siege too easy to evade.
- [ ] Play both sides of a defended crossing. Check whether players understand the tradeoffs, can redirect guards and can recognize a rival changing tactics. Compare more opponents before tuning traditions.
- [ ] Test defending against a Mass driver with a human player. Verify recovery after a raid and a midgame save with human players before changing advancement costs.
- [x] Audit [all thirteen transitions](experiments.md#did-each-new-age-get-used) and compare a riverside Depot against adding inland backup storage under attack.
- [x] Test [a staffed inland economy](experiments.md#dispatching-idle-citizens) and add one-time orders for up to five idle citizens with manual override.

**Original playable target — M1 through M3.** Keep the two-player map small enough to test the whole loop. Harvest timber, build a workshop, choose between funding a study and raising troops, then turn the result into a working building before the rival attacks. For the first experiment use food and timber, one workshop and the first two flood-study outcomes. Add the remaining catalog entries in follow-up passes. Exercise new systems with all four factions before marking them complete.

**Beyond research.** [The living world](living-world.md) adds 30 event scenarios and 20 role entries. Start with the river experiment alongside the funded flood study. [The reading guide](evolution-research.md) connects the design to studies of collective decisions.

**Visual redesign · Revision 107.** The non-naval artwork is approved. Use the [player handbook](flint-and-fission.html) for comparisons and `mise run art:readability` to check town selection and camera controls.

## Tracking progress

See [epoch research, proposed units and buildings, and heroes](epochs-and-heroes.md) for examples and acceptance tests.

Checked items describe the playable build. Open items are proposals in delivery order. Milestone numbers are stable references. When closing a task, check the box in the implementation commit, add a test or playable example, and update the revision history. Leave partial features open.

### M0 · Playable baseline

- [x] Show version, build number and source revision on the landing menu. [Offline builder](../scripts/play.py) and [browser checks](../scripts/test-view.cjs)
- [x] Launch a self-contained browser game and a terminal skirmish from mise. Start, pause, resume, retry and change speed, camera settings and illustrated controls. [Browser checks](../scripts/test-view.cjs)
- [x] Generate a larger seeded Twin Fords map with mirrored forests and supplies. Retry and resume preserve the layout. [Map generator](../src/map.rs)
- [x] Select mixed groups with Shift-drag, left-drag to pan and let idle fighters intercept nearby enemies. [Browser checks](../scripts/test-view.cjs)
- [x] Switch between 1×, 2× and 4× beside Pause and synchronize the choice with Gameplay settings.
- [x] Navigate by arrow keys, edge scrolling, middle-drag and minimap dragging. Set camera speed or disable edge scrolling under Gameplay. [Large-map checks](../scripts/test-view.cjs)
- [x] Pan and zoom an isometric battlefield, navigate by minimap, inspect units and issue individual or formation orders across two crossings. [Movement](../src/field.rs) and [navigation](../src/navigation.rs)
- [x] Start each faction with one Settlement, five Citizens and no military. Gather food and timber, build with several Citizens and reassign them mid-construction. [Simulation tests](../src/tests.rs)
- [x] Build Settlements, Houses, Barracks, Towers, Temples and Farms. Train Citizens, Canine Scouts, Clubmen, Rock Throwers, Priests and Prophets from completed buildings. [Building rules](../src/settlement.rs)
- [x] Gather finite supplies, carry loads to friendly settlements and build on either bank. [Harvesting](../src/harvest.rs)
- [x] Fight a rival that gathers, builds and recruits under the same rules. [Opponent](../src/opponent.rs)
- [x] Advance each faction on a paid timer, preserve progress on reload and restyle all 19 buildings by epoch. [Progression](../src/settlement.rs)
- [x] Configure mountains, coasts, connected islands, forests, sand and lakes in New game. [Map generation](../src/map.rs)
- [x] Replace timed evolution prompts with deliberate Settlement, Town Center and Capitol progression and paid Copper and Bronze Age advances. [Opening guide](../README.md)
- [x] Autosave every minute of active play and on menu or visibility changes. Keep separate battles, load named saves, migrate old saves and retire finished autosaves. [Storage](../ui/saves.js) and [snapshot tests](../src/persistence.rs)
- [x] Run Rust, coverage, Chromium and MutationHQ through [mise](../mise.toml). Hosted runs depend on GitHub Actions account availability.

## M1 · Workers and a physical economy

- [x] Keep home, occupation, employer, craft affiliation and faction separate. Record lifetime deliveries, the last eight events and relocation after home loss. Select one Citizen and open **Citizen record**. [Citizen records](../src/citizens.rs) and [tests](../src/skirmish_tests.rs)
- [x] Preserve faction, citizen, building and deposit identity on reload. Import prior skirmishes on Twin Fords. [Persistence](../src/persistence.rs)
- [x] Give orders stable IDs. Extend free-for-all hostility checks to support changing diplomacy.
- [x] Show aggregate pending deliveries and income rates. Depleted nodes trigger a nearby search or an idle alert.
- [x] Reserve population and materials for queued recruits. Workers have health and the rival can replace lost Citizens. [Simulation tests](../src/tests.rs)
- [x] Provide an idle-worker shortcut and a return-to-previous-job order.
- [x] Give workers a shelter order. Ensure a player can recover after losing the last worker.
- [x] Add stone for fortifications, ore for equipment and coin for specialist labor and research. Introduce miners, quarry workers and market exchange as those uses arrive. Keep an accessible basic defense when ore is denied.
- [x] Show buildings as squares and moving units as dots in faction colors at every map scale. [Browser checks](../scripts/test-view.cjs)

[Economy](../src/economy.rs) · [Workforce](../src/workforce.rs) · [Diplomacy API](../src/relations.rs) · [Save and balance decisions](decisions/005-physical-economy.md)

**Exit test passed.** [Automated scenarios](../src/economy_tests.rs) cover Classic and Medium for both sides. On two test maps, place a starting depot at different distances from a forest. Move the depot closer to the forest and observe more delivered timber over the same interval. Redirect a loaded worker, reload the match and verify the cargo is credited exactly once. Run the same test for a rival.

## M2 · Construction, production and engineering

- [x] Add a cancellation refund preview for paid foundations and tune diminishing returns for extra builders.
- [x] Show health on hover, Tower attack range on selection, and production time and queue at each producer. Retain progress across reloads. [Browser checks](../scripts/test-view.cjs)
- [x] Resolve sustained combat against troops, Citizens and buildings. Show selected unit HP, defense and attack. [Combat](../src/combat.rs)
- [x] Upgrade individual walls through all 14 epochs. Preserve durability and sensors when carving gates. See the [upgrade table](../README.md).
- [x] Show research levels through equipment, team-coloured details and rank bars across the original 35 researchable units.
- [x] Drag connected Walls in eight directions, extend existing lines and convert a completed section into a friendly Gate. [Construction rules](decisions/011-walls.md)
- [x] Confirm demolition of completed player structures while protecting the founding Settlement.
- [x] Add repairs, configurable rally destinations and a preview of reserved resources across all producers.
- [x] Ship the core buildings in the catalog below. Train engineers in the workshop. Builders handle ordinary construction and repairs. Engineers install machinery, retrofit existing sites, deploy siege equipment and repair crossings.
- [x] Cancel construction, retrofits, retraining, unit studies and epoch advancement with a live partial refund.
- [x] Centralize Units, Medical and Equipment alongside existing projects in [Research](skirmish.md#research-and-discoveries). Gate advanced levels on upgraded producers and a Research Academy.
- [x] Expand the [Infirmary](skirmish.md#hospitals-and-air-rescue) into five tiers with four studies, interceptable Medic flights and visible treatment ranges.
- [x] Align all fourteen guide chapters with [historical reference periods](epoch-history.md), period studies and building gates. Review hide camps and early equipment in Streets and Companies.
- [x] Add [prehistoric hunting and preservation](skirmish.md#feeding-a-prehistoric-camp), packable Food Caches and the transition from hide shelters to a permanent town.
- [x] Add [seasonal grazing and farming](skirmish.md#following-the-food-seasons). Hunters follow migrating herds, berry loads vary by season and the Teaching Hearth offers seed saving and goat herding.
- [x] Deepen [prehistoric hunting](skirmish.md#feeding-a-prehistoric-camp) with parties, escorts, winter wolves and flint tools. Permanent towns protect local hunts and improve spring planting at the cost of cache mobility.
- [x] Make [wildlife react to hunters](skirmish.md#following-the-food-seasons). Deer flee along open grazing trails, winter wolves drive unguarded herds and Citizens follow through the spear strike, field dressing and delivery.
- [x] Show [prehistoric camp life](skirmish.md#feeding-a-prehistoric-camp) with hide shelters, a tended communal hearth, baskets and timber tied to reserves, smoking racks after Firekeeping and thatched homes after upgrades.
- [x] Compare [mirrored food openings](epoch-history.md#mirrored-opening-review) for berries, hunting parties and early preservation. Correct the approach routes and retain existing yields.
- [x] Animate [early crafts](skirmish.md#from-stone-tools-to-bronze-casting) from hide preparation, knapping and shaft shaping through Copper toolmaking and Bronze casting. Verify workshop research, town upgrades and reloads across the first three ages.
- [x] Distinguish [Copper and Bronze districts](realistic-art-strategy.md#copper-and-bronze-districts) by their roofs, entrances and working yards. Compare both barracks specializations and check animated equipment with reduced motion.
- [x] Carry the [Iron and Classical building pass](realistic-art-strategy.md#iron-and-classical-districts) through civic, military, religious and economic yards. Compare Town Centers and Capitols at close and field zoom across four ages.
- [x] Extend the [Feudal keep and workshop](realistic-art-strategy.md#feudal-districts) through upgrades. Match nearby buildings with slate, timber framing, fieldstone, shield racks and working winches.
- [x] Give [Renaissance and Age of Sail districts](realistic-art-strategy.md#renaissance-and-age-of-sail-districts) distinct civic courts, homes, workshops and arsenals. Review the Marine Yard and Shipyard together at the riverbank.
- [x] Model [Steam Age districts](realistic-art-strategy.md#steam-age-districts) with brick mills, glazed roof vents and iron cranes. Check the linked flywheel and piston, steam release and coal smoke during normal operation and shutdown.
- [x] Compare [Industrial and Motor districts](realistic-art-strategy.md#industrial-and-motor-districts) with Steam Works. Check presses, service lifts, tracked chassis and travelling cranes at field zoom and during shutdown.
- [x] Review [Atomic and Information districts](realistic-art-strategy.md#atomic-and-information-districts) at close and field zoom. Compare radar stations, research facilities and robotics upgrades and check equipment through a full cycle.
- [x] Complete the [Orbital district and civic progression review](realistic-art-strategy.md#orbital-district-and-civic-progression). Compare 14 epochs on the same ground, all four launch facility stages and the transition to the Garden Arcology.
- [x] Review [defensive architecture and the building catalog](realistic-art-strategy.md#defensive-architecture-and-building-catalog). Separate tower frames from installed equipment and compare all 54 base buildings at Orbital.
- [x] Check [building evolution after the last upgrade](realistic-art-strategy.md#defensive-architecture-and-building-catalog) across adjacent epochs. Compare the Military Academy and Imperial Stud from Classical through Orbital.
- [x] Add the [Research Center](skirmish.md#unit-research-and-cancellation), four levels for 37 combat types and a research requirement for each of 13 advances.
- [x] Build a [School and University](skirmish.md#universities-technology-and-humanities), then upgrade to a Polytechnic and Institute of Advanced Studies. Require an operating campus for medicine, fission and advanced military studies.
- [x] Research AI, Robotics and Programmable matter. Train Kestrel sentries and Argent Weavers. Let computer rivals develop campuses and machines.
- [x] Research Philosophy and Civic oversight to reduce machine shutdowns. Let Public arts increase housing capacity.
- [ ] Explore a choice between human authorization and autonomous defense. Give citizens a public audit after a failure, let engineers isolate affected districts and offer recovery through manual operation. Keep machine secession a separate late-game consequence.
- [x] Show progress and completion percentage on active building and epoch upgrade cards.
- [x] Show lower-bar details for units, groups, buildings and orders, including recruitment level, before-and-after stats and live advancement requirements. [Command cards](../ui/cards.js)
- [x] Implement upgrades on the same building ID. Preview downtime, changed footprint, retained jobs and new capabilities. Preserve damage percentage, ownership, selection and valid rally orders. Pause incompatible jobs for a refund decision.
- [x] Make the rival build, repair, prioritize scarce resources and recover from a destroyed producer. Expose costs and legal actions to both clients from Rust.

[Building lifecycle](decisions/006-building-lifecycle.md) · [Playable upgrades and controls](skirmish.md#building-upgrades-and-engineering)

**Exit test passed.** [Simulation scenarios](../src/engineering_tests.rs) and [graphical checks](../scripts/test-view.cjs). A blocked work site spends nothing. Cancel a partially built workshop, rebuild it and train an engineer. Destroy a queued producer and verify its population reservations clear exactly once.

### Building catalog

M1 and M2 base buildings are playable. The last column lists possible evolutions, including future designs. Current upgrades cost resources and time. M3 adds discovery requirements.

| Stage | Building | Base capability | Possible evolution |
| --- | --- | --- | --- |
| M1 | Settlement | Train citizens and scouts | Civic hall for larger projects or fortified refuge |
| M1 | Farm | 240 food per field with assigned farmers | Irrigated fields or seed nursery |
| M1 | Depot | Shorten deliveries, redistribute cargo | River mill or freight yard |
| M2 | Homes | Raise population capacity | Dense housing or protected quarters |
| M2 | Constructed quarry and mine extensions to M1 deposits | Employ specialist workers at deposits | Stoneworks or ore refinery |
| M1 | Market | Exchange surplus, earn coin | Caravan yard or river exchange |
| M2 | Barracks | Train guards and ranged troops | Shield school or marksmen's lodge |
| M2 | Workshop | Train engineers and fabricate equipment | Foundry or hydraulic works |
| M2 | Watchpost, wall and gate | Observe, restrict passage and protect routes | Signal tower or reinforced bastion |
| M2 | Fishery, gauge, settling pond and assembly hall | Food, monitoring, cleanup and population | Fish pens, beacon gauge, filter beds and council hall |
| M3 | Study hall | Fund investigations and staff scholars | Field observatory or materials laboratory |
| M4 | Drill Yard | Train Guards, Bow Crews, Raiders and Medics | Retrain veteran Clubmen and upgrade to Military Academy |
| M4 | Infirmary | Recover wounded troops and workers | Hospital → Medical Center → Air Rescue Hospital → Regenerative Institute |
| M6 | Dock | Ferry goods and troops | Shipyard or floating warehouse |

## M3 · Funded discoveries and divergent futures

- [x] Add [House and Temple annexes](skirmish.md#running-parallel-projects), temporary Pathfinder and Scholar occupations and optional Stoneworking. Keep workshop research available to every faction. [Opening choices](epochs-and-heroes.md#a-first-set-of-choices)

- [x] Ship the [spring flood study](skirmish.md#research-and-discoveries) at the Workshop alongside age advancement. Each faction pays from its own economy. Rivals can research and adopt independently.
- [x] Keep baseline orders available across all branches. Run Workshop and Hall projects independently with [replacement staffing and reconstruction](../src/academy_tests.rs).
- [x] Show evidence, costs, time, staffing and the training tradeoff. Pay once, pause on staff loss, reassign, cancel with a visible refund and resume saved progress.
- [x] Commit two seeded findings on first funding. Reveal them on completion, bank the pair or adopt one permanently. Keep the declined option in the journal.
- [x] Apply bounded bonuses to food loads, Gate movement or local ore loads. [Simulation tests](../src/research_tests.rs) cover the branches and rival economies.
- [x] Require a real delivery or movement under the adopted finding to unlock paid research for one Seed garden, Relay gate or Precision works. Show missing conditions in the Hall.
- [x] Offer a [local advisor](../ui/advisor.js) for mixed disciplines. Validate the [four-point budget](../src/proposal.rs) and host, persist the first proposal and use seeded rules on timeout or invalid output.
- [x] Verify [free-for-all attacks](../src/skirmish_tests.rs) in a four-faction match without player orders. Rivals select hostile camps and can eliminate one another.

### Worked example · The spring flood study

The playable study uses completed deliveries. Modular Spans enables Gate deliveries and temporary crossings on Twin Fords. The following table explores extensions to those rules. A later project could add a coin cost and compete with military spending. Nearby farms, repeated crossing delays and surveyed riverbanks contribute evidence. The player sees the evidence before paying. These are example paths, not fixed national technology trees.

| Evidence and finding | Immediate decision | Later opportunity | Cost or counterplay |
| --- | --- | --- | --- |
| Many farm deliveries favor controlled irrigation | Retrofit a farm into irrigated fields | Reliable harvests qualify the settlement for seed conservation | More food depends on a vulnerable pump |
| Delayed crossings favor modular spans | Train engineers to install temporary crossings | Successful crossings enable mobile bridge workshops | Crews and materials are exposed during assembly |
| Ore deliveries plus a working mill favor water-powered tools | Convert a workshop into hydraulic works | Lower fabrication time unlocks precision equipment studies | The workshop must operate near water and gives up the foundry specialization |

A first study offers two viable options. The third example needs knowledge from more than one field. If the player lacks a river or ore, agriculture and land logistics must still offer useful alternatives.

### Research safeguards

- [x] Keep a finite set of discoveries, mutually exclusive choices, typed prerequisites and bounded effects. Reject impossible saves and duplicate offers. A proposal cannot introduce a new building, graph edge or executable rule.
- [x] Cap completed deliveries at 240 per resource. Always offer two flood findings even without ore. Retain two unconditional disciplines alongside the mixed proposal.
- [x] Count a completed Pathfinder survey and damage dealt to a friendly building once each before first Hall funding. [Evidence tests](../src/academy_tests.rs) cover commitment and reload.
- [x] Isolate the research draw from other random streams. Persist evidence, offers, choice and state with the rules version that defines cost and duration.
- [x] Compare [matched starts](../src/research_tests.rs), alternate choices, saved progress, actual loads and movement with and without the relevant infrastructure.
- [x] Run [288 paired economy trials](m3-balance.md) across 48 seeds per profile. Irrigation retained a lead, including on timber-scarce maps.
- [x] Add [portable workshops and shared decks](../src/pontoon_tests.rs) to Twin Fords. Preserve investment, bank access, retirement and midstream movement across saves.
- [x] Support [paused godmode input](skirmish.md#developer-cheat) with confirmation before activating player-only unlimited resources on resume. [Browser coverage](../scripts/test-view.cjs)

**Exit test.** Play two matches on the same map. In one, protect a food network. In the other, move troops across an engineered crossing. A player should be able to explain each outcome from the journal and identify a counter to the rival's choice.

## M4 · A readable battlefield

- [x] Compare [576 economy trials and 288 openings](m3-balance.md) across visibility modes. Check raid targets and surviving armies at timeout.
- [x] Test delivery-route tower placement and escorts. Trace failed bridge assaults in Twin Fords timeouts.

- [x] Join friendly Towers to Walls in eight directions and prevent passage at the seams. [Placement and training rules](decisions/013-bronze.md)
- [x] Prototype a Bronze Drill Yard, Shield Guards and mobile Ram Crews. Allow paid veteran retraining while preserving service history. Test a gate attack with a flanking defense.
- [x] Record rescues and defenses by person and event. Surface [hero candidates](epochs-and-heroes.md#heroes) in the unit panel and link their achievements to the map. Respect scouting limits.

- [x] Add [Unexplored and Fully revealed](decisions/012-exploration.md) skirmishes, shared player sight on both maps, longer scout sight, saved discoveries and last-seen reports. Filter inspection and use movement orders in the dark.
- [x] Give each rival [independent scouting memory](../src/scouting.rs), paid scouts and sight-based raid orders. Limit pressure estimates to visible units and gathering to known deposits.
- [x] Test visibility at the edge of automatic targeting, path previews and patrol orders.
- [x] Introduce guards, bow crews, fast raiders, siege crews and medics. Give each a silhouette, speed, range, attack interval, preferred targets and weakness. Start with guards screening raiders, raiders flanking ranged troops and siege crews threatening fortified positions.
- [x] Add attack-move, patrol, hold, escort, retreat, numbered groups and queued waypoints. Keep civilian assignments separate from army selection. Show damage sources and the reason an order failed.
- [x] Add local spacing, bridge queues, gate permissions, dynamic rerouting and a stuck-unit recovery rule. Test simultaneous traffic in both directions and a crossing lost mid-route.

**Exit test passed.** [Orders and movement rules](decisions/014-field-orders.md) · [Scenarios](../src/bronze_tests.rs)

An escorted siege crew can breach a defended gate, a flanking raid can interrupt the attack and scouts cannot reveal unseen enemy production.

## Before M5 · Epochs and presentation

- [x] Add [eleven later epochs](skirmish.md#playing-the-later-epochs), 22 land recruits, eleven upgradable producers and the Coppice. Allow equal starts at any epoch.
- [x] Build the [Hall of Heroes](skirmish.md#hall-of-heroes) with 28 recruits across 14 epochs, regular combat, Battle Cry, Insight, mana recharge, rival orders and persistent training. [Tests](../src/heroes_tests.rs)
- [x] Connect the epoch guide to simulation costs, prerequisites, production and saves.
- [x] Introduce the [field journal design system](design-system.md), categorized commands, new title artwork and a fixed-camera WebGL battlefield with relief, animated models and period materials.
- [x] Consolidate construction controls into one dropdown. Texture ground, masonry and roofs, add footprint shadows and refine animation for Citizens, mounts and siege equipment.
- [ ] Run the remaining human design tasks and balance long matches. Defer native Mac profiling until the performance review.
- [x] Improve historical models, textures, locomotion and siege crews.
- [x] Add [Naval Docks and Airports](skirmish.md#ships-and-aircraft), two producer upgrades, five combat vehicles, connected waterways, flight, interception and rival orders.
- [x] Keep fixed-wing aircraft on patrol, track fuel and divert to operating airports or moving aircraft carriers. Resume missions after refueling.
- [x] Upgrade individual towers through nine weapon tiers with damage, range and durability previews.
- [x] Show weapon-specific volleys, impacts and reduced-motion effects. Modernize ships and aircraft across epochs.
- [x] Reserve population for mounts and crews during recruitment. Upgrade housing from Longhouse to Garden Arcology.
- [x] Upgrade Watchposts and Launch Complexes through Orbital Sentinel and Nuclear Missile Silo. Target a strike anywhere with a shared warning.
- [x] Expand docks and airfields with passenger and freight transport, Destroyers and Gunships. Save cargo and passengers in transit.

### Visual art · Twin Fords

Track the playable scene here. The [art strategy](realistic-art-strategy.md) records the visual references, production decisions and comparison views. Review each pass at normal speed and close zoom before expanding it to more epochs.

- [x] Animate the Feudal Citizen through travel, gathering, tool use and delivery. Inspect a complete work cycle with `mise run art:timber`.
- [x] Detail Feudal homes, the hall and workshop. Connect entrances with worn paths and add household props, vegetation, rock and terrain materials.
- [x] Couple daylight, cloud shadows, chimney smoke and window lighting to the scene. Let weather affect exposed surfaces, foliage and water while respecting reduced motion and fog of war.
- [x] Model both permanent crossings with timber decks, rails and supports. Check moving water, dry footing and a Citizen walking across each bridge with `mise run art:terrain`.
- [x] Build temporary pontoons from either bank, carry units until the crossing clears and show removal. Check ownership, hidden spans and reduced motion with `mise run art:terrain`.
- [x] Model the Prehistoric settlement and first home. Check the first berry delivery and the path between buildings with `mise run art:work`.
- [x] Animate Clubman attacks and Rock Thrower releases beside a Citizen. Review the staged volley with `mise run art:work`.
- [x] Show each quarter of remaining timber, berries, stone, iron and gold. Check farm rows and fishing supplies as they run down.
- [x] Animate the Ram Crew, Trebuchet, Bombard, Steam mortar and Howitzer beside infantry. Compare wheel travel, release and recovery with `mise run art:siege`.
- [x] Rework meteorite entry, impact and cooling. Keep the public warning ring legible and terrain hidden under fog of war.
- [x] Review flood, ice and drought surfaces. Check fog of war separately from drifting weather fog.
- [x] Stage building damage at 75%, 50%, 25% and zero HP, reverse it during repairs and show broken foundations after collapse.
- [x] Align visible strikes with hit reactions, falls and debris. Dress infantry and animate mounted units from distance traveled.
- [x] Review settlement materials across epochs, market and farm details, autumn foliage, snow cover and low sunlight with `mise run art:battle`.
- [x] Review close combat in a crowded skirmish. Compare weapon reach, mounted turns and overlapping casualties at field and inspection zoom.
- [x] Review mixed infantry and siege fighting on a narrow crossing. Check changing elevation, partial sight and unit readability at both zooms.
- [x] Compare epoch materials, military yards, troop equipment, vehicles and ships in the four staged galleries in `mise run art:front`.
- [x] Fit the Citizen animation rig to the Shield Guard and Bow Crew. Compare grip, shield clearance and contact timing in the Drill and crossing replays.
- [x] Separate the Stable and Barracks with open stalls, a fenced yard, a longer drill hall and a spear rack.
- [x] Give the School, research facilities and Hall of Heroes distinct silhouettes. Check both intact and damaged models at field zoom.
- [x] Rig the Swordsman and Pikeman. Compare the cut and two-handed thrust in Ranks and the crowded field replay.
- [x] Fit the Lancer and Mounted Archer to the shared armature. Check saddle, rein and stirrup contact through the turn in Riders.
- [x] Rework the Infirmary and Drill Yard. Compare entrances, treatment areas and exercise equipment at full and partial health.
- [x] Extend the seated poses to the Dragoon and mounted heroes. Check weapon clearance, recoil, reins and rank markings through turns.
- [x] Rig the Medic’s treatment and the Raider’s attack. Check hand contact, stance and recovery at both zooms.
- [x] Fit the Crossbowman and Arquebusier to the infantry rig. Check stock placement, bolt release and reload timing.
- [x] Fit the Marine and Rifleman to the stock poses. Compare firing cadence, smoke, uniforms and field silhouettes.
- [x] Rig the Gunner and Ranger. Match the recoil of each burst to the visible shots and compare their silhouettes at field zoom.
- [x] Give the Exosuit articulated armour and a powered melee strike. Check joint clearance, foot contact and reach.
- [x] Fit all 28 heroes to infantry and mounted poses. Compare equipment, attacks and reloads in Muster and Escort.
- [x] Give the Priest and Prophet distinct silhouettes and action poses. Compare both with the Medic in Vigil and Procession.
- [x] Fit the Engineer with work clothes and tools for bridge work, repairs and retrofits. Check Bridge repair in `mise run art:work`.
- [x] Extend Citizen work poses to all 14 epochs. Compare Citizens and Engineers in Workwear with `mise run art:work`.
- [x] Animate the Canine Scout. Compare paw contact, turns and harness fit in Scout and Trail with `mise run art:front`.
- [x] Rebuild the Kestrel sentry and Argent Weaver. Review foot placement, laser fire, repairs and weapons lockouts in Robotics and Range.
- [x] Refit the Scout car and Recon rover. Review bridge suspension, tire rotation and turret tracking in Motor and Convoy.
- [x] Rebuild the Medium tank and Railgun carrier. Review track travel, road wheels and recoil in Tracks and Column.
- [x] Refit the Rocket battery and Mass driver. Compare deployment, release, recoil and recovery in Launch and Salvo with `mise run art:front`.
- [x] Review all fourteen epochs with matched worker and building views, hero pairs and specialist studies. Regenerate the two epoch sheets with `mise run art:work`.
- [ ] Review representative scenes in Safari, Firefox and Chromium on integrated graphics. Record initial download size and frame pacing before broadening the asset set.

### Research and visible progress

Follow the [research plan for all 14 epochs](research-progression.md). Compare the current build in the [player handbook](flint-and-fission.html). The first pass covers early crafts and two optional unlocks.

- [x] Keep the initial Stone hafting tutorial. Require Alloying alongside Rock Thrower Level 2 for Bronze, then Charcoal burning alongside Shield Guard Level 2 for Iron. Check both funding orders and rival progression in [research tests](../src/unit_research_tests.rs).
- [x] Add optional Basket weaving, Temple chants for Prophets and Torsion springs for Ballistas. Enforce the gates in the simulation. Show the missing discovery on the order.
- [x] Add direct links to required studies above the research cards. Keep funding separate. Show the same requirements in the epoch guide, settlement and [offline manual](flint-and-fission.html).
- [x] Add woven baskets, cast ingots and a charcoal mound to early workplaces. Put matched captures in the handbook and add a manual review to the verification skill.
- [x] Test time to Bronze and Iron across [twelve seeded matches](experiments.md#early-discovery-requirements--20-december-2026). All 24 factions finished the studies. Nineteen advanced.
- [ ] Compare with a control build, interrupt research and test rival recovery on matched seeds. Check if the benefits justify delaying a military upgrade.
- [x] Open **Research → Study tree** for prerequisites, effects, required studies and optional unlocks. Follow links between campus studies. Inspect earned unit levels and discoveries under **Completed**. [Browser checks](../scripts/test-view.cjs)
- [ ] Add a chronological record of project decisions and adopted findings. The current list shows the highest completed level per unit and the studies owned by the faction.
- [ ] Develop the remaining branches in small groups across Iron through Orbital. Historical review and playtests determine the final count. Keep the proposed 80–120 discoveries as a planning range.

### Next-generation visual art · Non-naval work complete

The original comparison started with an occupied riverside district in Feudal, Industrial and Information. The final comparison covers all 14 epochs.

- [x] Give Engineers period-specific clothing and tools from Classical through Orbital.
- [x] Stage a timber delivery and crossing maintenance on the same river road in Feudal, Industrial and Information. Compare daylight, rain, idle and active workshops with `mise run art:district` or **How to play → The river road** in the handbook.
- [x] Connect workshop operators to live training from Feudal onward. Show a smith, drill operator or test technician according to the epoch. Stop production during a retrofit.
- [x] Give barracks a projecting gatehouse, stepped entrance or raised observation gallery from Feudal onward. Compare with houses at field zoom.
- [x] Move projected shadows with daylight, light selected offices after dusk and add forest litter, household gardens and foraging birds. Give local paths period surfaces.
- [x] Compare five settlements at three zoom levels in the handbook under **How to play → Settlement views**.
- [x] Shift marching infantry over the supporting leg, anchor feet during hit reactions, show hoof contacts in rain and dry weather, and animate falling rubble.
- [x] Follow the food calendar for grain, autumn foliage and winter frost. Show gusts in the field, muddy wheel tracks and snow that lingers after a front. Compare four seasons in the handbook.
- [x] Vary home silhouettes and yards by plot, coordinate local finishes and connect upgraded homes to roads. Compare 12 views in **Residential streets**.
- [x] Revise forest edges, riverbanks and all six frontier regions. Check the swamp crossing, cliff approaches, cave openings, volcanic plume and ashfall with fog and reduced motion.
- [x] Place abandoned shelters and cold hearths in groves. Show autumn leaves, waterbirds and dawn mist. Verify time, fog visibility and reduced motion in the terrain checks.
- [x] Ease camera movement, soften distant terrain and distinguish workers, heroes and troops at strategic zoom.
- [x] Add garden work and show hammer strikes, drill shavings and probe contacts at working benches.
- [x] Match burst reactions and melee contact to weapon timing. Vary falls, ground contact and debris by unit and surface.
- [x] Align surface light and shadows, distinguish glass and steel and compare the same settlement at four times of day.
- [x] Fade grass into woodland litter, stony foothills and damp river edges. Check stable terrain and plant placement across camera changes.
- [x] Blend short grass, isolated tufts, bare soil and woodland litter. Check the wheel tracks and forest edges at map and town zoom with `mise run art:terrain`.
- [x] Fit yards to sloping ground and add worn thresholds, drainage and grass beside paths.
- [x] Vary [roof coverings and property boundaries](realistic-art-strategy.md#residential-streets) by location, epoch and neighboring Houses.
- [x] Give [public squares](realistic-art-strategy.md#public-squares) distinctive military, religious, market and civic buildings with paths from their entrances.
- [x] Show [industrial yards and power stations](realistic-art-strategy.md#industrial-yards-and-power-stations) at work. Add a rising missile cloud and a reduced motion view.
- [x] Add staged scorch marks, buckling upper floors and a minute of visible rubble with masonry and steel remains.
- [x] Distinguish artillery smoke, shell strikes and rocket wakes. Show short-lived ground craters in Combat and recovery.
- [x] Record visible tread marks, tire ruts, boot and hoof prints. Bend roadside grass and compare movement on dry ground, in rain and in snow.
- [x] Separate dawn and sunset lighting, layer moving cloud shadows and cast warm light from windows and public steps.
- [x] Populate [public squares](realistic-art-strategy.md#public-squares) with stallholders, customers, notice boards and pigeons. Compare eight close views.
- [x] Give the [settlement halls and Temples](realistic-art-strategy.md#landmarks-through-time) distinct rooflines, clear the clocks above the ridges and show all 14 epochs in the handbook.
- [x] Compare military buildings across all 14 epochs in the handbook. Give the Keep distinct bastions, bunkers and observation posts, and refine barracks, training galleries and stable roofs.
- [x] Trace the changes in production equipment across eight industrial building families in the handbook. Check factory motion with power on and off.
- [x] Show field upgrades across all epochs, seasonal ripening, cut stubble and equipment driven by active farm work. Verify a Citizen harvesting and leaving with food.
- [x] Compare quarries and mines across all epochs. Check braced entrances, stone slings, moving ore skips and stable deposits at both zoom levels.
- [x] Separate working woodlots from farm plots, animate visible logging and compare Coppices with Managed forests from the Bronze Age onward.
- [x] Connect working yards and early settlements to local paths. Follow nearby cart roads from wheel ruts to paving and keep vegetation out of junctions.
- [x] Give Market shoppers a walking route, add farmyard poultry and bring outdoor activity indoors during storms and at night.
- [x] Stage early and late Workshop repairs, collapse, smoke and cooled ruins on all three river roads. Check the repair hoist across all 14 epochs.
- [x] Verify the complete roster in Workwear and follow a live repair from first delivery to full health on all three river roads.
- [x] Distinguish housing, barracks and workshops by roofline, entrance and working yard at field zoom.
- [x] Refine surface materials, contact shadows and wet surfaces in matched daylight and weather.
- [x] Build from the final model in courses, show timber or steel scaffolding and display repairs while a friendly crew has timber. Compare damage, collapse and rubble in the three Workshop studies.
- [x] Add damp footings and rain tracks on plaster and masonry, with wet slate in storm fronts.
- [x] Show a staffed or automated receiving bay at Depots from Feudal onward. Compare the same entrance at rest and during a delivery in the handbook. The district check also follows a live timber load through unloading in all three epochs.
- [x] Add curved reeds, seed heads and pebbles to Twin Fords. Stagger grazing, chewing and listening across the herd.
- [x] Fit repair scaffolds to entrance dimensions and turn wall repairs along the run. Keep gate repairs beside the opening.
- [x] Stabilize gate orientation at junctions and fit siege carriages to four wheel contacts. Keep crew grips aligned on slopes.
- [x] Ease firearm reloads, blend foot troops back into motion and check release timing.
- [x] Stagger migrating deer, show winter coats and alarm signals and leave visible tracks.
- [x] Compare all 14 epochs in dry weather and rain in Recognizing buildings. Adjust contact shadows and bright materials together.
- [x] Build a Feudal reference district with an editable Blender Workshop, slate and plaster detail, evening light, and revised smith and gardener poses. Compare six views in the handbook.
- [x] Rebuild the Feudal hall and dwelling shells in Blender. Compare the three civic tiers and three housing tiers in the handbook. Add normal and roughness detail and refine the Citizen rig.
- [x] Review the Barracks and Temple against the new hall. Check silhouette, roof joins and the visibility of team colors at field zoom.
- [x] Check Feudal repair clearance in a live town. Keep the scaffold beside the entrance and point Citizen hammers at the assigned building.
- [x] Give the Market and Depot separate Blender models. Compare the Exchange and Freight yard with their base buildings.
- [x] Review Feudal Farms and the field edges beside the Depot. Check crop rows, harvest stages, cart tracks and worker positions in rain and low light.
- [x] Review the Feudal woodland edge and timber deliveries. Vary natural stands, keep stumps at the original trunks and compare the trip to the Depot in the handbook.
- [x] Follow Feudal miners from stone, iron ore and gold deposits to the Depot. Check the exposed ledges, loose rock, pick contact and carried loads.
- [x] Review gathering and hunting at the Feudal forest edge. Compare ripe and picked bushes, hand contact, the hunt and the return trip with food.
- [x] Extend planting to lakes, swamps, floodplains and tundra. Vary autumn foliage, wet leaves and shadow edges. Cover Depot counters in rain and snow.
- [x] Connect palisades and walls in eight directions. Show inherited gate cores, separate Gatehouse upgrades and friendly passage. Compare the three staged crossings with the full building catalog.
- [x] Seat wall footings below changing ground height. Inspect a staged Ram Crew attack on a diagonal hillside gate in `mise run art:siege`.
- [x] Check a live ram attack on adjacent gates at a T-junction. Keep the gap open after the first gate falls.
- [x] Align the siege hand crank to crew height on sloping approaches, break up ship wakes and bank fixed-wing aircraft into turns. Lower returning aircraft over the carrier deck.
- [x] Follow a recruited Ram Crew up a steep grade through eight hits and a change of target.
- [ ] Review aircraft approaches to moving carriers in longer matches when naval work resumes.
- [ ] Resolve the Fishing Boat research entry. The unarmed boat appears as a 36th unit with an attack upgrade and no change in rank model. Confirm the intended research rules and update the browser roster check together.

#### Feudal art review

All 28 Feudal building families have now had a close-up pass. The first eight were the Settlement, House, Barracks, Temple, Workshop, Market, Depot and Farm. In the [handbook](flint-and-fission.html), open **How to play → Recognizing Feudal buildings** to compare the other twenty and their final Feudal upgrades. The Buildings tab includes intermediate tiers and gate variants.

| Group | Buildings | What changed |
| --- | --- | --- |
| Production | Quarry, Mine, Coppice, Ironworks | Loaded carts, stacked boards, furnace arches and iron bars |
| Defenses | Tower, Watchpost, Keep, Ballista, Wall, Gate | Lookout shelter, entrance works, bow and string, sloped footings and moving gate hardware |
| Training and care | Stable, Drill Yard, Infirmary | Separate feed and water, straw backstop and washing bench |
| Civic and research | Assembly hall, Hall of Heroes, Scholars’ Hall, School | Council canopy, ceremonial entrance, covered desks and stone school wings |
| Water and food | Gauge, Settling pond, Fishery | Guarded platform, open basins, nets and catch trays that empty with the stock |

The mounted pass covers the Lancer, Mounted archer and Dragoon wherever they appear, plus the Chariot Lord and Banner Knight in their own epochs. The Stable and Imperial stud share the revised stall horses across ten epochs. Compare combat and movement with `mise run art:riders` and inspect equipment in **How to play → Horses and riders**.

#### Art coverage across epochs

Revision 107 repeats the revision 95 comparison of 1,365 building views and 352 regular unit views across fourteen epochs with `mise run art:epochs`. Open `target/art/epoch-audit.html` to filter by name, group and later epoch. Each comparison pairs a recurring unit or building with its appearance one epoch earlier. The comparison keeps each building upgrade on its own branch. It excludes heroes, higher unit ranks and research previews.

| Subject | Adjacent comparisons | Identical pictures |
| --- | ---: | ---: |
| Regular units | 303 | 0 |
| Cavalry within regular units | 24 | 0 |
| Buildings including upgrades | 1,177 | 0 |

Revision 82 had 221 identical unit pairs. The new captures have none. A small equipment or lighting change can account for a difference. The count measures repeated pictures only.

1. Infantry and archers keep their weapons while clothing, helmets and carried supplies follow the epoch.
2. Medics, priests, prophets and scouts carry distinct field equipment. Compare them under **How to play → Equipment through the ages** in the manual.
3. Siege crews share period dress with the infantry. Carriages, vehicles and ships change fittings as materials and propulsion change. Naval rules are unchanged.
4. Industrial and Information buildings use different roof structures, windows, entrances and service equipment. Compare the Market, Depot and teaching sites first.
5. Other epochs share changes to the underlying halls, roofs and camp structures. Settling ponds keep open basins until Industrial. Ballistas retain a bow and bolt when their foundations change.

The manual now compares 3,868 pairs within building families using a fixed site ID per family. The review found 22 repeated pictures, then nine more when the site variation was removed. All 31 pairs now differ. Compare the Cooperative’s covered workbench with the Foundry, the beacon on the Gauge and the taller civic wing on the Town Center.

Revision 84 adds a street of nine buildings on the edge of a plateau. In **How to play → Building on a hillside**, compare the Settlement, House and military training site before and after their first upgrades in each epoch. The camera and the six neighboring houses stay fixed. The downhill edge now has a retaining wall and steps where the ground drops away. The scene tests visual support and clearance. It does not test unit movement on stairs.

Revision 85 adds **How to play → Housing and industry at a bend**. The 24 views cover Steam through Orbital. Compare the highest available housing tier with the production site on the same plot, then move the plateau from left to right. Watch for the single canopy above each tower door and the loading apron under the factory shutter. Stairs and ramps stop before the road. Tall housing and industrial approaches also shorten beside a friendly yard.

Revision 86 follows the same hillside plot through construction, repair and collapse. **How to play → From construction to rubble** contains six Workshop stages in all 14 epochs, including the prehistoric Toolmakers’ Camp. Starting in Atomic, it also shows housing and industry at completion, under repair, during collapse and after the debris settles. Scaffolds leave the central approach open. Ruins follow the slope and retain parts of the former building.

Revision 87 covers outdoor work and deliveries. **How to play → Workers and deliveries** compares eight scenes in Feudal, Industrial and Information. Carts now puts food and timber on a handcart. The Depot gate lifts clear of the load. The builder’s hammer meets a workbench, and a pale blue silhouette identifies your workers behind buildings at closer zoom levels.

Revision 88 follows farmers through all 14 epochs. **How to play → Fields and harvests** shows the reach and return stroke beside each field, plus both plot sizes at full stock, 75%, 50%, 25% and empty. Early farmers cut grain with a sickle. From Steam onward they rake loose straw beside the reaper. Soil and crop roots follow the hillside, and the reel stays on a straight axle.

Revision 89 covers the goat pen. Split hooves meet the ground individually. Goats lower their heads to feed and chew, and a seated milker signals that a farmer is assigned. The fence follows the edge of the plot and leaves the middle of the front rail open. The flock and cart ruts stay out of the pen. **How to play → Goats and milk** shows the difference between grazing and milk production in four epochs.

Revision 90 follows the deer herd from grazing to flight. Look for staggered starts, split hooves, a lowered muzzle and the raised tail at the first warning. A hunting party shares the last visible deer. **How to play → Food and deliveries** includes seven new views of herd movement and hunting.

Revision 91 covers the winter wolf encounter. The wolf follows the herd, lowers its head and lunges just before an exposed hunter picks up food. A second hunter or escort can interrupt the approach. **How to play → Winter wolves** compares the three outcomes in six views. The existing food and health rules still decide the result.

Revision 92 separates the drawn fog boundary from the exploration grid. Live sight follows the viewing radius and explored ground fades to a soft edge. Enemy Clubmen, Slingers and workers walk using observed movement without exposing their orders. **How to play → Line of sight** follows an approach before contact, during contact and after leaving.

Revision 93 covers the Canine Scout. Run `mise run art:scouts` to compare turns, bridge approaches and winter escort duty. The scout takes short steps as it turns toward a guarded herd. Its team strap is visible from above.

Revision 94 keeps the destination ring visible beyond explored ground. Dots connect the last visible waypoint to the goal without showing hidden bends.

Revision 95 covers all 54 building families. In **How to play → Architecture through time**, follow any of 188 versions through the epochs that support it. The review found repeated wall and gate pictures at the transition from Motor to Atomic. New concrete reinforcement keeps the road through each gate clear.

Revision 96 covers movement for all 49 regular units and 28 heroes. Run `mise run art:motion` and open `target/art/motion.html`. Compare Advance with Rivals at the same instant to see the Renaissance volley with enemy orders hidden. Muster and Escort show both heroes of each epoch. The handbook shows four stages under **Combat and recovery**.

Revision 97 brings the Workshop, Market and Barracks together in **How to play → Reading a busy street**. Compare the same road during training, idle time and upgrades in the Feudal, Industrial and Information ages. Run `mise run art:district` to reproduce the nine views.

Revision 98 covers horse handling at the Stable and Imperial stud, target practice at the Drill Yard and paired exercises at the Military Academy. Compare the nine views under **How to play → Inside the training yards**. Practice follows the local training queue and stops during upgrades.

Revision 99 shows which building hosts a funded study. In **How to play → Where research happens**, compare a teaching site, University and Hospital, then follow the separate Workshop and Study Hall tables as workers arrive. The sixteen pictures include idle sites.

Revision 100 adds treatment to all five medical tiers. See **How to play → Inside the ward** for 19 views. The information card counts actual treatments. The two beds illustrate activity without limiting capacity. A temporary highlight marks net health gained.

Revision 101 completes the worker and settlement passes. In **How to play → Workwear**, compare the Citizen and Engineer across all fourteen epochs, including hammer lift and impact. **Repairing a Settlement** follows two Citizens through a timber shortage, the first delivery and the last repair in three matches. A waiting builder now holds the hammer still and explains the delay when selected.

Revision 102 covers the land siege review. In `target/art/siege.html`, choose **Twin gates** to watch the full attack. The terrain and starting positions are staged. A single attack order drives the movement, gate damage and turn toward the second target.

#### Six visual priorities at revision 107

| Original priority | Current status | Remaining work |
| --- | --- | --- |
| Worker art | Main pass complete | Keep all 84 Workwear views and tool contact checks when changing worker poses. |
| Architecture | Main pass complete | Keep the 14-epoch comparison when changing buildings. |
| Materials and lighting | Main pass complete | Recheck matching daylight and wet views after material changes. |
| Occupied settlements and construction | Main pass complete | Keep the Feudal, Industrial and Information repair checks from first delivery to full health. |
| Environment, weather and wildlife | Main pass complete | Keep the dry, rain, snow and fog route checks when changing terrain. |
| Combat, ships and aviation | Land siege pass complete | Check approaches to moving carriers when naval work resumes. |

All six priorities have had their main visual pass. Moving carriers and Fishing Boat research remain in the naval backlog. Native GPU profiling and additional browsers remain separate release checks.

## M5 · One player and up to three rivals

- [x] Choose one to three computer opponents, shared difficulty, map size and an optional seed in **New game**. Start with one rival by default. Show faction colors and minimap markers. [Browser checks](../scripts/test-view.cjs)
- [x] Generate separated camps, connected paths, lakes, forests and resource deposits across three sizes. Large covers 12.25 times the area of Twin Fords. Keep Classic available for duels. [Map generator](../src/map.rs)
- [x] Run independent economies, production queues and attack waves. Rivals weigh distance and reported defenses when choosing a known hostile settlement, including other computer factions. [Opponent](../src/opponent.rs)
- [x] Eliminate factions when their founding settlement falls, disband survivors and salvage completed buildings, resolve victory, defeat and simultaneous draws, and save and reload surviving factions. [Skirmish tests](../src/skirmish_tests.rs)
- [x] Offer [individual rival difficulty, raid pace and crests](skirmish.md#play-the-graphical-skirmish), plus conquest, an epoch race or a 20-minute challenge. Preserve settings on reload and retry. [Rules tests](../src/rules_tests.rs)
- [x] Add [remembered defenses](../src/scouting.rs), [emergency recalls, paid expansion and faction research preferences](../src/strategy.rs). Offer [fixed teams](../src/rules.rs) alongside the default free-for-all. Share [Twin Fords banks and crossing geometry](../src/map.rs) between navigation and the renderer.
- [x] Add [surrender, abandoned assets](decisions/018-match-records.md) and a [score screen](../ui/score.js) with resource flows, discoveries, casualties and a timeline of turning points.
- [x] Run [seeded headless trials](experiments.md) with rotated starts, discovery times, possible stalls, tick cost and checkpoint comparisons.
- [x] Add generated orders, bounded foundation refund checks and an advisory Bombadil browser pilot.
- [x] Add [layered simulation checks](experiments.md#verification-layers), bounded Kani payment proofs and a reference model for epoch orders.
- [x] Compare 750 seeded duels with Build 69, narrow the initial recruitment gap and report rival strategies after a match.
- [x] Add Vanguard, Warden, Scholar and Pioneer openings with visible-threat defense and ranged support.
- [x] Measure [campaign outcomes](experiments.md#campaign-decisions) on 360 additional duels. Warden remains ahead.
- [x] Group assaults against spotted defenses, recruit counters, retreat wounded fighters, remember field losses across saves and plan farm spending.
- [x] Run an [offline pace pilot](experiments.md#optional-offline-decision-experiment) on 12 checkpoint forks with three presets each.
- [x] Compare [tower timing and placement](experiments.md#controlled-tower-openings) across both seats on 100 matched maps.
- [x] Investigate seed 258, prefer safer emergency recruitment and recover abandoned farms with one citizen.
- [x] Renew nearly exhausted farms and prioritize a Bronze Coppice when local timber runs low.
- [x] Use saved scouting and field losses to plan flanks, siege escorts, discoveries and optional unit upgrades.
- [x] Compare [siege outcomes](experiments.md#siege-follow-up) on both seats across 200 maps.
- [x] Cross camp assignment and command order in [800 matched duels](experiments.md#starting-position-checks). Mirror troop exits and use the nearest accessible attack edge.
- [x] Shuffle new starting districts by seed and preserve old saved assignments.
- [x] Recover farm timber through emergency citizen deliveries after local forestry collapses.
- [x] Set rival priorities from epoch history, threats, army strength and advancement prerequisites.
- [x] Resume abandoned resource sites and prefer local deliveries near remote depots.
- [x] Build forward Barracks and respond to visible siege threats and grouped raiders on larger maps.
- [x] Assign a surplus worker to mining and use paid market trades, equipment and tower upgrades.
- [x] Compare [four-player progression and fighter spending](experiments.md#four-player-supply-trials) by doctrine on large maps.
- [x] Rotate doctrine independently of difficulty and [compare surviving factions at fixed times](experiments.md#independent-doctrine-rotations).
- [x] Track approaches across sightings to distinguish advancing armies from passing groups.
- [x] Keep defenders near distant outposts and release miners after their last delivery during shortages.
- [x] Handle nearby outpost attacks independently of capital defense.
- [x] Reduce differences in starting distances on medium and large maps with three or four factions. Preserve old maps on load.
- [x] Compare [first contact and settlement damage](experiments.md#district-comparisons) across layout versions and command orders.
- [x] Keep overlapping outposts from calling the same guards away from their nearest settlement.
- [x] Compare [routes with fixed camps and resources](experiments.md#terrain-and-conquest) and sample contact before combat removes casualties.
- [x] Follow surviving rivals after seat-zero elimination in offline trials, including checkpoint replay.
- [x] Investigate [unresolved conquests](experiments.md#long-siege-campaigns) using target availability, troop movement, siege arrivals and settlement damage.
- [x] Recruit paid siege crews for distant settlements, muster reinforcements, replace lost escorts and flank after repeated losses.
- [x] Reserve the last resident for emergency timber before a distant gathering trip.
- [x] Compare [siege survival along the route](experiments.md#following-a-siege-crew), measure escort separations and test regrouping near forward bases.
- [x] Measure [escort recovery](experiments.md#escort-recovery) and sustained gaps beyond 2,000 units on new maps. Recruit passing troops to cover damaged engines on the same approach.
- [x] Separate [combat deaths and departures](experiments.md#siege-departures) from transport, expeditions and elimination. Compare proactive shield positioning with relief after damage.
- [x] Protect [rival epoch savings](experiments.md#rival-epoch-reserves) while keeping repairs and emergency defense available. Compare opening outcomes on separate maps.
- [x] Use [combat matchups](experiments.md#rival-army-decisions) in recruitment and retreats. Require a nearby group for early departures on long marches.
- [x] Compare [all fourteen starting economies](experiments.md#economy-across-fourteen-epochs), including research, scarcity, prices, production and sustained income.
- [x] [Measure late-game defense spending and attack timing](experiments.md#late-game-defense-and-advancement) across 66 contested duels.
- [x] [Trace Information Age advances from payment to completion](experiments.md#information-age-countdown) across 80 additional duels.
- [x] [Restore supplies after a raid](experiments.md#restoring-supplies-after-a-raid). Test reassignment, replacement Farms and Coppices, and deliveries after Depot loss.
- [x] Coordinate [economic raids](experiments.md#raids-on-exposed-work-sites) with the main attack and withdraw isolated raiders after losses.
- [x] Measure [shield coverage and damage prevented](experiments.md#shield-coverage-and-siege-crews). Compare sustained crossfire with single-direction attacks and improve guard placement without increasing shield strength.
- [ ] Explore decision models such as [Strands Decider](https://strandsagents.com/docs/labs/strands-decider/overview/) ([source](https://github.com/strands-labs/strands-decider)) for rival strategy. Use only each rival’s scouting reports, economy and discoveries to rank legal plans such as defending, expanding, raiding or funding research. Keep order validation in Rust and fall back to the existing AI on low confidence, timeout or model unavailability.
  - Compare both approaches on identical seeds with rotated starts. Measure win rates, strategy variety, stalls, decision latency and memory use on an offline Mac. Check that saved decisions replay consistently before deciding whether to adopt a model.

**Exit test.** For each opponent count, save during combat and resume to the same result under identical orders. Eliminate one rival in a four-way match and confirm the other three keep playing. Simultaneous final losses produce a draw.

## M6 · Longer matches and new theaters

- [ ] Test [branching epoch proposals](epochs-and-heroes.md#possible-later-epochs) in short matches. Start with charter towns and navigation. Require an inland alternative and rival counterplay before adding steam, electricity or flight. Reserve automation and contact for M9.

- [ ] Add a river-control victory with public progress and interruptible objectives. Use the pacing presets tested above and measure when players first use new capabilities.
- [ ] Prototype trade routes, ferries, naval escorts and shore defenses on water-rich maps. Keep inland routes viable.
- [ ] Explore mechanized transport and dedicated air reconnaissance only after land and water counters are understandable. Let adopted discoveries change architecture, equipment and production chains across generations.
- [ ] Benchmark on a named Apple Silicon laptop. Record map size, unit counts, frame times, simulation cost, memory, save latency and battery impact before increasing population limits.

**Exit test.** A faction can win through contested infrastructure, and a rival can interrupt the attempt with a visible, affordable response.

### Electricity generation and grid upgrades

- [x] Unlock Fission Reactors through Atomic Age energy research and track per-second power production and stored energy. [Current rules](skirmish.md#energy)
- [x] Track shared generation, demand, storage, time to depletion and a 30-second forecast in Economy. Preserve prior charge across saves.

**Generation.** All seven generator families and their upgrades are playable. Rates are energy per game second. The last column includes planned effects. A Solar Farm at peak sunlight supplies one fifth of a basic reactor’s output. Five farms match it at noon, but still need storage at night.

| First available | Building and upgrades | Proposed output | Trade-off |
| --- | --- | ---: | --- |
| Industrial | Coal Power Station → Steam Turbine Plant | 0.15 → 0.30 | Steady inland power at the cost of pollution and fuel deliveries |
| Motor | Water Turbine → Hydroelectric Dam | 0.20 → 0.50 | Requires a river site. Drought reduces output and dams affect downstream communities |
| Motor | Wind Turbine → Wind Farm | 0.05 → 0.15 | Works at night. Exposed ridges help, calm weather and severe storms interrupt generation |
| Atomic | Fission Reactor → Advanced Fission Reactor (Information) | 1 → 2 | Compact, continuous output. Severe damage can trigger a shutdown and a contamination warning |
| Information | Solar Panels → Solar Array → Solar Farm | 0.02 → 0.08 → 0.20 | Cheap, quiet and fuel-free. Needs open land. Clouds reduce output and night stops it |
| Orbital | Fusion Reactor → Advanced Fusion Complex | 4 → 6 | High construction cost and a large startup charge |
| Orbital discovery | Antimatter Reactor | 8 | Requires a rare discovery and a protected reserve for containment |

- [x] Build with Citizens, speed up paid upgrades with Engineers and preview local output. Model day and night, weather, terrain, timber consumption, pollution and fission shutdowns.
- [ ] Add downstream dam effects, contamination warnings and a rare discovery for antimatter. Its current requirements are an Advanced Fusion Complex and a 100-energy reserve.
- [x] Preserve fractional generation in hundredths across saves.
- [ ] Verify that one Solar Panel produces exactly one energy over 50 full-sun seconds at every game speed.

**Electric grid.** All five tiers of hubs and four tiers of lines extend coverage. Switching Stations upgrade to Smart Switching Stations. Planned district controls are listed below.

| Epoch | Grid evolution | New player decision |
| --- | --- | --- |
| Industrial | Local Powerhouse + distribution poles | Connect nearby buildings to a local supply area. Preview coverage before placement |
| Motor | Substation + high-voltage pylons | Drag transmission lines between districts. Choose a short route or a redundant loop |
| Atomic | National Grid + switching stations | Pool reserves across connected settlements. Isolate damaged branches and redirect power |
| Information | Smart Grid + underground cables | Set automatic priorities, bury vulnerable routes and let isolated districts run on batteries |
| Orbital | Wireless Relay + orbital power link | Supply islands and distant outposts at a transmission loss. Defend relays against disruption |

- [x] Give each settlement 300 capacity and add Battery Bank → Battery Station → Grid Storage Complex. Store surplus nationally.
- [x] Drag poles, show coverage and disconnected sites, and reroute around destroyed links.
- [ ] Add district batteries, branch isolation, transmission losses and disruption. Splitting and reconnecting a network must conserve stored energy.
- [ ] Extend the overlay with live flow, damaged links and repair orders. Let Engineers repair lines or restart a district from stored power. Allow enemy infiltrators to temporarily disable a substation. Give defenders an alert, a way to trace the fault and a repair order. Give rivals the same costs, visibility limits and recovery tools.

- [x] Power Shield Generator → Shield Array, Laser Tower → Pulse Laser Tower and Automated Factory → Robotic Factory in that priority order.
- [ ] Connect radar, hospitals, research and Rift Gate operations.

**Consumption and priorities.** Trial these rates against the generator table. Draw power only while the listed service runs. Show the power requirement before an upgrade or order.

| Powered service | Energy per second | Effect during a shortage |
| --- | ---: | --- |
| Radar station and Hospital | 0.25 each | Lose extended detection or accelerated healing. Basic sight and care remain |
| Automated factory and Research Academy | 0.50 each | Production and studies revert to normal speed |
| Laser tower | 0.75 while firing | Switch to a weaker conventional weapon |
| Shield generator | 1.25 | Shield drops and nearby buildings become exposed |
| Rift Gate | 2 while connected | Delay new departures. Preserve the return route for teams already away |

- [ ] Let players prioritize hospitals, defenses, industry and research, override individual buildings and reserve power for emergencies. Shed low-priority loads first. Keep Citizens, basic construction, repairs and conventional forces usable through a total blackout.
- [x] Build one [Space Station](skirmish.md#space-station) per civilization in Information. Upgrade to Constellation Command for two satellite passes (100 energy each) and to the Zenith Array in Orbital for a targeted strike (1,000 energy). Support map and minimap targeting, a lethal 210 radius, an eight-second warning and a five-minute recharge across saves.
- [ ] Test one-time energy costs for emergency shields (250), electromagnetic pulse (400), Rift Gate departure (500), nuclear missile production (750) and meteorite interception (1,500). Show the projected reserve after spending. Charge once on confirmation and explain cancellation refunds.
- [ ] Give meteorite interception a targeting deadline during the warning. A failed or unfunded interception leaves the full lethal blast intact. Recovery crews still only salvage ore.

**Grid acceptance test.** Connect two settlements by two routes, then sever one. Power should reroute without interruption. Cut the second route and verify that the isolated hospital draws from its battery while the factory slows. Save during the blackout, reload, repair one line and verify identical reserves and recovery at 1×, 2× and 4×.

## M7 · A living world

[Event catalog, professions and rules](living-world.md) · [Institutions and collective decisions](evolution-research.md)

Start laying the groundwork in M1–M3. M7 is the first complete test of a civilization changing through events without funding a study. Preserve both paths in the same match. The first objective is a valley whose politics depend on what happened upstream.

- [x] **M1 foundation.** Keep individual histories, home and employer references, deliveries and a persistent craft affiliation across changes in occupation. [Records](../src/citizens.rs)
- [ ] Model voluntary joining and departure, contamination exposure and movement of displaced groups. Individual home reassignment currently records the new center only.
- [x] **M2 dependency.** Add a fishery, river gauge, settling pond and assembly hall. Reuse existing construction and upgrade orders. Allow a workshop to become a polluting foundry or a cleaner cooperative. [Shared water model](../src/water.rs). Directional flow and political responses remain part of M7.
- [ ] **M3 dependency.** Use one discovery journal for paid findings, practiced skills, environmental evidence, public promises and knowledge brought by travelers. Record who learned what, where and why.
- [ ] Implement the [river experiment](living-world.md#first-experiment--the-river-that-went-silent) with a river warden, elected delegate, quartermaster and cleric. Test cleanup, a shared water pact and migration under the same weather.
- [x] Build dynamic weather with seeded moving fronts, wind, rain, snow, fog and changing light. Forecast visibility and movement changes for every faction. Save front positions, allow reduced effects and verify replay consistency.
- [x] Add forecast weather, drought, floods, shifting ice, forest recovery, meteorites and resource depletion. Show a warning, an affordable intervention and a recovery path. Include positive opportunities and long quiet periods.
- [x] Destroy units, structures and deposits in the meteorite ring once at impact. Recovery crews salvage ore without granting immunity.
- [ ] Add independent calendars and controls for grounded, mythic and speculative events. Protect new settlements from immediate crises. Keep classic matches available. Persist pending events, witnesses and commitments across save/load.

- [ ] Run the [River Warden hero test](epochs-and-heroes.md#first-playable-hero-test). Let a rescuer earn recognition and redirect a flood once. Show affected farms before commitment and verify equal AI eligibility across reloads.

### Electricity and the seven forces of evolution

Use the [seven causes of change](living-world.md#how-change-enters-the-match) to carry grid decisions into M7–M9. Show the cause, warning and available response in the event log. Keep each branch optional.

- [ ] **Funded research.** Let sustained investment in clean power unlock self-sufficient ecological cities. Study radiation-resistant populations as a speculative adaptation after prolonged exposure, with evacuation and cleanup available instead.
- [ ] **Repeated practice.** Engineers who repeatedly restore power after storms can develop faster repairs or teach settlements how to restart without outside power.
- [ ] **Environment.** Tie pollution to resource yields, drought to hydroelectric output and storms to renewables. Give damaged reactors a visible shutdown window, evacuation orders and a cleanup path.
- [ ] **Politics and belief.** Repeated rationing can provoke protests, political or religious movements and conflict over fuel. Let players publish priorities, negotiate shared access or investigate sabotage.
- [ ] **Contact and migration.** Sustained excess generation can power dimensional travel or attract extraterrestrial attention. Let isolated settlements seek imported power, expertise or refuge.
- [ ] **Delegated power.** Automated grids can accelerate machine independence when granted control of production and defense. Provide manual overrides, local isolation and negotiation.
- [ ] **Memory and inheritance.** Survivors of a major blackout can pass down a reserve policy or a preference for decentralized generation. Show later generations which event shaped that choice.

### Terrain options for random maps

- [x] **Floodplains** support fertile farms and seasonal inundation. Connect gauge forecasts, evacuation and levees to the M3 flood study.
- [x] **Swamps** slow heavy formations. Idle Citizens gather healing herbs. Plank paths bypass illness and slowdown.
- [x] **Volcanoes** expose mineral seams. Telegraph eruption zones and evacuation time before ash disrupts production.
- [x] **Snow and tundra** shorten harvests and increase fuel demand. Test winter stores and heated shelters.
- [x] **Cliffs and plateaus** extend scouting sight and restrict approaches. Side ramps allow flanking the blocked northern pass.
- [x] **Caves and underground networks** link hidden deposits and alternate routes. Require surveyed entrances, visible exits for defenders and safe retreat if a passage closes.
- [x] Check each terrain alone and in combination for reachable food and timber, connected starting districts, fair warning, AI routing and deterministic save and retry. Keep Twin Fords unchanged.

**Exit test.** Starting with the same river and resources, create a water council, filtration industry or independent port. Verify that each outcome changes a later order, available building and rival decision.

### Wildlife, hunting and fishing

- [x] Add renewable schools to the river, lakes and ocean. Train unarmed Fishing Boats at Naval Docks from the Age of Sail. Check dock access, pollution and save recovery.
- [x] Confirm Frigate, Destroyer and Carrier fire against soldiers and planes. Route shore orders to water within range. Keep Bomb Ketches on siege duty.

- [ ] **Start with a swamp crossing.** Peaceful herons follow shoals into the shallows. A flock taking flight warns of movement in the reeds. A narrow wake reveals a crocodile stalking the ford. Give players time to pull Citizens back, send an escort or take the longer plank path.
- [ ] **Give each species distinct behavior.** Deer flee toward woodland cover. Bears bluff charge before attacking units that approach their cubs. Crocodiles ambush units at the water’s edge and abandon pursuit on dry ground. Make warnings visible at normal zoom with sound off.
- [ ] **Bring the catch home.** Let Citizens fish from shore or hunt game, then harvest carcasses for food and hides. Use existing carrying and drop-off rules. A large kill may take several trips, leaving time for scavengers to claim a share.
- [ ] **Let habitats change with play.** Spring floods open spawning pools. Repeated hunting pushes herds farther from town. Leave a wooded corridor along the river and deer can return to their old crossing. Show recovery through fresh tracks, returning birds and ripples.
- [ ] **Keep encounters fair.** Protect starting food routes, keep wildlife cues within fog-of-war rules and verify that seeded migrations and attacks replay identically for every player.

## M8 · Politics, faith and cultural inheritance

- [ ] Let heroes retire, teach an apprentice or leave a public record. Test inheritance, displacement and death without duplicating abilities. Add civilian, military, diplomatic and scholarly candidates.

- [ ] Introduce [public offices and independent figures](living-world.md#people-with-agency). Let towns elect politicians, workers appoint stewards and congregations choose clergy. Show their constituency, powers, promises and succession rules.
- [ ] Model petitions, strikes, conscientious refusal, military desertion, asylum and secession. A cult, union or religious movement can attract citizens across borders. Give players time to address grievances. Preserve civilian agency and a route to reconciliation.
- [ ] Add sanctuaries, pilgrimage routes, festivals, contested relics and optional gods with observable powers, obligations and limits. Let clerics, skeptics and interpreters offer competing explanations. Support secular alternatives in every preset.
- [ ] Allow knowledge to travel through apprentices, refugees, archives, art and oral history. Rebuild a lost craft by inviting a teacher or finding surviving records. Preserve a conquered town's culture and unresolved obligations.
- [ ] Prototype federation and stewardship victories with public deadlines and counterplay. Teach all three rivals to negotiate, honor or break promises and respond to coalitions. Neutral groups never occupy the three opponent slots.

**Exit test.** A company leaves to protect its home, establishes a sanctuary and later negotiates a ceasefire. The faction that lost the company can still win. The journal explains whose decisions made the departure possible.

## M9 · Dangerous inventions and contact beyond Earth

- [ ] Grant automated logistics, production and defense separate permissions. Show signs of instability. A machine takeover is possible only at delegated sites. Test manual recovery, partition, negotiation and recognition of an independent machine society.
- [ ] Let a medical breakthrough open voluntary augmentation, prosthetics or shared infrastructure. Model access, upkeep, social demands and equal alternatives for unmodified citizens. Show the effects on jobs and traversable terrain.
- [ ] Introduce extraterrestrial visitors, uncertain translations, competing interpretations and conditional exchanges of advanced knowledge. Rivals can share evidence, negotiate separately or decline contact. A borrowed design needs local engineering.
- [x] Open one Orbital Rift Gate per civilization. Send three independent teams, save their return clocks and defend against hostile arrivals. See the [expedition rules](skirmish.md#rift-gate-expeditions).
- [ ] Extend expeditions with named crew, supplies, competing cargo, return routes and rescue options. Test rare resources, unfamiliar technologies, ecological preservation and a colony seeking independence.
- [ ] Test the optional safe-return victory and causal match history. Scale up to additional playable worlds only if the smaller prototype exposes a need for direct control there.

**Exit test.** Complete a match with an independent machine settlement, an off-world crew and three computer rivals. Reload during a transit window. Reproduce the negotiated outcome and prove that declining every visitor still leaves a viable terrestrial victory.

## M10 · Public browser release, localization and online multiplayer

### Browser hosting and updates

- [x] Build the [static alpha](developer-guide.md#static-alpha) separately from the offline release. Fingerprint assets, load audio once the game is ready, show loading progress, recover failed downloads and test save recovery over HTTP.
- [x] Configure Cloudflare Workers Static Assets on play.flintandfission.com with public workers.dev and preview addresses disabled. Use the free tier without a server or database.
- [x] Add a release check for cold and repeat load times, cache headers, build identity, audio, manual access and autosave recovery. Run it against the local Cloudflare runtime before publication.
- [x] Publish the [first public alpha](https://play.flintandfission.com/) and verify caching, load times, manual navigation and save recovery on the live HTTPS address.

- [x] Publish the [marketing site](https://flintandfission.com/) with the epoch comparison, game and manual links. Keep the game on its existing origin for local saves.
- [x] Verify the hosted release separately. This source snapshot excludes automatic production deployment.
- [ ] Configure deployment secrets and verify the first automatic release from main. Evaluate itch.io for discovery.
- [ ] Promote a verified build to a separate stable URL and support rollback. Show download progress, compress assets and test loading, graphics compatibility and performance in Safari, Firefox and Chromium.
- [ ] Offer installation and offline play through a progressive web app. Apply updates between matches. Preserve local saves through upgrades and support validated save export and import across browsers.
- [ ] Add in-game feedback with the build number, optional anonymous gameplay metrics and opt-in crash reports. Explain what is collected and exclude private saves and player messages.

### Fullscreen and languages

- [x] Toggle fullscreen from the landing page and battle toolbar. Handle Escape, external fullscreen changes and browser rejection.
- [x] Detect the browser language and remember a landing-page choice of English, Spanish, Mandarin Chinese (Simplified), Hindi, Modern Standard Arabic or French. Translate setup, settings, control descriptions, common orders and report headings. Keep identifiers, key bindings and player save names independent of the display language.
- [ ] Complete the English fallback strings for tutorials, unit and building descriptions, research, events, tooltips and match histories. Review translations with native speakers, including plural forms, numbers, font coverage and right-to-left layouts.
- [ ] Verify camera position, pointer accuracy, minimap navigation and compact menus across fullscreen transitions in Safari, Firefox and Chromium.

### Music and sound effects

- [x] Compose an [original adaptive score](music.md) for the landing page, exploration, construction, combat and victory or defeat. Evolve the instrumentation across epochs and crossfade as combat starts and ends.
- [x] Add a first set of positional order, work and weapon sounds with a rate limit. Use visible volleys, camera-local weather and a settlement alarm.
- [x] Replace percussion stand-ins with [dedicated effects and field recordings](music.md#outdoor-sounds). Test stereo placement, fog, cargo and simultaneous volleys.
- [x] Give construction and harvest crews separate turns in the mix. Check real hammer and axe playback, distinguish the four weather fronts and add a [quiet night theme](music.md).
- [x] Signal completed research, epoch changes and the last recruit in a queue. Give the settlement alarm priority over these cues.
- [x] Layer camera-local hoofbeats, tracks, wakes and flyovers from existing recordings. Limit crowded formations to one source per movement type.
- [x] Time collapse sounds to visible hits and distinguish silo launch, Zenith charge and impacts. Keep offscreen launch sites silent.
- [ ] Listen to the mix during a full human battle and check that the settlement alarm stands out on laptop speakers.
- [x] Provide persistent master, music, effects and ambience levels, quick mute and visual cues for important alerts. Start the theme when the landing page is ready. Respect saved mute and resume on interaction if the browser blocks autoplay. Test pause, resume, background tabs and offline playback.

### Online matches and optional services

- [ ] Create private lobbies with invite links, ready checks and shared map settings. Support two to four players, optional computer opponents, teams and free-for-all matches.
- [ ] Validate orders on an authoritative server, enforce fog of war and disable development cheats in competitive play. Define shared pause and speed rules. Test latency, disconnects, reconnection, surrender and consistent results across clients.
- [ ] Offer optional accounts, cross-device cloud saves with conflict resolution and global leaderboards based on verified competitive results. Keep guest skirmishes available.
- [ ] Evaluate a server-side service for optional AI-generated evolution. Protect credentials, cap costs and validate outcomes against simulation rules. Share the same outcome with every player and fall back to local decisions during outages.

**Exit test.** Open the stable URL in a fresh browser, switch languages, play fullscreen and resume offline after an update. Import the save into a second browser. Host a four-player match across two languages, reconnect one player and verify that every client agrees on the winner. Roll back an alpha deployment without interrupting stable matches.

### Multiplayer verification

- [ ] Explore [Specular](https://github.com/specular-org/Specular) during multiplayer development. Model duplicate or reordered orders, disconnects, reconnects and host recovery. Verify at most one debit per accepted order and replay counterexamples in the authoritative simulation.

## Delivery rules and history

Rust owns simulation legality, costs, outcomes and snapshot compatibility. The browser owns presentation and input. Follow the [architecture map](../ARCHITECTURE.md) and [verification skill](../.agents/skills/verify-change/SKILL.md). Add seeded Rust assertions for rules and Chromium coverage for visible player actions. Run `mise run check` and review `mise run mutation` feedback before checking off a milestone.

| Revision | Change |
| --- | --- |
| 1 | Recorded the verified skirmish baseline and proposed M1–M6, including the funded discovery experiment and four-faction target. |
| 2 | Added M7–M9, earlier dependencies, environmental and social change, new professions, autonomous technology and interplanetary contact. All remain proposed. |
| 3 | Introduced the Prehistoric opening, worker construction, building-specific training and deliberate age advancement. Updated outstanding M1–M3 tasks. |
| 4 | Replaced contact losses with sustained attacks and introduced per-building training queues, inspection and range indicators. |
| 5 | Added physical deliveries, group selection, local guards, random map sizes, free-for-all setup and elimination, and the first persistent Citizen records. Split remaining M1, M5 and M7 tasks from completed work. |
| 6 | Added camera controls and speed settings for large maps. |
| 7 | Made left-drag pan by default and kept box selection on Shift-drag. |
| 8 | Completed M1, including field depots, mineral deposits, basic market exchange and live minimap markers. |
| 9 | Added landing menu build information and fixed order handling, shelter feedback and farm reassignment. |
| 10 | Completed M2 construction, engineering, alternative building upgrades and the first water infrastructure. |
| 11 | Reviewed M2 and fixed crew recovery, gate access, wall targeting, first-order rally saves and water warning timing. |
| 12 | Added timed epoch transitions, faction-specific building styles and configurable frontier terrain. |
| 13 | Added terrain proposals, hero progression and research on future epochs, buildings and units. |
| 14 | Added command and selection tooltips, upgrade comparisons, prerequisite checklists and saved recruitment levels. |
| 15 | Added in-match speed controls that preserve pause state. |
| 16 | Added progress bars to active upgrade cards. |
| 17 | Added funded Workshop research, three findings, rival adoption and a persistent journal. |
| 18 | Added parallel studies, discipline proposals, field-tested retrofits, Trail Camps and an autonomous free-for-all regression test. |
| 19 | Completed M3 trials, temporary crossings and mobile workshops. Added paused godmode entry and player-only resource bypass. |
| 20 | Added connected Wall construction and in-place Gates. Repeated the 288 discovery matches with the new costs. |
| 21 | Added diagonal Walls and confirmed demolition of individual structures. |
| 22 | Started M4 with optional exploration, player sight and saved scouting reports. |
| 23 | Added independent rival scouting and compared early raids, tower coverage and timeouts across both map visibility settings. |
| 24 | Connected Towers to Walls, added Bronze siege and veteran retraining, and repeated the paired trials. |
| 25 | Completed M4 battlefield orders, Bronze specialists, Infirmary care, hero records, traffic tests and delivery-route trials. Fixed construction support under fog and Gate targeting. |
| 26 | Added the pre-M5 epoch expansion, design system, 3D rendering and dynamic weather plan. |
| 27 | Refined battlefield materials, movement and the Citizen construction menu. |
| 28 | Began M5 with rival profiles and victory rules. Fixed resource loads, renderer transitions and unit guidance. |
| 29 | Added fixed teams, rival strategy and shared Twin Fords geometry. Aligned race setup with Retry. |
| 30 | Added surrender, recoverable timber and end-of-match records. Fixed team setup and rival targeting. |
| 31 | Added an M5 experiment comparing local decision models with the existing rival AI. |
| 32 | Added the Hall of Heroes, epoch rosters, rechargeable powers and rival hero orders. |
| 33 | Added unit research, advancement requirements and partial refunds for cancellation. |
| 34 | Added ships, aircraft, coastal and air production, vehicle research and movement rules. |
| 35 | Centralized research, gated unit levels and added medical progression and helicopter delivery. |
| 36 | Added epoch wall upgrades, unit rank models and six optional regions with seasonal effects and surveyed cave passages. |
| 36.1 | Added seeded weather fronts, local forecasts, changing light, reduced effects and deterministic replay checks. |
| 36.2 | Added six forecast regional events with optional preparations, mapped danger zones, quiet intervals and resource recovery. |
| 36.3 | Added continuous patrols, aircraft fuel, automatic refueling and Motor Age aircraft carriers. |
| 36.4 | Added crew and mount population costs, housing and tower upgrades, weapon effects and evolving air and naval models. |
| 36.5 | Added Orbital Rift Gates, three expedition routes, equipment rewards, casualties and hostile incursions. |
| 36.6 | Added watch and launch upgrades, targeted missiles, air and sea transports, freight and escorts. |
| 36.7 | Made meteorite impacts lethal and added Nuclear Fission research, reactors and stored energy. |
| 36.8 | Planned power generation, solar upgrades, electric grid evolution, storage, powered services and consequences across the seven forces. |
| 36.9 | Added generation, storage, grid construction, powered industry and defenses with 20 upgrades. |
| 36.10 | Added fullscreen and six interface languages. Planned music, effects and audio settings. |
| 36.11 | Added Space Station upgrades, timed satellite reconnaissance and the Zenith orbital laser. |
| 36.12 | Added campuses, Technology and Humanities research, two autonomous units and machine control failures. |
| Art 1 · 19 December 2026 | Tracked the Twin Fords art passes and replaced painted WebGL crossings with raised timber bridges. |
| Art 14 · 20 December 2026 | Rebuilt tracked artillery and reviewed all fourteen epochs with two repeatable comparison sheets. |
| Art 13 · 19 December 2026 | Furnished all five medical tiers, separated the Drill Yard and Military Academy and connected their entrances to worn paths. Review Grounds in `mise run art:front` at close and field zoom. |
| Art 12 · 19 December 2026 | Added seated lance and bow poses, diagonal trot, shaped horse profiles and fitted tack. Review the approach and attack in Riders with `mise run art:front`. |
| Art 11 · 19 December 2026 | Added the teaching court, observatory and colonnaded Hall of Heroes. Baked sword and pike attacks and marches. Compare Civic and Ranks in `mise run art:front`. |
| Art 10 · 19 December 2026 | Baked marching, shield brace, spear thrust and bow draw on the Citizen armature. Review the 20 ms frames in Drill with `mise run art:front`. |
| Art 9 · 19 December 2026 | Grounded siege axles and combat effects on ramps and decks. Revised construction materials, industrial equipment, clothing, armor, vehicle fittings and sails. Added a crossing replay and model studies in `mise run art:front`. |
| Art 8 · 19 December 2026 | Matched reactions to target IDs, blended mounted turns and revised arrow release, weapon reach and unit markers. Compare the 28-unit skirmish at two zooms with `mise run art:battle`. |
| Art 7 · 19 December 2026 | Added visible battle damage, collapse, repair and cavalry movement. Extended settlement details and seasonal lighting. The [battle preview](../art/battle.html) covers six scenes. |
| Art 6 · 19 December 2026 | Added meteorite breakup, ejecta and cooling, flood foam, fractured ice and cracked soil. Verify exploration boundaries and replay all five scenes with `mise run art:events`. |
| Art 5 · 19 December 2026 | Added two operators per siege engine, distance-based wheel travel, a swinging ram, a counterweighted arm and recoiling guns. |
| Art 4 · 19 December 2026 | Animated the opening fighters, added visible resource depletion and linked building health to epoch advancement. |
| Art 3 · 19 December 2026 | Added reed roundhouses, worn approaches and animated Prehistoric Citizens. |
| Art 2 · 19 December 2026 | Added staged pontoon assembly, ropes, floats and visible withdrawal after traffic clears. |
| 37 | Planned M10 for browser hosting, fullscreen, localization, multiplayer and optional online services. |
| 38 | Added five early discoveries, two advancement requirements, two optional unlocks, research links, workplace details and illustrated handbook checks. |
| 39 | Added the study tree, completed research list and three riverside comparisons. Connected staffed workshops to active training and revised barracks entrances. |
| 40 | Added progressive construction, repair scaffolds, staged collapse and weathering. Illustrated the Workshop at each stage in the handbook. |
| 41 | Connected Depot barriers to incoming loads, revised riverbank plants and grazing poses, and added live delivery checks in three epochs. |
| 42 | Revised walls and gates across the epochs. Added lake and regional vegetation, seasonal shading and weather covers at Depots. |
| 43 | Added offshore fishing and shore attack orders. Revised siege grips, ship wakes and flight turns. |
| 44 | Linked shadows to daylight and revised woodland floors, domestic activity and path surfaces. Added 15 staged settlement views. |
| 45 | Revised infantry movement, hit recovery, cavalry hoof effects and falling rubble. |
| 46 | Synchronized seasonal vegetation with the food year and added four matched Farm views. |
| 47 | Added regional building finishes, residential courtyards and streets. Aligned weather transitions, hoof effects and directional lighting. |
| 48 | Rebuilt frontier landmarks, added marsh mist and volcanic ash, and refreshed the World gallery. |
| 49 | Added woodland clearings, waterbirds, falling leaves and dawn mist. Captured four views for Along the river. |
| 50 | Added pointer-centered zoom, smoother scrolling, distance haze and strategic unit markers. |
| 51 | Added gardeners, workshop details tied to production and three kitchen garden views in the handbook. Gave Bronze Age walls and gates a sloped stone footing. |
| 52 | Updated combat reactions, landing dust and spray, shell impacts and flying debris. |
| 53 | Added directional material lighting, contact shading and matched day and night views at three zoom levels. |
| 54 | Integrated building entrances with slopes and road edges. Added dry and rainy path comparisons across three epochs. |
| 55 | Added regional roofs, loft windows, chimney pots, stair enclosures and side yards. Expanded Residential streets to 16 views. |
| 56 | Added drill shelters, belfry and dome details, market aisles, civic entrances and 16 public square comparisons. |
| 57 | Added quarry and mine carts, press rollers, depot scales and distinct station exhaust. Added four stages of missile impact and three industrial views to the handbook. |
| 58 | Updated the Workshop damage, collapse and ruins comparisons. Added persistent ash, exposed corners and bent frames. |
| 59 | Added drifting rocket exhaust, blast fragments, weather-sensitive dust and temporary ground craters. Added four artillery views to the handbook. |
| 60 | Added temporary ground impressions, roadside grass recovery and movement comparisons in Combat and recovery. |
| 61 | Updated the four time-of-day comparisons. Added terrain lighting from windows and adjusted weather color and drift for night and camera zoom. |
| 62 | Added daytime market activity, cooking steam and notice boards. Visitors and pigeons leave in bad weather. Added close views to Public squares. |
| 63 | Added Landmarks through time, revised civic towers and Temple roofs, and fixed stray turf patches on slate. |
| 64 | Added military building comparisons, rebuilt later Keeps and Citadels, and refined training yards and stable ventilation. |
| 65 | Added Industry through time, rebuilt Ironworks and revised workshop roofs, arsenal hoists, mill exhausts and automation equipment. |
| 66 | Added Fields and harvests, irrigation channels, bucket wheels, mechanized reels and stubble at each food threshold. |
| 67 | Added Quarries and mines, distinct extraction equipment, rolling carts and mineral deposits that recede as Citizens gather. |
| 68 | Added Timber and forestry, mixed tree stands, falling timber, cut stumps, wood stacks and saw equipment across twelve epochs. |
| 69 | Added Roads through time, local resurfacing, wheel wear, drainage, foundation shadows and responsive roadside vegetation. |
| 70 | Added walking shoppers and farm flocks. Gardeners and farm birds now follow daylight and local weather. |
| 71 | Added repair hoists, falling rafters, folded roof sections, drifting smoke and six new Workshop views. |
| 72 | Added 28 views of building entrances, weather and shadow refinements, repair and gate alignment, siege suspension, infantry transitions and deer migration details. |
| 73 | Added a Feudal reference district, a vented Workshop loft, revised outdoor workers and six matched handbook views. |
| 74 | Added Blender hall and housing meshes, a 1024 × 1024 surface map, revised Citizen anatomy and six Feudal building views. |
| 75 | Rebuilt the Feudal Barracks and Temple in Blender. Opened the drill yard sightline and added five handbook views covering both upgrade lines. |
| 76 | Fixed Citizen work targets and Feudal scaffold placement. Added the Market and Depot models and eight trade and repair views to the handbook. |
| 77 | Fitted Feudal fields to slopes, added rails and cart tracks, corrected farmer aim and added harvest and weather comparisons to the handbook. |
| 78 | Varied natural timber stands, added broken branches and axe chips, corrected woodcutter aim and added six forestry views. |
| 79 | Reworked mineral deposits, pick strikes and carried stone and ore. Added eighteen handbook views and tested all three deliveries to a Feudal Depot. |
| 80 | Revised berry gathering and deer movement, added nine food views and inventoried the remaining Feudal building families. |
| 81 | Completed the five Feudal building groups. Added a handbook comparison and checks for model coordinates and Fishery depletion. |
| 82 | Revised mounted units and horses, added a four-scene riding study and compared recurring base models across all fourteen epochs. |
| 83 | Updated field equipment, vehicles and architecture across epochs. Added a group viewer to the manual and repeated the 706 comparisons. |
| 84 | Added downhill foundations and a matched hillside upgrade comparison in all fourteen epochs. |
| 85 | Reviewed housing and industry on opposite slopes at a road bend. Added industrial entrances, loading ramps and clearance checks. |
| 86 | Revised construction and repair scaffolds, collapse and debris on slopes. Added 108 views to the handbook. |
| 87 | Aligned hammer strikes, added loaded carts and raised Depot gates. Added worker silhouettes and 24 handbook views. |
| 88 | Added farm tools and terrain-following beds in all 14 epochs. Expanded the handbook to 70 field comparisons and 28 worker close-ups. |
| 89 | Revised goats, fencing and the milking station. Added 12 pen views and checked livestock animation across all 14 epochs. |
| 90 | Revised deer anatomy, grazing, flight and hoofprints. Matched hunter alerts and visible prey to the assigned herd. |
| 91 | Timed the wolf’s approach to winter food collection. Added retreat animations, six guide views and live checks for lone hunters, pairs and escorts. |
| 92 | Smoothed sight boundaries and restored enemy walking in exploration matches. Added three sight comparisons and checks for hidden terrain and orders. |
| 93 | Revised scout turns, paw contact and winter escort posture. Added four motion studies and updated the wolf comparison. |
| 94 | Restored move markers across fog and tested hidden detours and enemy routes. |
| 95 | Reviewed the architecture across fourteen epochs, refreshed rooflines, working yards, defenses and utilities, and added comparisons for individual upgrades. |
| 96 | Checked turns and stops on both sides, separated moving footwork from firing poses and added four handbook views of the Renaissance volley. |
| 97 | Linked Barracks drills and Workshop tools to production, added barriers during upgrades and showed shoppers carrying produce home. |
| 98 | Added horse grooming and target practice, raised the range shelter and checked recruit exits after upgrades. |
| 99 | Added working research desks, telescope motion and progress on the Workshop and Study Hall tables. |
| 100 | Added occupied treatment bays, a ward patient count, a recovery highlight and the six-priority status review. |
| 101 | Verified both worker roles in 84 views, fixed hammer movement while waiting for timber and followed three live repairs to full health. |
| 102 | Stabilized siege travel on slopes and stopped walls from drawing a new diagonal across a witnessed breach. Added the Twin gates replay. |
| 103 | Moved the opening camera closer, added a smoke cue to working Feudal Workshops and introduced troop shapes and cavalry counts at wide zoom. |
| 104 | Gave mounted attackers room around buildings and changed the skyline of Sail, Industrial and Orbital towns. |
| 105 | Varied the classic river banks, improved the visibility of timber in rain and adjusted boots on slopes and hooves on turns. |
| 106 | Changed early Workshop rooflines and Engineer gear, added worn logging ground and animated waiting mounts. Fixed the furnace glow during downtime. |
| 107 | Closed the non-naval visual pass. Fixed wall orientation on reload and worker movement on arrival. Added the first-time player check. |
| 108 | Gave funded rivals first claim on the epoch price from Bronze onward. Tested reinforcement timing and updated the player handbook. |
| 109 | Rivals recruit against visible threats, withdraw wounded troops from unfavorable fights and check that long-range attack groups have assembled. |
| 110 | Improved siege escort positioning, relief and departure timing. Added per-shot coverage measurements for campaign trials. |
| 111 | Added flanking raids against exposed economic buildings, a regrouping rule for isolated raiders and raid order counts in campaign trials. |
| 112 | Rivals restore critical food and timber supplies after building losses. Added five recovery scenarios and updated the handbook. |
| 113 | Added the all-epoch economy trial and combined study budgets in the guide. Improved renewable timber investment, late workforce growth and last-resident recovery. |
| 114 | Rivals keep local defenders and save longer from Motor through Information. Recorded both sets of duels and updated the manual. |
| 115 | Added completion times and live countdowns to trial reports. All 13 rivals still advancing at match end won by conquest. Retained existing prices and timers. |
| 116 | Prioritized playable historical progression, reliable orders and matched skirmish trials. Recorded baseline results and proposed acceptance tests. |
| 117 | Added historical windows to skirmish setup. Conquest continues at the chosen final epoch. |
| 118 | Added Empire Building, measured first fighter deployment by epoch and compared 50 empire matches with 25 standard controls. |
| 119 | Revised grass, woodland edges and cart tracks. Check deterministic texture detail without changing the map seed. |
| 120 | Added woodland and ridge transitions, adjusted long Empire Building marches and tested population, epoch use and supply recovery. |
| 121 | Extended the Mass driver’s range and sight so a protected crew can break an Orbital Lance position. |
| 122 | Joined off-grid towers with fitted walls, added idle crew orders to Economy and tested siege spending against 36 Orbital starts. |
| 123 | Added founding traditions, competing studies, area guards and rival responses to scouting. Compared 200 matches. |
| 124 | Added crew planning, named guard groups, temporary safe passage and versioned offline scenarios. |
| 125 | Added a seven-cue adaptive score, saved sound settings and a speaker beside both fullscreen buttons. |
| 129 | Traced siege losses before and after departure. Added a night theme, local weather mixes and separate work sounds. |
| 128 | Compared commanders in both camps, adjusted Vanguard hiring, widened prolonged attacks and distinguished new recruits from new designs. |
| 127 | Reviewed all opening epochs, tied Quarry guilds to active work and added fallback crossings and formation positions. |
| 126 | Added positional tools and weapons, river sounds, weather, daytime birds and night insects. |

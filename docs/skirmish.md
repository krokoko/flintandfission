# Skirmish reference

[Play online](https://play.flintandfission.com/) · [Illustrated manual](https://play.flintandfission.com/manual/)

## Play the graphical skirmish

Run `mise run play` on macOS to open **Flint & Fission** in your browser.
The first build downloads the locked Rust crates and needs Rust's `wasm32-unknown-unknown` target. After that,
open `target/FlintAndFission.html` directly to play offline without a server.

Choose **Game manual** on the main menu to open the guide in a separate tab. Keep the game in `target/` beside the repository’s `docs/` directory for this link to work.

Open the [illustrated player handbook](flint-and-fission.html) locally in a browser. It works offline with the adjacent `docs/handbook-art/` folder.
Choose five subjects to compare across epochs, open a picture to inspect its stats, or start with **How to play**.
Use **Notes** to export feedback before moving the file or switching browsers.

Rebuild the handbook with `mise run manual` after changing the game or editing `scripts/handbook.html`.
The task captures the game in Chromium, builds both editions and checks them offline.
To share one file, use `target/FlintAndFission-handbook.html`, which embeds every picture.

For a visual comparison, open **How to play → The river road** in the handbook. Switch between Feudal, Industrial and Information to see the same district in clear weather and rain. Compare idle and active workshops, then follow construction, damage, repair and collapse. Open **Settlement views** for five scenes from dawn to night at three zoom levels. Compare a full Farm across four seasons in **The farming year**. Compare three neighboring Houses across four epochs and three settings in **Residential streets**. See **Along the river** for woodland camps, mist and waterbirds. Run `mise run art:district` to capture all 83 views under `target/manual/`.

Select **Fullscreen** on the landing page or **⛶** next to Menu during play.
Press Escape to leave fullscreen. If the browser blocks it, use its own fullscreen command.

The landing page language selector offers English, Spanish, Mandarin Chinese
(Simplified), Hindi, Modern Standard Arabic, French and Japanese. The game uses your
browser’s preferred supported language until you choose one. Preferences stay
in the browser. Menus, controls and common battle labels work offline.
Untranslated descriptions and events fall back to English.

The landing menu shows the package version, build number and short Git commit.
Full checkouts use the commit count. Shallow checkouts use the commit timestamp,
and source archives without Git show build 0. Local game changes add “modified”.
Run `mise run play` to rebuild after an update.

Select **New game** to configure one to three computer opponents. The default
is a free-for-all. Rivals can raid each other and the last surviving faction wins. The defaults are one opponent, Medium and Normal difficulty on a
fresh install. **Settings → Gameplay** changes the default difficulty.

Choose a **Founding tradition** to develop a civilization. Shared rules leave
these choices off. Look for ◆ on **Economy**. Adopt an Iron charter, add a
Feudal landmark to the founding settlement and choose a Steam reform.
If you start later, the decisions open in order. **Civilization history**
records your choices. Retry keeps the founding tradition and clears the rest.

- Twin Fords and coasts offer **Harbor guild** for 60% faster loaded workers.
  Inland maps offer **Relay house** for 30% faster movement for all workers.
- On either map choose **Masons’ yard** instead to double construction speed
  with an active crew, or **Beacon tower** to add 2 armor to non-vehicle
  fighters within 180 of home.
- Press **Activate** to spend 12 timber for 25 seconds of the selected effect.
  Wait 90 seconds between starts. Steam offers 45 seconds of activity,
  a 55-second interval, or free activation. The change applies to future uses.

Open **Customize rivals** to set each computer’s difficulty, raid pace and
crest. Leave **Match default** selected to inherit the shared difficulty.
Relaxed, Normal and Hard begin military recruitment at 56, 49 and 48
simulation seconds and try again every 8, 7 and 6 seconds respectively. Measured, Standard and Relentless send
idle troops toward a known target every 16, 8 and 4 seconds respectively.
Standard opponents rotate among four strategies based on map seed and seat.
Vanguards keep recruiting, Wardens prioritize an early tower, Scholars save for
the next epoch and Pioneers try earlier outposts. Measured opponents favor
defense and Relentless opponents favor recruitment. The final score shows
each rival’s strategy. The clock controls change playback for everyone. Crests identify factions
on visible camp labels and in the selection panel.

Rivals remember spotted firing positions for up to a minute. They can
group attackers, aim siege engines at defenses and recruit counters to
visible troops. Wounded, outnumbered fighters can retreat. Two field losses
within 14 seconds pause new land assaults for 12 seconds while home defense
continues. Rivals also prioritize farms as food runs low and grow their
workforce once their settlement is defended. When a rival loses its last
citizen, it prefers an available settlement with fewer visible attackers
for the replacement. A lone survivor can finish an abandoned farm and
switch from lumber to food to rebuild the workforce.

Before Bronze, rivals normally group four fighters to flank a spotted
defense. From Bronze onward, siege engines and an available escort can
attack the firing position while raiders approach the settlement from
the other side. Recent losses influence the next assault for 90 seconds.
A fresh report of fortifications favors siege upgrades after mandatory
research. A struggling farm economy favors Irrigation if offered.

Rivals can replace a nearly depleted field while it still has up to three
loads remaining. A Bronze town low on local timber can spend 55 food on
a Coppice before rebuilding military facilities. From Bronze onward, a town
with four or more citizens and at least 100 timber can support a second field
when local food runs low. It uses the next epoch’s food cost as the target
and can move a lumberjack to farming.

Rivals use the last epoch transition as a planning clock. After advancing,
they prioritize consolidation for 45 seconds unless threatened or racing.
Once they have an army and meet the next epoch's prerequisites, they alternate
saving for advancement and reinforcing. Scholars save longer than Vanguards.

From Bronze, rivals with six citizens and surplus food and timber can spare
one miner. Wardens favor stone for towers, Vanguards favor iron for weapons,
and Scholars and Pioneers favor gold for market upgrades. Markets can sell
surplus food or wood to buy the other during shortages. A lone survivor can
finish an abandoned field or Coppice.

On medium and large maps, a rival can build a forward Barracks at an outpost
closer to a known target. Reinforcements favor short queues, then proximity
to the front. A visible siege engine or three nearby fighters from the same
opponent can trigger interception before they reach the home defense line.
Rivals compare sightings one second apart. Groups closing by more than five
map units can trigger an alert up to 160 units earlier. Passing groups lose
that extra attention once their direction is clear. Close threats and siege
engines still draw defenders. Remote outposts respond to lone attackers
within 160 units without interrupting the capital’s plans. An outpost can
call a guard within 600 units only when it is the guard’s nearest operating
settlement. The capital can still recall troops in an emergency.

**Siege columns** become available to Bronze and later rivals after five
minutes on medium and large maps. Against a known settlement at least
1,500 units away, they can pay for a siege engine, assign a nearby melee
guard and ranged escort, and replace fallen escorts. Small parties wait
for reinforcements with a release opportunity every fourth wave. After
15 minutes, recent field losses can prompt a wider flank. Shield Guards
ordered to escort a moving engine try to screen it from the front.
When the engine stops or has a building in reach, a guard turns toward
the nearest visible hostile ranged threat in firing range. It aims for
a point up to 18 units from the crew. Crossings and blocked positions
still use ordinary follow orders.

Between launches, a moving engine can recruit idle escorts within 210
units. Within 240 units of a working forward settlement or barracks, it
can call reinforcements from 550 units away and pause for a wave if the
new party is still catching up. Release waves skip this pause.

A damaged engine with no assigned escort at least 2,000 units from home
can recruit one passing soldier within 210 units. Their route endpoints
must be within 80 units of each other. This preserves troops committed
to other targets or special orders.

**Emergency timber** applies to every faction. If food and timber are both
below 20, both starting woods are exhausted, and you have no farm or coppice
(including foundations), keep an idle citizen within 150 units of a working
settlement. After 60 seconds without timber income, one citizen can reclaim
up to 16 timber and carry it home. This checks every 10 seconds, stops at
20 stored timber and waits during advancement or a pending timber delivery.
A second delivery can fund a farm. You still need to order its construction.

Choose **Teams → Fixed teams** and assign each computer to a team under
**Customize rivals**. You command Azure on Team 1. With three computers
the initial setup pairs you with Amber against Crimson and Violet. You can
change those assignments before starting. Keep at least one opponent.
Allies cannot attack each other. Each controls its own workers, economy,
research and scouting. The best surviving epoch on your team counts toward
the race and timed challenge. If your founding settlement falls while an
enemy remains, your game ends in defeat.

Rivals consider travel distance and observed defenses when picking raid
targets. Reports of defenders lose weight over time. A nearby threat can
recall up to four fighters. Prosperous rivals can pay for two additional
Settlements near distant supplies. When offered a choice at the spring flood,
Crimson favors Hydraulics, Amber favors Irrigation and Violet favors Spans.

Choose one **Victory** condition for all factions.

- **Conquest** ends when only one faction or team has founding settlements left.
- **Next epoch race** also ends when a surviving faction completes the next
  epoch. This option is unavailable in the Orbital Age.
- **20-minute challenge** compares the completed epochs of surviving factions
  at 20 minutes of simulation time. The highest epoch wins.

Elimination still applies in every mode. A tie for first that includes
you is a draw. Saves and Retry preserve the objective and rival profiles.

**Pause → Surrender** ends the match after confirmation. This clears the
current autosave and keeps named saves. At match end, compare losses and
discoveries, select a nation to inspect its resource flows, or scroll through
the timeline. Received includes trades and refunds. Starting stores are
excluded. For older saves, recording starts when the game is imported.

If a faction falls while others keep fighting, its surviving units disband.
Send a Citizen to a visible salvage pile with right-click. A completed
building can leave half its timber cost, up to 16 timber. The first idle
Citizen there carries it to a depot. Building over the pile clears it.

| Map | Dimensions | Area relative to Twin Fords |
| --- | --- | --- |
| Small | 2,880 × 1,320 | 1× |
| Medium | 5,760 × 2,640 | 4× |
| Large | 10,080 × 4,620 | 12.25× |
| Twin Fords · Classic | 2,880 × 1,320 | 1×, one rival |

New generated maps assign the starting districts in a seeded shuffle.
Medium and Large games with three or four factions compare 16 alternative
layouts to reduce differences in distance to the nearest two rivals.
The closest pair never starts closer than in the original draw. Terrain
and travel times can still vary. Loading an older save keeps its original
map. Starting over with the same seed uses the current generator.

Leave **Map seed** empty for a random battlefield. Small, Medium and Large
vary the starting positions, deposits, forests and lakes. Each faction has a
clear starting area and comparable access to food and wood. Classic keeps
the original river and two crossings. Hover over the map title to see the
seed. Enter that number with the same size, terrain and opponent count to replay the
layout. **Retry** reuses the match settings.

**New game → Map visibility** defaults to **Unexplored**. Your settlement
and people reveal nearby land on the battlefield and minimap. Send a Canine
Scout into the dark to see farther than a Citizen. Moving the camera alone
reveals nothing. You can place buildings on dim, previously explored ground.
Citizens walk there to build. Scout black terrain first, including every new
section of a wall. Choose **Fully
revealed** for a live view of the entire map. Earlier saves keep that view.
In **Unexplored**, each computer trains its own Canine Scouts and searches
for settlements. Expect one scout on Small or Twin Fords and up to two on
larger maps. A rival can raid a building it remembers, even after you
demolish it out of sight. Its scouts must revisit the location to update
the report. Rivals do not share discoveries. Older Unexplored saves retain
your discoveries and start computer scouting with empty reports.

Open **New game → Terrain & coast** on any random map. Choose mountain,
tree and lake density. These features block travel and construction. Sand
changes the ground cover from grassland to dunes or desert without changing
speed or yields. A northern coast adds 420 map units to the height above,
or 720 for a deep coast. Choosing islands enables a coast automatically.
Each island has a walkable causeway and room for buildings. Choose no ocean
to remove the islands. Twin Fords keeps its original layout.

**New game → Weather** defaults to Dynamic fronts. The upper-right forecast
follows the center of your view. Pan ahead to check a route. The arrow shows
wind direction and the pale band on the minimap shows the front in explored
territory. The first front enters after 24 game seconds. Each front takes
52 seconds to cross the map and affects each location for 26 seconds.

| Front | Scouting radius | Movement speed |
| --- | --- | --- |
| Rain | −15% | −10% |
| Fog | −40% | Unchanged |
| Wind | −5% | −5% |
| Snow | −25% | −20% |

These modifiers apply locally to every faction. In Unexplored matches,
automatic pursuit and fire require a live sighting by your faction. A scout
can spot enemies for a tower even when fog cuts the tower’s own sight.
A revealed map stays revealed.
The map seed and saved clock reproduce the fronts on retry and resume.
Choose **Clear skies** to disable fronts and changing light. Older saves
keep clear skies. **Settings → Gameplay → Weather effects** follows your
system motion preference by default. Reduced motion removes particles and
softens the lighting without changing the rules.

**Regional outlook.** New Dynamic fronts matches also cycle through six
events in a seeded order. Each three-minute cycle starts with 90 seconds
free of regional events. The upper-right card then gives 40 seconds of
warning before 30 seconds of activity and 20 seconds of recovery.
Local fronts and terrain seasons continue independently.

Use **Locate** to inspect a marked zone without revealing hidden terrain.
During the warning, spend **8 timber** once to prepare your faction, or
respond through orders. Rivals pay the same price. Saving preserves your
choice. Rivals check their gathering jobs and travel routes during the
warning before spending on protection. Clear skies and saves from before
Build 55 keep regional events disabled.

| Event | Free response and recovery | Prepared effect |
| --- | --- | --- |
| Drought | Food loads halve. Switch jobs until berry patches regain up to 75 food. | Water stores prevent the drought penalty. |
| Flood | On Twin Fords, evacuate the blue zone during the 40-second warning. The north ford closes for 30 seconds. Routes divert south. Dry maps skip this event. | Planks prevent the 35% ground slowdown. |
| Shifting ice | Follow the moving belt east after it passes. | Cleats prevent the 35% ground slowdown. |
| Forest recovery | Keep old plots open. Timber patches regain up to 100 wood. | Planting adds 24 timber to stores. |
| Meteorite | Evacuate the 180-unit ring. Impact destroys units, buildings and deposits in the ring once. Return immediately afterward. | Recover 24 ore. The crew cannot shield the area. |
| Mineral depletion | Pause mining to avoid losing up to 6 extra units per pickup. Seams regain up to a quarter of capacity. | Bracing prevents extra losses. |

For ice and flooding, the dashed warning gives way to frost and water as the event starts. The minimap shows the exact slowdown zone throughout the event.

Returning deposits never exceed their original capacity. Building on an
exhausted plot prevents it from growing back.

The six optional regions can be combined. See **How to play → Reading the landscape** and the **World** gallery in the handbook. Hover open ground in an explored region to see its boundary and effects. Seasonal hazards give 20 seconds of warning and cannot reduce anyone below 1 HP.

| Region | How to play |
| --- | --- |
| Floodplains | Farms carry 8 extra food per trip before irrigation. The last 20 seconds of each 120-second season halve unprotected harvests. A Gauge gives 45 seconds of warning. Move people uphill or build a stone wall here as a levee. Adopting Irrigation protects people and crops. |
| Swamps | Heavy troops move at half speed off the planks. Park an idle Citizen here to gather herbs. Every 10 seconds, allies in the marsh recover 2 HP instead of losing 1. |
| Volcanoes | Mine stone, iron and gold. Evacuate before ashfall stops gathering and training for the last 20 seconds of each 150-second cycle. |
| Snow and tundra | Winter halves farm loads for 40 seconds every 120 seconds. A local House protects people for 2 timber and 1 food every 10 seconds. |
| Cliffs and plateaus | Gain 100 sight on high ground. The north face blocks traffic. Approach from either flank. |
| Caves | Visit each mouth with a ground unit to reveal its deposits. Once both are surveyed, stand at one and right-click the other. Loaded workers finish delivery first. A hostile wall or gate within 90 of either mouth closes the passage. Keep both approaches in sight to check for a blockade. Units stay above ground and can retreat overland. |

Select **Start game**. Use **Fit** for an overview and **J** to select your
founding settlement and return to it on a random map. The clock starts
with your first order. **Menu** freezes the current match until you resume
or confirm a restart. Select **1×**, **2×** or **4×** beside **Pause** to change
simulation speed without resuming a paused match. The highlighted speed
also updates **Settings → Gameplay**, where ½× and 1.5× are available.
Settings for game speed, scroll sensitivity and route
visibility are saved in the browser when local storage is available.
Open **Settings → Controls** for illustrated keyboard and mouse bindings.

## Saving and resuming

Once you issue an order, Flint & Fission automatically saves the current match every
minute of active play, regardless of game speed. Opening the menu, hiding the
tab or closing the page also triggers a save. A small **✓ Autosaved** notice
appears in the upper right after a successful write. A forced shutdown may
prevent the last write.

- **Resume game** returns to the current battle or restores the latest autosave
  after reopening the game.
- **Menu → Settings → Saves** lets you create named saves and load, rename or
  delete them. Loading a save during a battle requires confirmation.
- Each battle has its own rolling autosave. Separate tabs can continue independently.
  When a battle ends its autosave is removed. **Retry** uses the same seed. **Share** previews the result, final epoch and elapsed time. You can copy the text or open a social app.
  Use **Load game** for a named save or another unfinished battle.

Saves use local browser storage. Reopen the same file in the same browser
profile. Moving the file, clearing browser data or using private browsing
can make saves unavailable.

## Developer cheat

Pause with **P** or **Pause**, then type `godmode` while paused. No text
box or Enter key is needed in the graphical game. A confirmation names
the cheat and its effect. Resume to see ∞ for food, timber, stone, ore
and coin. In the terminal, submit each of `p`, `godmode` and `p` with Return.

Only the human faction gets unlimited resources. The game still requires
workers, time, population capacity, real research evidence and legal sites.
The cheat persists in that match’s saves. New games and retries start clean.

## Research and discoveries

Open **Research** to compare projects while the battle runs. Hover or focus
a square to inspect its cost and effects. Click to select it, then use
**Start research** or **Purchase** to pay. Stars mark the studies needed for the next epoch. Click a study above the cards to inspect it without paying. Completed improvements survive the loss of their building.

- **Study tree** links requirements to studies and their results. Select an underlined prerequisite to inspect it. Future discoveries are visible even when you cannot start them yet.
- **Completed** lists earned discoveries and the highest researched level for each upgraded unit. The active project remains visible.
- **Units** lists only unit upgrades. Select a unit to see its training technique and attack and defense changes.
- **Technology** starts with Firekeeping, Seed saving, Goat herding and Basket weaving. Campus technologies join this tab from the Atomic Age.
- **Humanities** covers philosophy, public arts and civic oversight.
- **Energy** covers nuclear fission.
- **Medical** offers care and transport improvements.
- **Equipment** sells Armour, Specialists and Carts.
- **Spring flood**, **Study Hall** and **Trails** retain their own workers and timers.

The [early discoveries](research-progression.md) each cost 30 food and 20 timber and take 12 seconds at the teaching site. **Basket weaving** adds four food to berry loads. From Copper, **Alloying** adds four ore per trip and **Temple chants** unlocks Prophets. From Bronze, **Charcoal burning** adds four timber per trip. From Classical, **Torsion springs** unlocks Ballistas.

Pay for Alloying and Charcoal burning separately from the unit studies needed to advance. You can do the two studies for a transition in either order. A later start skips earlier requirements. Optional unlocks still require research.

Select a working Workshop and open **Research → Spring flood** to study the spring flood.
**Fund study** spends 30 food and 25 timber. A Citizen travels to the desk,
then works for 20 game seconds. Training there waits. If staffing is lost,
assign a replacement. Rebuild a destroyed Workshop to resume. Cancelling
returns the displayed unused share, rounded down per resource.

Completed deliveries shape the two findings. Funding locks the evidence
and pair even across cancellation and reload. Deliver at least 16 ore
before first funding to include Hydraulic Tools. Bank both options for
later or permanently adopt one. The journal keeps the alternative visible.

- Irrigation adds 8 food per Farm or Fishery load before pollution. Deposits still run out.
- Modular Spans turns working friendly Gates into drop-off points and speeds troops and scouts by 50% within 185 units.
- Hydraulic Tools adds 16 ore per load within 150 units of a working Workshop. Only the strongest local bonus applies.

Select the Gate or Workshop to see its reach. Taking it out disables its bonus.
In the terminal use `study f` to fund, `study s` to staff, `study x` to cancel,
`study b` to bank and `study 1` or `study 2` to adopt.

### Running parallel projects

Open **Research → Study Hall**. Adding a Hall to a Temple costs 25 timber.
Training assigns a Citizen as Scholar for 15 seconds after arrival, costs
20 food and 15 timber and pauses that Temple’s queue. The Workshop keeps
running. A reassigned or lost Scholar can be replaced. A destroyed Hall
needs rebuilding. Cancelling refunds the unfinished share.

Choose one discipline permanently. Stoneworking adds 8 stone per trip.
Trailcraft increases Canine Scout speed by 20%. Field logistics splits
these bonuses and depends on a working Hall or Trail Camp. A completed
survey before funding selects a Camp for the seeded proposal. A building
hit shifts the split to 6 stone and 5% speed. An optional local advisor
can propose a different legal mix. It requires an already available browser
model. Unsupported browsers, invalid output and timeouts use the seed.

Under **Research → Trails**, add a Trail Camp to a House for 20 timber.
Assign a Pathfinder for a five-second survey. For 45 seconds, loaded
workers within 190 units of the operating Camp travel 25% faster.
Scholar and Pathfinder are temporary Citizen jobs recorded in their histories.

After choosing a discipline and a flood finding, prove the finding in play.
Fund the follow-up at the Hall for another 20 food, 15 timber and 15 seconds.
Select the target and install the design for 20 timber. The drawer identifies
the default target if you have no compatible site selected. Only one site
can carry the design. Losing it allows a new installation at full price.

| Finding | Field test after adoption | Equipped building |
| --- | --- | --- |
| Irrigation | Deliver a Farm or Fishery load | Seed garden on a Farm gives +16 food per trip |
| Modular Spans | Move troops or a scout in a Gate’s radius | Relay gate grants +75% speed |
| Hydraulic Tools | Deliver ore collected near a working Workshop | Precision works grants +24 ore per trip |

These totals replace the original bonus at that site. Other sites retain the base discovery.
Terminal orders use `study h` for a Hall, `study j` to fund or restaff,
`study q` to cancel, `study m`, `study t` or `study v` to choose a discipline,
`study u` to install, `study c` for a Camp and `study p` to survey.
Append a building ID to prefer that site.

### Temporary crossings on Twin Fords

Adopt Modular Spans, train an Engineer at the Workshop and open
**Research → Trails**. Choose **Deploy North** or **Deploy South**.
Select an eligible Engineer first to give them priority. A reusable mobile
workshop costs 15 timber per Engineer. A shared deck costs another 10 timber
and takes 10 seconds to assemble once the Engineer reaches the bank.

Interrupting the Engineer pauses the work. Reassign an Engineer or cancel
to recover the unused share of the deck timber. The kit stays with its owner.
Both factions can cross for 90 seconds. Right-click the deck with selected
units or order them across the river to use the shorter route. Spans troops
move 50% faster on the deck. A rival can attack the crew or use the completed
crossing. When time runs out, incoming traffic reroutes and units already on
the deck can finish crossing. Only one temporary crossing can be active.

Terminal orders are `study n` or `study d` to deploy or resume and `study y`
to cancel. Run `mise run balance` to repeat the [paired economy trials](m3-balance.md).

## Citizen records

Select one Citizen and open **Citizen record**. Each record shows home,
occupation, employer, affiliation, lifetime resource deliveries and
the last eight events. Citizens start independent. The first resource they
deliver 48 units of determines their craft affiliation, Growers or Foresters.
It persists across job changes. Losing a home moves the record to the nearest
surviving friendly center. These early affiliations have no combat bonuses.

## Playing the skirmish

Each side begins in the **Prehistoric Age** with one Settlement, five Citizens,
75 food, 110 timber and no army. The original Settlement remains the victory
target even after it becomes a Town Center or Capitol.

Click the epoch button for approximate dates, new buildings and the featured study.
The [historical reference](epoch-history.md) explains the period choices and game conventions.

Each epoch adds 5% of a building’s base HP. The game rounds the cumulative
bonus down to whole points. Upgrading the Settlement to a Town Center and
then a Capitol adds 10 HP each time. Missing HP stays the same. A Settlement
at 70/100 becomes a Town Center at 80/110.

Timber, berries, deer herds, stone, iron and gold visibly dwindle at 75%, 50% and 25%
of their starting supply. Collecting the last load clears the site.

1. Select a Citizen and right-click berries or deer for food or a marked woodpile for
   timber. Hover over a resource to see what remains. Citizens carry up to 16
   units to the nearest reachable friendly Depot, Settlement, Town Center or Capitol.
   Only deliveries count. Citizens finish deliveries before changing jobs and
   repeat trips until the source disappears. A basic farm starts with 240 food.
2. Shift-drag to select a group or add to it. Shift-click to toggle individuals
   or press **Z** for all Citizens. Choose **Hunting Camp (B)** and click clear ground. Materials are
   paid once. One worker takes ten seconds on site. Workers arriving later add
   their labor. Right-click the foundation to join or send everyone elsewhere
   to pause construction. **Esc** cancels placement before payment.
3. Select the finished Hunting Camp. Train a Clubman with **N** or a Rock Thrower
   with **R**. Recruits wait by the building. Idle fighters approach enemies
   within 155 map units, including hostile buildings. Press **A** to select mobile units
   other than Citizens. Right-click ground to move, a ford to cross, or the
   rival settlement to attack. Use fighters or siege crews to damage the base.
4. Select your founding Settlement with **J**. Train a Citizen with **C** or a
   fast Canine Scout with **D**. Houses raise capacity by five. From Copper, a completed
   Temple trains a Priest (**I**) to heal allies or a Prophet (**K**, after Temple chants) to damage
   nearby enemies every four seconds. Towers defend nearby ground automatically.

With Citizens selected, use **V** for another Settlement, **H** for a House,
**B** for a Hunting Camp and **F** for a Garden Plot. From Copper these
become the Barracks and Farm. **T** and **M** unlock the Tower and Temple.
Farms provide another gathering location. Click overlapping units repeatedly
to cycle selections.

To explore the map, hold the **arrow keys** or move the pointer to a window
edge. **Left-drag** to pan, or drag with the middle mouse button.
Click the minimap to jump or drag across it to follow a route. Scroll to zoom toward the pointer. At wide views, circles mark workers, diamonds mark other units and stars mark heroes.
**Settings → Gameplay** has four camera scroll speeds for keys and edges,
plus a separate edge-scrolling toggle. These controls work while paused.
Use **P** to pause. **Esc** clears selection or opens the menu.

On the minimap, **squares** mark buildings and **dots** mark people and troops.
Larger dots are military or support units. You are blue. Rivals are red,
amber and violet. The pale outline shows the camera. In Unexplored mode, black means unvisited
and dim terrain means out of sight. Enemy units disappear outside sight.
Hollow squares and grey dots mark remembered buildings and deposits.
Hover over their battlefield markers for the last sighting time. Saving
preserves discoveries. Retry starts exploration over.

### Feeding a prehistoric camp

Zoom in on your Settlement to see a cook tending the communal fire.
Food baskets and timber piles reflect your faction’s reserves. Each basket
represents up to 50 food and each log up to 35 timber, with room to show
four baskets and six logs. The cook is scenery and uses no population.
A House starts as hide shelters and gains a thatched roof when upgraded.
Watch for smoking racks at Food Caches and permanent Town Centers after
Firekeeping. The cooking fire alone does not preserve deliveries.

- Right-click deer with a Citizen to hunt. Berries and deer each start with 300 food.
  An operating Hunting Camp raises the deer load from 16 to 24 across your faction.
  Extra camps do not stack. Carts later add 8 to either load.
- Select a finished prehistoric Hunting Camp and press **H** to select its two
  nearest idle Citizens. Right-click a herd. When two or more of your Citizens
  hunt the same herd within 72 map units, each carries 4 extra food.
- Through Copper, winter wolves cost a lone hunter 1 HP per pickup and halve
  the load. Wolves leave at least 1 HP. Send a second hunter or keep a friendly
  dog or fighter within 95 units of the herd. An escort protects the hunter
  without adding the party bonus.
- Gather 16 stone, select a **Toolmakers’ Camp** and press **5** for **Flint tools**.
  This one-time purchase adds 4 to every Citizen deer and timber load for your
  faction. A party with tools, a camp and Carts can carry 40 food per hunter.
- Open **Research → Technology** at the Teaching Hearth. **Firekeeping & smoking**
  costs 30 food and 20 timber and takes 12 seconds. It shares the research slot
  with Stone hafting, which remains the required study for Copper.
- With Firekeeping, each Citizen food delivery at a **Food Cache (L)**, Town Center
  or Capitol yields an extra quarter, rounded down. A load of 24 takes 24 from
  the herd and adds 30 to stores. A basic Settlement takes the same delivery
  for 24. Check which drop-off is closest before placing a cache.
- Follow the herds by building caches near fresh supplies. **Pack up** an intact,
  unupgraded cache before Copper to recover 12 of its 25 timber. Pack before
  upgrading the Settlement if you plan to move. Within 220 units of your
  operating Town Center or Capitol, caches lose their packing refund, herds
  are safe from wolves and saved seed restores twice as much food.
  The starred research and the settlement upgrade are separate purchases.

### From stone tools to bronze casting

Zoom in on a Hunting Camp to see a stretched hide being scraped. At the
Toolmakers’ Camp, the artisan alternates between striking stone and shaving
a wooden shaft. Buying Flint tools adds blades to the bench. Researching
Stone hafting at the Teaching Hearth fills the rack with handled tools.
You can buy flint and study hafting in either order.

The same Workshop gains a clay furnace in Copper and a casting yard in
Bronze. Research Copper toolmaking and Bronze casting at the Craft Circle
to see the new tools and, in Bronze, the crucible pouring into molds.
These scenes illustrate existing orders and research. The artisans are
scenery and consume no population or extra materials.

### Following the food seasons

Open **Economy** or hover over **Food** for the current season and time left.
One year lasts 120 game seconds. This cycle continues across epochs and runs
independently of local weather. The table shows ordinary Citizen loads before
carts and weather effects.

| Season | Berries per trip | What to watch |
| --- | ---: | --- |
| Spring | 16 | Saved seed restores up to 120 food near town or 60 elsewhere on operating plots. |
| Summer | 20 | Pick ripe berries while you can carry more. |
| Autumn | 16 | Deer move toward winter grazing late in the season. |
| Winter | 12 | Guard hunters against wolves through Copper. Herds return before spring. |

Outside migration and winter, approaching hunters can startle deer within
90 map units. The herd bolts up to 36 units along its trail, settles while
hunters catch up and returns when they leave. Keep the hunting order active.
Citizens follow moving deer automatically, strike with a spear, dress the
animal and carry the meat home.

Choose **Ruin density** in New game. Standard places 3 ruins on Twin Fords,
5 on Small, 8 on Medium and 12 on Large. Sparse halves the number and
Abundant adds half again, rounding up. None removes both ruins and guards.

Look for gold diamonds on the minimap. Red diamonds mark defended ruins.
Right-click a guard with fighters to attack it. Once all guards fall,
right-click the ruin with a Canine Scout. The first scout claims it once
for its side, regardless of who cleared it. A grey diamond means it is spent.

| Ruin | Possible defenders | Reward |
| --- | --- | --- |
| Abandoned Treasury | Bronze scorpion | 24 coins |
| Ancient Library | Ash archivist | Research runs 20% faster for the rest of the match |
| Forgotten Fortress | Two undead sentries | A working Tower at half health. Send workers to repair it. |
| Sacred Sanctuary | Stone colossus | Four extra population slots, up to 12 |
| Lost Settlement | Two grey wolves | Two citizens join at the ruin and count toward population |

After the first library or third sanctuary, further claims of that type
pay 24 coins instead. The guards stay near their posts, even in practice.

The autumn migration covers up to 96 map units. Early in winter, wolves can
drive an unprotected herd up to 36 units back toward its spring ground.
A hunting party, an escort or a nearby town holds the herd in place during
the drive. Protection against damage still requires your own companions or
town. Buildings, other supplies and terrain can shorten the route.
Hunters carrying meat finish the delivery first.
Moving a herd preserves its remaining food. Once a herd runs out, Citizens
look for other food as usual.

At the **Teaching Hearth**, open **Research → Technology**. These optional studies
each cost 30 food and 20 timber and occupy the research slot for 12 seconds.

- **Seed saving** needs a finished Garden Plot. Leave some grain standing to
  renew the plot at the start of spring. Its maximum stays at 240 food or
  360 after upgrading. A fully harvested plot disappears.
- **Goat herding** also needs a Hunting Camp. Each operating garden or farm with
  at least one assigned Citizen produces 2 food from milk every 10 seconds. This
  goes straight to stores. Spread workers across plots to get more milk.
  Neither study affects fisheries.

### Managing workers and supplies

- Press **.** or click **Idle** to cycle through idle Citizens and center the
  camera on each one. When a source runs out, workers search up to 340 map
  units on the same bank for another of that type. Check Idle if none is available.
- Press **G** with Citizens selected to shelter them at a reachable friendly
  settlement. They carry supplies with them and are protected once inside.
  Select the settlement and press **X** to release them. **X** also sends
  selected workers back to their previous job if it still exists.
- If all Citizens die, queue a free replacement at a settlement. It takes
  four seconds. Only the first replacement is free while the population recovers.
- Open **Economy** for stock, loads in transit and deliveries over the last
  60 simulation seconds. Build a **Food Cache** (later **Depot**) with **L** near supplies for 25 timber.
- Right-click a stone quarry, iron mine or gold mine to work it. Gold yields
  coin. Spend 24 stone at a Tower for 30 extra HP (45 for a Bastion)
  or build Barracks and spend 24 ore in **Research → Equipment**
  for 2 extra HP on future Clubmen and Rock Throwers. Basic defense needs neither.
- From Copper, build a **Market (Y)** for 35 timber. Sell 16 goods for 6 coin or buy 16
  for 10 coin. Use **Research → Equipment** to hire specialists for 20 coin to raise mineral loads from 16
  to 24. Research carts for 30 coin for the same increase in food and timber.
  Trades and these upgrades are immediate.

### Reading the command bar

Hover over the **ⓘ** in the top-right corner of a lower-bar card or focus
it with the keyboard. This also works when an order is locked. Clicking the information
button never buys anything. Press **Esc** to dismiss the bubble.

- Unit cards show role, health, attack, defense and relevant ranges. A
  selection of several units shows a count by type. Training previews use
  current bonuses. A recruit receives its final stats when it spawns.
- Regular combat units show their research level and recruitment epoch separately.
  Research raises the level of the entire unit type. Combat awards no experience.
- Building level follows the local upgrade path. Compare the Barracks
  upgrade to a Guard School with the alternative Marksmen’s Lodge. Hover
  over the icons for **Reinforce** and **Upgrade** on a Tower to compare durability and
  weapon, damage and range. Reinforce costs 24 stone and adds 30 HP to a basic
  Tower or 45 HP to any upgraded Tower. You can reinforce before or after upgrading.
- At a settlement, hover over the **ⓘ** on **U** or **E** to see the status of each
  prerequisite and current food and timber against the price.

### Building upgrades and engineering

Select a Citizen and choose a building category from the dropdown above the command bar.
**Tab** cycles through the available categories. Guilds and Industry appear in later epochs.
Place a **Workshop (W)** for 40 timber. Select it and press **9** to train
an Engineer for 25 food and 10 timber. Engineers can do ordinary work too.
Look for the gold helmet. **Z** includes Engineers.

- **Cancel** a foundation with **−** after selecting it. The card shows the
  current [partial refund](#unit-research-and-cancellation).
  Additional builders work together with diminishing returns.
- **Repair** a damaged building by selecting workers and right-clicking it.
  Crews stop when construction or an upgrade finishes. Order repairs separately
  to spend timber on damage taken during the work.
  Every half second on site costs one timber for the whole crew and restores
  2 HP per Citizen or 4 per Engineer, up to 8 HP. Work waits for timber.
- **Rally** recruits by selecting a producer and right-clicking open ground.
  The flag shows the destination. Press **/** to clear it. Open **Economy**
  to see food and timber already paid for waiting and active recruits.
- **Upgrade** a completed building with **0**. Read its preview above the
  command bar. The building keeps its location, owner, damage percentage and
  compatible orders. Training pauses for eight seconds. Right-click the site
  with Engineers to speed it up. A gold pennant marks completion.
  During the upgrade, the card shows the destination building, completion
  percentage and a gold progress bar. Settlement progression still uses **U**.

| Building | Upgrade | Timber | Effect |
| --- | --- | ---: | --- |
| House or Depot | Longhouse or Freight yard (Storehouse in Prehistory) | 20 | Five more beds |
| Farm or Fishery | Irrigated field or Fish pens | 15 | 120 additional food |
| Hunting Camp or Barracks | Hunters’ lodge or Guard school | 30 | Twice as fast for both troop types |
| Barracks, **6** | Marksmen’s Lodge | 35 | Double speed, Rock Throwers only, +3 HP |
| Temple | Sanctuary | 25 | Double training speed |
| Workshop | Foundry | 30 | Double speed, one pollution per Engineer |
| Workshop, **6** | Cooperative | 30 | Five more beds, normal speed, no pollution |
| Market | Exchange | 25 | Sell a lot for 8 coin |
| Tower | Bastion | 30 | Five damage per shot |
| Watchpost or Gate | Signal tower or Gatehouse | 25 | Fire at enemy units, then buildings |
| Wall | Stone wall | 20 | Double health |
| Quarry or Mine | Stoneworks or Refinery | 25 | Increase nearby load bonus from 8 to 16 |
| Ballista | Heavy ballista | 35 | Ten damage per shot against buildings |
| Gauge | Beacon gauge | 20 | Warn of nearby enemies |
| Settling pond | Filter beds | 25 | Double cleanup |
| Assembly hall | Council hall | 30 | Five more beds |

Select a completed Tower and choose **Upgrade** to fit the next weapon.
Each step takes eight seconds without Engineers. The tower stops firing
during work. The ring shows its current reach. HP values below are base values before Reinforce and epoch scaling.
Every building gains 5% of its base HP per epoch after Prehistoric, rounded down once on the total bonus. Settlements also gain 10 HP per local center upgrade. A Copper Tower starts at 47 HP and a Classical ashlar curtain has 384 HP.
Flak Towers and later refits, Radar Masts and later watchpost refits, and Laser Towers can target aircraft. Earlier towers and Gatehouses cover ground and water. Riflemen provide mobile air defense before Flak Towers unlock.

| First epoch | Tower | Weapon | Timber per upgrade | Base HP | Damage | Range |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Copper | Tower | Sling stones | — | 45 | 3 | 155 |
| Copper | Bastion | Arrows | 30 | 67 | 5 | 155 |
| Classical | Scorpion Tower | Torsion bolts | 40 | 90 | 7 | 175 |
| Feudal | Fire Keep | Incendiary arrows | 50 | 120 | 9 | 195 |
| Renaissance | Culverin Fort | Cannon | 65 | 155 | 12 | 215 |
| Industrial | Gun Battery | Shells | 80 | 195 | 15 | 235 |
| Motor | Flak Tower | Twin autocannons | 95 | 240 | 18 | 255 |
| Atomic | Missile Silo | Guided missiles | 115 | 290 | 22 | 275 |
| Information | Photon Spire | Pulse laser | 135 | 345 | 26 | 295 |
| Orbital | Orbital Lance | Railgun | 160 | 410 | 32 | 315 |

Towers, armed Watchposts and Gatehouses fire at one visible enemy per volley.
They prioritize troops, then workers, then the nearest hostile building whose
center lies on or inside the range ring. A basic Watchpost only warns.
Truces prevent fire. Blast rings identify the weapon and add no splash damage.
Enable reduced motion in system preferences for simple fire lines. Ships and
aircraft refit visually as your civilization advances. Their research levels remain separate.

Select a completed Wall and choose **Upgrade**. Each section progresses separately. Stone gives 160 base HP. Each later epoch unlocks another 40 base HP for 5 more timber than the previous upgrade. Gates inherit the core and sensors when you cut them into a wall. Complete the desired wall upgrades before carving a gate.

| Epoch | Wall upgrade | Base HP | Timber | Warning and sight radius |
| --- | --- | ---: | ---: | ---: |
| Prehistoric | Stone wall | 160 | 20 | — |
| Copper | Rammed-earth curtain | 200 | 25 | — |
| Bronze | Bronze-bound wall | 240 | 30 | — |
| Iron | Iron palisade | 280 | 35 | — |
| Classical | Ashlar curtain | 320 | 40 | — |
| Feudal | Machicolated curtain | 360 | 45 | — |
| Renaissance | Bastion wall | 400 | 50 | — |
| Sail | Casemate wall | 440 | 55 | — |
| Steam | Riveted bulwark | 480 | 60 | — |
| Industrial | Concrete redoubt | 520 | 65 | — |
| Motor | Searchlight perimeter | 560 | 70 | 220 |
| Atomic | Radar perimeter | 600 | 75 | 260 |
| Information | Camera perimeter | 640 | 80 | 300 |
| Orbital | Orbital sentry wall | 680 | 85 | 340 |

At a Barracks, pressing **6** first pauses the queue for review. **8**
confirms and refunds the full food cost of queued Clubmen. **−** declines
and resumes the original queue. The choice survives a save.

#### Engineering and river buildings

### Hall of Heroes

Select a Citizen, choose **Village → Hall of Heroes** (Shift+Y) and place
the hall for 25 food and 65 timber. Select the finished hall and choose
**1** for war or **2** for research. Each recruit takes 15 seconds and
one population slot on foot or two when mounted. Check the epoch guide for the next pair.

Select one hero and click the power card or press **V**. Each starts with
100 mana. A cast spends all 100 and the meter refills in 25 game seconds.

- **Battle Cry** adds 5 attack to the war hero's regular attacks for 10 seconds.
- **Insight** saves up to 8 seconds on a staffed Workshop investigation.
  Otherwise it accelerates the active research project, then a paid epoch
  advance. Without an eligible project it stays charged. The final simulation step still resolves the project.

Each nation may have one living or queued copy of each title across all
halls. New epochs change the recruitment list. Existing heroes and queued
recruits keep their original epoch and abilities. Rivals use the same rules.

### Army orders

Select a mobile unit or press **A** for all troops. Order cards show the target
each command needs. A normal right-click replaces the current order.

| Keys | Action |
| --- | --- |
| Right-click a visible enemy unit or worker | Focus attacks on that enemy. With movement paths enabled, the red ring follows it. If sight is lost, troops can finish the last visible approach. |
| **F**, right-click land | Attack-move. Chase nearby threats, then resume the march. |
| **T**, right-click land | Patrol between the starting point and the destination. |
| **E**, right-click an ally | Escort a Citizen or troop. Stop within 38 units and fight in weapon range. |
| **H** | Hold position and fight without pursuing. |
| **R** | Retreat toward the original Settlement without stopping to fight. |
| **Shift** + right-click land | Add a waypoint to the current march, up to 16 more stops. |
| **Ctrl** + **1–9** | Store the selected troops. Workers keep their assignments. |
| **1–9** | Recall a group while troops or nothing are selected. Buildings and Citizens keep their own shortcuts. |
| **Y** | Visit the selected hero candidate’s recorded events, newest first. |

The unit info card identifies the most recent hit, including its time, source
type and damage. A star marks a soldier who helped defeat an enemy within
155 units of a friendly working building, or a Medic whose treatment saved
an ally from a lethal volley. The last eight events stay with the individual
through retraining and save/load. Visiting an event moves the camera without
revealing the present occupant. Recognition gives no combat bonus.

### Bronze infantry and siege

- Select Citizens and open **Engineering** with **Tab**. Place a **Drill Yard**
  (**Shift+D**, 60 timber). Select the Yard and press **S** to train a Shield
  Guard for 35 food and 10 timber in eight seconds.
- Move a Clubman within 115 units of an idle friendly Yard on the same
  bank. Select the Clubman and press **U**. Retraining costs 15 food and
  10 timber. For five seconds the soldier cannot move or fight. The new
  Guard keeps the same ID, wounds, service history and movement orders.
  Losing the Yard interrupts training. Check the unit’s info for its record.
- At a Workshop press **R** for a Ram Crew. It costs 25 food and 50 timber
  and takes 12 seconds, or six at a Foundry. It strikes buildings for 14
  damage every two seconds and cannot fight infantry.
- Keep a Guard between the crew and incoming fire, within 65 units of the
  crew and 18 of the shot line. Cover reduces missile damage by two, to a
  minimum of one. Towers and Rock Throwers prioritize crews. As a defender,
  move a Rock Thrower around the Guard to hit the crew from the side.

The Drill Yard also trains three specialists.

| Key | Recruit | Food / timber | Time | Use |
| --- | --- | --- | --- | --- |
| **B** | Bow Crew | 25 / 25 | 8s | Deals 5 damage every two seconds at range 150. Protect its low health with Guards. |
| **L** | Raider | 40 / 5 | 7s | Fast melee flanker. Prioritizes ranged troops and Medics. Guards prioritize Raiders. |
| **M** | Medic | 35 / 15 | 9s | Restores up to 3 HP every two seconds to the most endangered wounded troop within 85. Cannot fight or treat itself. |

Select Citizens and press **Shift+I** for a Bronze **Infirmary** (20 food,
45 timber). It heals friendly troops and workers within 115 for 1 HP per
second. Upgrade to a **Hospital** with **0** for 30 timber to double healing.
Only the strongest nearby ward applies. Healing stops during construction
and upgrades.

### Hospitals and air rescue

Choose a medical building and press **0** or click **Upgrade**.
Each step takes eight game seconds before Engineer assistance.
The best working ward applies. The selected building shows its current radius.

| Building | Earliest epoch | Timber for this step | HP per second / radius | Medical study unlocked |
| --- | --- | ---: | ---: | --- |
| Hospital | Feudal | 30 | 2 / 115 | Field triage raises Medic treatment from 3 to 5 HP |
| Medical Center | Age of Sail | 55 | 3 / 130 | Mobile clinics add 45 to every ward’s radius |
| Air Rescue Hospital | Atomic | 85 | 4 / 145 | Rapid response increases flight speed by 50% |
| Regenerative Institute | Information | 120 | 5 / 160 | Regenerative care adds 2 HP per second to every ward |

Each medical study requires a University and the listed medical facility. Each costs 30 food and 20 timber and takes 12 seconds.
An operating ward at or above its tier hosts the project. Upgrading that
host must wait for completion or cancellation.

At either of the last two buildings press **1** for a **Medic flight**.
It costs 55 food, 35 timber and three population slots. Landing frees two slots. After 12 seconds,
select the helicopter and right-click clear ground. **H** holds it in flight.
It flies across obstacles and can be shot down. On landing the flight becomes
one permanent Medic with the same ID and proportional health. A blocked
landing leaves it hovering for a new destination. Each sortie is single-use.

### Fortifications

**1** places a Watchpost that warns of rival units within 320 map units.
With Citizens selected, press **2** and drag horizontally, vertically or diagonally to
preview a Wall. Release to reserve the whole line at 8 timber per new
section. Click for a single section. Start on a Wall, Gate or friendly Tower to extend
it or turn a corner. Use the arrow keys while dragging to pan. Red means the line is blocked or too expensive.
Drag from the base of a Tower or finish on it. A Tower snaps to a nearby
Wall in any of eight directions. Its footprint closes the line even on a
diagonal. You pay only for new sections. The Tower keeps its attack and
upgrades. Destroying it opens a breach.

Press **3** and click your completed Wall to cut a Gate for 18 timber.
Citizens open the passage for your faction when construction finishes.
Cancelling returns the Wall and partially refunds the unbuilt portion of the Gate.

To remove a finished structure, select it, choose **Demolish** or press
**Delete** (also **Backspace**), then confirm. You lose its queued orders
and receive no refund. Intact basic prehistoric Food Caches offer **Pack up** instead.
The starting Settlement is protected at every level.
Select an unfinished section and press **−** to cancel it instead.

Select
an Engineer for **4** (Quarry), **5** (Mine from Copper) or **7** (Ballista from Classical after Torsion springs). Place the
first two 74–150 units from a matching deposit. Workers continue to gather
from the deposit. Only the best nearby bonus applies. Ballistas target
hostile buildings within 155 units. On Twin Fords, crossings slow after
ten entries. Station an idle Engineer within 65 units of either bridgehead
to remove two wear per second.

Use **Shift+F** for a Fishery and **Shift+G** for a Gauge on land near a
river, lake or coast. A Fishery provides 240 food and takes workers like a Farm.
Select a Gauge to read pollution. All factions share one water supply for
now. Fisheries warn at three pollution. At six, a 30-second countdown
begins before catches halve. **Shift+P** builds a Settling pond to remove
one pollution every 20 seconds. Below six, full catches resume.
**Shift+A** builds an Assembly hall for five population slots.

### Combat and training

Hover over a building to see its health. Left-click a completed Tower to
show its attack radius. It fires at one enemy in range each second. Select
a person to inspect current and maximum HP, defense (DEF) and attack (ATK).
When a group is selected, the stats describe the first selected unit.

Clubmen and Rock Throwers stop in range and attack once per simulation
second. Each hit reduces health by attack minus defense, with a minimum
of one damage. Survivors resume their route when targets leave or die.
Citizens can be attacked. Destroying an outlying building removes it.
Losing a founding Settlement eliminates its faction and removes its assets.
Keep yours standing until all other factions fall. Simultaneous loss of all
remaining founding Settlements produces a draw.

Recruitment reserves resources and the full population cost immediately.
Training a veteran in place takes no extra slots. Losing housing leaves
existing units and paid orders intact. Add capacity to resume recruiting.

| Slots | Unit |
| ---: | --- |
| 1 | Citizens, Engineers, Fishing Boats, scouts, foot troops, specialists and heroes on foot |
| 2 | Mounted troops and heroes, Scout cars and Recon rovers |
| 3 | Rams, siege engines, artillery, tanks, rocket batteries and Medic flights |
| 4 | Fighters, Frigates, Landing Ships, Resource Barges, Transport Helicopters, Skycranes and Gunships |
| 5 | Bombers and Bomb Ketches |
| 6 | Destroyers |
| 8 | Aircraft Carriers |

Select a House and press **0** for the next upgrade. The old capacity
remains available until work finishes.

| First epoch | Housing | Total slots | Timber per upgrade |
| --- | --- | ---: | ---: |
| Prehistoric | House | 5 | — |
| Prehistoric | Longhouse | 10 | 20 |
| Classical | Courtyard House | 15 | 30 |
| Renaissance | Terraced Row | 22 | 45 |
| Industrial | Apartment Complex | 32 | 65 |
| Atomic | Residential Tower | 45 | 90 |
| Information | Capsule Hotel | 62 | 120 |
| Orbital | Garden Arcology | 85 | 165 |

Each building trains one unit at a time. Select it to see the countdown, progress
bar and waiting count. A blocked exit delays deployment. Destruction
cancels pending recruits and releases their population slots without
refunding materials. Pausing and saving preserve training progress.

| Building | Training time in game seconds |
| --- | --- |
| Settlement and upgrades | Canine Scout 3, Citizen 4 |
| Barracks | Clubman 4, Rock Thrower 5 |
| Temple | Priest 6, Prophet 7 |
| Workshop | Engineer 6 |

### Universities, technology and humanities

From Bronze, select Citizens and open **Engineering → School** (20 food,
55 timber). From Feudal, select the School and press **0** to upgrade it. A University
qualifies a nation to start advanced studies. Medical and nuclear studies
still run at their specialist buildings. Advanced technologies and Humanities run on
campus. Food and farming studies use the teaching site in every epoch.
A paid study continues while its own host operates, even if another building
that qualified it is destroyed.

| Campus upgrade | Earliest epoch | Timber | Research access |
| --- | --- | ---: | --- |
| University | Feudal | 85 | Philosophy, Public arts, medicine, advanced military studies and later fission |
| Polytechnic | Steam | 145 | Artificial intelligence and Civic oversight in Atomic, Robotics in Information |
| Institute of Advanced Studies | Information | 230 | Synthetic muscles and Programmable matter in Orbital |

Under **Research → Technology**, Artificial intelligence increases powered
factory bonuses from 50% to 70% and robotic factory bonuses from 100% to
120% of base speed. Robotics then unlocks the Kestrel sentry at the
Robotics lab (three population). In the Orbital Age, research Synthetic
muscles at the Institute of Advanced Studies to train Cinder Lancers at
the lab. Each uses three population and fires a red laser rifle with a
range of 136. Programmable matter adds the Argent
Weaver at the Autonomous foundry (four population). This close-range
machine restores 2 HP per second and gains 3 armor below half health.

Each game minute with machines deployed brings a shared 25% chance of
a 12-second weapons and self-repair shutdown. You can still move robots.
Under **Research → Humanities**, Philosophy shortens unit upgrade studies by 10% from Feudal onward and cuts the risk to 15%.
Civic oversight requires Philosophy and Artificial intelligence and lowers
it to 3%. Public arts adds two population slots per finished House at
every upgrade level.

### Unit research and cancellation

Select Citizens, open **Engineering** and build a **Teaching Hearth**
for 20 food and 40 timber. The same site changes name and appearance
as you advance. It becomes a Research Center in Steam. Open **Research → Units** and select a unit type. A star marks the Level 2 study needed to advance. Check Technology for a second star in Copper and Bronze. The epoch guide and the **E**
info bubble track this alongside building and resource requirements.

Level 2 needs an operating teaching site. Level 3 also needs an upgraded
producer for that unit type. For example, the Drill Yard upgrades to a
Military Academy for 45 timber. From Feudal, Level 4 also requires upgrading the teaching
site to a Research Academy for 65 timber. Both upgrades use **0**.

For troops introduced in Bronze or later, Levels 3 and 4 also need a
University. Each faction can fund one project at a time across Units,
Medical, Energy, Technology and Humanities. All 37 regular combat types
start at Level 1 and become available in their respective epochs.
Completed upgrades apply to existing and future units of that type.
Destroying the Center interrupts its study without a refund. Completed
levels survive even if the Center is lost.

| Target | Added this level | Food | Timber | Seconds |
| --- | --- | ---: | ---: | ---: |
| Level 2 | +1 attack | 30 | 20 | 12 |
| Level 3 | +1 defense | 45 | 35 | 16 |
| Level 4 | +1 attack and +1 defense | 70 | 50 | 20 |

Look for bronze, silver and gold fittings at levels 2, 3 and 4. Infantry gain shoulder guards, armour and crests. Vehicle and aircraft markings change with each level. One to three small bars above a unit’s health show its research progress.

Select the construction site, building being upgraded, researching Center,
retraining Clubman or Settlement advancing the epoch. Click **Cancel**
or press **−**. The **Research** window can also cancel an active study. The card quotes 75% of the uncompleted share of each
resource, rounded down with a minimum of one for each paid resource.
Halfway to Copper this returns 75 food and 56 timber. You can also cancel
advancement from the epoch guide. Building upgrades resume retained orders
when cancelled. Clubmen already refunded during Lodge confirmation stay
dismissed. Instant purchases, including **U** at a Settlement, are final.

In the terminal use `build Z X Y`, then `invest ID required` for the
next epoch or `invest ID n` for Clubmen. Use `cancel ID` to stop work.

### Advancing your settlement and age

Select a completed Settlement. **U** upgrades that building and adds five
population slots. **E** advances your civilization and adds one HP to
future troops and scouts. Pay up front to begin a civilization-wide
advance. The **E** card shows a progress bar and completion percentage.
The header shows the remaining simulation time. Training continues
while you advance. Saving preserves the timer. At completion all building
types adopt the new style, including existing upgrades and future buildings.
Each rival advances independently.

| Action | Requirements | Food | Timber |
| --- | --- | ---: | ---: |
| U · Town Center | House | 30 | 25 |
| E · Copper Age (45s) | Town Center, Hunting Camp and Level 2 Clubman | 200 | 150 |
| U · Capitol | Town Center, Copper Age and Temple | 65 | 50 |
| E · Bronze Age (75s) | Capitol, Tower, Level 2 Rock Thrower and Alloying | 350 | 250 |

Older saves import into the Prehistoric Age. Grain becomes food and squads
become Clubmen. Timed choices, previous perks and selection are retired.
New saves retain construction progress, assignments, buildings and ages.

See [the battlefield design notes](isometric-design.md) for the research
and current movement rules.

### Playing the later epochs

Choose **New game → Starting epoch** to jump to any of 14 ages. The default
remains Prehistoric. Later starts give every faction the same head start in
supplies and civic upgrades. Click the current epoch in the header to pause
for a look at costs, prerequisites and troop roles. Select Citizens and
choose **Guilds** or **Industry** to place the later production buildings.
Click a completed producer to train its units. Upgrading doubles production speed.

Iron requires a Capitol, Drill Yard, Level 2 Shield Guard and Charcoal burning.
After that, retain the Capitol, finish the preceding row's building and
research its first listed recruit to Level 2. The Bronze Coppice under **River**
supplies 10 timber every ten seconds, or 18 after upgrading to Managed forest.

| Epoch | Building → upgrade | Recruits | Food / timber | Seconds |
| --- | --- | --- | ---: | ---: |
| Iron Age | Ironworks → Bloomery complex | Pikeman, Swordsman | 420 / 300 | 90 |
| Classical Age | Stable → Imperial stud | Lancer, Mounted archer | 455 / 325 | 95 |
| Feudal Age | Keep → Citadel | Crossbowman, Trebuchet | 490 / 350 | 100 |
| Renaissance | Arsenal → Royal arsenal | Arquebusier, Bombard | 525 / 375 | 105 |
| Age of Sail | Marine yard → Naval academy | Marine, Dragoon | 560 / 400 | 110 |
| Steam Age | Engine house → Steam works | Rifleman, Steam mortar | 595 / 425 | 115 |
| Industrial Age | Ordnance mill → Munitions factory | Gunner, Howitzer | 630 / 450 | 120 |
| Motor Age | Motor pool → Tank works | Scout car, Medium tank | 665 / 475 | 125 |
| Atomic Age | Radar station → Command station | Ranger, Rocket battery | 700 / 500 | 130 |
| Information Age | Robotics lab → Autonomous foundry | Recon rover, Railgun carrier | 735 / 525 | 135 |
| Orbital Age | Launch complex → Orbital port | Exosuit, Mass driver | 770 / 550 | 140 |

### Rift Gate expeditions

In the **Orbital Age**, select Citizens and open **Industry → Rift Gate**.
Pay 180 food and 260 timber. Each civilization gets one gate, including
a foundation under construction. Build defenses before you open it.

Move 1–6 ground troops inside the dashed circle (115 map units).
Right-click the gate with the group selected, or select the gate and
click **Expeditions** to pick a team. The console pauses play. Confirm
the destination to launch. Heroes, Canine Scouts, Citizens, Engineers,
aircraft, ships and troops in training stay behind.

| World | Game time | Reward | Lose half | Lose all |
| --- | ---: | --- | ---: | ---: |
| Amber Shoals | 3 min | Food, timber, stone, ore or coin | 15% | 0% |
| Echo Forge | 4 min | One equipment level for a surviving troop type | 20% | 5% |
| Glass Archive | 5 min | One random unit research level | 25% | 15% |

Each row gives separate outcomes. Half rounds up, so a lone explorer
risks a total loss of 15%, 25% or 40%. Each world accepts one team at
a time. Away teams still count toward population. The gate returns
survivors with their original health and identity when an exit clears.
If nobody returns, there is no reward. Research skips active projects
and level 4 units. If no upgrade qualifies, the team brings back supplies.

Click the **Rift Gate** notice to check return times and the last eight
transmissions. A 15-second warning precedes a breach, even at an idle gate.
Needle Choir drones hunt nearby troops. A Vesper siege walker holds the
breach and fires on buildings first. Both attack any civilization.
Losing or demolishing the gate kills every team abroad. A new gate
starts with empty routes. Saving preserves timers and mission outcomes.

### Energy

From Industrial onward select Citizens and open **Power** for generators or
**Grid** for distribution, storage and powered buildings. Select a finished
building and press **0** for the next paid upgrade. Engineers speed up work.
Select **Energy** in the top bar for output by generator, demand, reserves and the 30-second forecast. **Economy** stays beside **Research** in every epoch.

- Start with a Coal Power Station. It consumes timber and pollutes the water.
  In Motor, put Water Turbines near rivers or Wind Turbines on high ground.
  Drought halves hydro output. In Information, Solar Panels → Solar Array →
  Solar Farm produce 0.02 → 0.08 → 0.20 energy per second in full sun.
  Each cycle has 160 seconds of daylight and 80 of darkness.
- In Atomic, build a University and a Research Center, then open **Research → Energy**. Nuclear Fission
  costs 30 food and 20 timber and takes 12 seconds. A Fission Reactor costs
  100 food and 150 timber under **Power**. It produces 1/s, or 2/s
  after upgrading, and shuts down below 25% health. In Orbital, spend 50
  energy to start Fusion. Upgrade to an Advanced Fusion Complex and keep
  100 energy in reserve to run an Antimatter Reactor.
- Drag Distribution Poles outward from settlements or generators. Upgrade
  through High-voltage Pylons and Underground Cables to Orbital Power Links.
  Local Powerhouses become Substations, National Grids, Smart Grids and
  Wireless Relays. Switching Stations add reach and backup capacity.
  Teal links show coverage. Red rings mark disconnected buildings.
- Settlements store 300 each. Battery Banks add 500, Battery Stations 1,500
  and Grid Storage Complexes 4,000. Reserves are shared across the civilization.
  Losing capacity stops new deposits above the limit and preserves existing charge.

From Orbital, Shield Generators get first priority. They spend 1.25/s to
halve direct damage to nearby buildings. Laser Towers spend 0.75 per shot
and switch to weaker fire without power. Automated Factories spend 0.50/s
to accelerate one nearby training queue. Ordinary production continues
during blackouts. See the [electricity tables](roadmap.md#electricity-generation-and-grid-upgrades)
for upgrade paths and future plans.

### Space Station

In **Information** or **Orbital**, select Citizens and open **Grid → Space Station**.
One station per civilization costs 180 food and 300 timber. Build it within
grid reach. It spends stored energy when you launch. Click a mission, then
click any point on the battlefield or minimap, including unexplored terrain.

| Station | Upgrade cost | Mission |
| --- | ---: | --- |
| Space Station | Base | 100 energy for one satellite pass lasting 90 seconds with 340 sight radius |
| Constellation Command | 420 timber | Two concurrent passes, each lasting 180 seconds with 510 sight radius |
| Zenith Array (Orbital) | 900 timber | Adds the Zenith laser for 1,000 energy per shot |

Satellite passes reveal live movement through fog. Explored terrain remains
after the pass expires. Build storage for the laser. Even in Godmode, the laser stays disabled until you have 1,000 stored energy. A settlement and a
Battery Station together hold 1,800 energy. Confirming a shot starts an
eight-second countdown and a five-minute recharge in game time. Click the
warning to locate the target. All units and buildings within 210 map units
of the target at impact are destroyed, including your own. Move troops out
before impact. The beam cannot be recalled. Destroying the station leaves
active missions and the recharge timer intact.

### Advanced facilities

Select a completed building and press **0** to upgrade it. Each upgrade
applies to that building. Later tiers retain earlier recruits.

| Building after first upgrade | Further upgrades in order | Benefits in order |
| --- | --- | --- |
| Air Base | Airlift Wing (Atomic) → Logistics Hub → Combat Air Station | Transport Helicopter (6 passengers), Skycrane (100 cargo), Gunship |
| Shipyard | Landing Wharf → Freight Terminal → Fleet Arsenal | Landing Ship (12 passengers), Resource Barge (180 cargo), Destroyer |
| Signal Tower | Beacon Tower → Semaphore Station → Radar Mast → Orbital Sentinel | Each adds 80 sight and warning range, 30 attack range, 3 damage and 40 HP |
| Orbital Port | Strategic Command → Nuclear Missile Silo | Fortified launch control, then missile production |

**Crossing water.** Stop the transport within 175 map units by sea or
110 by air. Choose **Load**, check nearby idle Citizens or eligible ground
troops and confirm. Heroes stay behind. Move the transport, stop and
choose **Unload**, then click open land inside the circle. Passengers
still use population. Losing the transport also loses its passengers or cargo.

**Freight.** Choose **Collect** near a visible deposit. The load reduces
the deposit immediately. Use **Deliver** near a friendly Settlement, depot,
airport or docks to add the shipment to your stockpile.

**Orbital strikes.** Upgrade a Launch Complex through Orbital Port and
Strategic Command to the silo. One missile costs 350 food and 500 timber
and takes 60 game seconds. Each civilization can have one missile under
construction, ready or in flight. Select **Launch**, click anywhere on the
battlefield or minimap, including unexplored terrain, then confirm.
Everyone gets 12 seconds of warning. The blast hits friendly and hostile
units and buildings for up to 250 damage, falling off beyond 65 map units
to a radius of 170. Destroying the silo after launch cannot stop the strike.

### Ships and aircraft

Choose **Motor Age** and **Twin Fords** to try both branches immediately.
For longer voyages, choose a generated map with an ocean and islands.
Select Citizens and choose a building category from the dropdown.

| Unlock | Category | Building → upgrade | Food / timber |
| --- | --- | --- | ---: |
| Age of Sail | River | Naval Docks → Shipyard | 20 / 80 |
| Motor Age | Industry | Airport → Air Base | 20 / 95 |

Build docks on clear land by the shoreline. Ships stay on their own lake,
river or ocean. They can pass under bridges and sail around islands.
An Airport needs clear ground. Aircraft fly directly over obstacles.
Neither building is required to advance. The Marine yard still trains land troops.

| Orders at the selected building | Targets | Food / timber | Seconds |
| --- | --- | ---: | ---: |
| Docks **1** · Frigate | Surface targets and aircraft | 60 / 90 | 14 |
| Docks **2** · Bomb Ketch | Coastal buildings only | 65 / 110 | 18 |
| Docks **3** · Aircraft Carrier (Motor Age) | Mobile refueling, surface and air defense | 120 / 170 | 28 |
| Docks **3** before Motor, **4** from Motor · Fishing Boat | Renewable schools of fish | 20 / 48 | 10 |
| Airport **1** · Fighter | Aircraft first, then ships | 85 / 75 | 14 |
| Airport **2** · Bomber | Ground units, ships and buildings | 105 / 110 | 20 |

Right-click a destination to move, or set a rally point with the building
selected. Use **F** then right-click to engage along the route or **H**
to hold a ship or hover a helicopter. For fighters and bombers, **H** starts
a triangular patrol around the current position. Planes also patrol after
takeoff or reaching a destination and keep flying while firing.

Aircraft carry five minutes of fuel. The blue bar above each aircraft and
its selection panel show the remaining supply. At 20% fuel, or sooner for
a long return in bad weather, aircraft divert to your nearest operational
Airport, Air Base or Aircraft Carrier. Helicopters can also use a heliport.
They refuel on contact and resume their orders. A new destination during a
fuel run replaces the previous destination. If a base is destroyed, aircraft
look for another. Without a base, a countdown warns of aircraft loss at zero.

Select a Fishing Boat to see nearby schools on the river, lakes and ocean.
Right-click a school to fish. One stationary boat per faction per school
delivers 8 food every 8 seconds, or 4 when pollution impairs fishing.
Keep an operating dock on that water. Moving or losing dock access resets
the catch. Settling Ponds treat pollution and do not support boats.

Frigates, Destroyers and Aircraft Carriers fire automatically at aircraft
and surface targets. Right-click a visible troop ashore to move into range. Upgrading either producer costs 45 timber and halves
production time. The Research Center improves combat vehicles. Fishing Boats are unarmed.

The offline battlefield uses WebGL with
a fixed isometric view. Zoom in to inspect buildings, crews and weapons.
Without WebGL the client draws models over a flat map. See the
[design system](design-system.md) for controls and visual conventions.

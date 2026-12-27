# Stack and component guide

The [project specification](../.init-jones.json) records the deliverable, component roots, selected stacks and runner. The [resolved inventory](../quality/components.json) gives each component's native commands, required files, tool versions, implementation guidance and exemptions. Run `mise tasks` to list the available local commands.

The native simulation uses Serde and serde_json for snapshots. Its line coverage floor is 80% and is checked with the pinned Rust toolchain and llvm-tools-preview.


## Flint & Fission

The binary in `src/main.rs` reads line commands, owns the clock, and seeds each match.
The library in `src/lib.rs` owns all match state and delegates serialization to src/persistence.rs.
The opening requires Citizens to build Barracks before military recruitment.
Run `cargo test --locked opening_and_training_rules` to verify the gates or
`cargo test --locked town_and_epoch_are_separate_paid_decisions` for progression.

## Static hosting

The [public website](../site/index.html) has a [separate build](../scripts/site.py) and [domain configuration](../wrangler.site.jsonc). The [quality workflow](../.github/workflows/quality.yml) does not publish. See the [operator guide](developer-guide.md#marketing-site-and-deployment).

The browser client owns [packaging](../scripts/cloud.py) and [startup](../ui/cloud.js). The root [Wrangler configuration](../wrangler.jsonc) publishes only the generated static directory. Build and preview need no account. [Deployment instructions](developer-guide.md#static-alpha) cover authentication and the default loopback port 8787. The release check requires `ALPHA_URL` and optionally verifies the eight-character `ALPHA_REVISION` against the landing page. See [decision 032](decisions/032-static-alpha.md).

## Graphical client

Run `mise run play` on macOS. The build script embeds the release WebAssembly library and canvas client into a single local HTML file. The browser sends a building ID and action key through `act`, advances a 100 ms step (1) or full second (0) through `command` and reads the null-terminated JSON from `snapshot` immediately. The next snapshot invalidates the previous pointer. The Rust game owns combat, the economy and evolution. JavaScript owns the camera, timing and presentation. See [the design notes](isometric-design.md).

The browser starts a skirmish through `restart(seed, level, rivals, size)`. Size zero retains the Classic duel. Sizes one through three use the generated frontier. The browser sends map coordinates to `issue` and `plot`. Rust resolves group
targets, routes, placement, costs and advancement requirements. Run
`mise run check:browser` to build the client and exercise it through Playwright.
The same task runs in CI. Set CHROME_SHELL to a local Chromium headless shell
to reuse an existing download.

The Research drawer reads the selected Workshop through `journal(desk)`
and submits orders through `study(key, desk)`. Rust owns the project and
its effects. [Decision 008](decisions/008-funded-discoveries.md) explains persistence.

The [seasonal food cycle](decisions/027-seasonal-food.md) updates grazing
grounds and garden yields in Rust. The client reads the calendar from
`info.foodYear` and the three optional food studies from
`research_board().subsistence`. Each uses the national project slot.

### Epoch progression

The simulation owns the history entries, period names and base unlocks in
`src/epochs.rs`. The guide reads them through `atlas()` in `src/view.rs`.
`Site::upgrade_gate` checks retrofits. The education, medicine, power,
ordnance and facilities catalogs set the ages for specialized upgrades.
Use `historical_unlocks_follow_the_epoch_ladder` to check both sides and
`later_epochs_charge_once_and_require_the_previous_hall` to check advancement.
See the [historical reference](epoch-history.md) for the chronology.

### Workshop art study

Follow the [realistic art plan](realistic-art-strategy.md). The checked-in
[Workshop mesh](../assets/workshop.json) ships inside the offline page.
The WebGL pass uses it for a completed, unmodified Feudal Workshop.
Flat rendering and thumbnails retain the original model. Append
`#classic` to the local file URL before loading to compare the old model.
Normal builds use the committed meshes and textures.

The [Feudal hall and houses](../ui/architecture.js) and the [Barracks, Temple, Market and Depot](../ui/yards.js) fit the [Blender shells](../assets/settlement.json)
to the plot at age 5. Run `mise run art:settlement` to rebuild them and the
1024 × 1024 normal and roughness map from [the source](../art/settlement.py).
The editable scene is in `target/art/settlement.blend`. The opaque pass reuses
texture unit zero after the terrain pass, then restores the terrain binding. The classic view and flat thumbnails keep the
previous silhouette. Finish 15 projects slate perpendicular to finish 6
on the hip slopes. Both models encode masonry height relative to the
building origin and scale. The hall uses the settlement scale of 1.28.

- Run `mise run art:workshop` on macOS with Blender in Applications
  (tested with 5.3.1). Edit [the source](../art/workshop.py) to regenerate
  the indexed triangles and `target/art/workshop.blend`. Regeneration
  overwrites the preview scene. Finish 6 projects slate along the ridge
  at the fixed building angle of −0.53 radians. Finishes 11 through 14
  select limewash, fieldstone, fired brick and dressed stone. The client
  packs local height into the fractional finish before upload, so weathering
  stays aligned to the wall on raised terrain. The contact pass uses 40
  triangles per yard and samples the existing soil, gravel and noise layers.
  The central vertices share the entrance transform. The outer rows follow the terrain. Flat views omit these patches.
- After installing the browser test dependencies with `mise run setup:browser`,
  run `mise run art:capture`. Compare `normal.png`, `fit.png`, `close.png`,
  `detail.png` and `hall.png` in `target/art-baseline`, `target/art` and
  `target/art-flat`. Each directory includes a camera and site record
  in `scene.json`. The offline Chromium fixture uses Twin Fords seed
  4122077388 at 18 seconds and 1920 × 1080. It checks presentation
  variants against the same game state. The hall capture centers on
  the starting settlement at zoom 8. The fixture also builds its three
  upgrade levels and checks their geometry and materials. It then restarts
  the fixture, builds a House and purchases both Feudal housing upgrades.
  Compare `house.png`, `longhouse.png` and `courtyard.png` across the same
  directories. The WebGL check rebuilds each model twice to verify stable
  plot variation. Software rendering checks composition. Use native GPU
  measurements for performance decisions.

### Timber delivery study

Run `mise run art:timber` with the same browser dependencies. Open
`target/art/timber.html` offline to play or scrub the recorded trip. The
task also saves the opening view in `timber-normal.png`, the scouted south
ford in `bank.png` and close views of each action under `target/art`.

The [capture script](../scripts/art-timber.cjs) sends actual orders, steps
the simulation at 100 ms intervals and reads visible state. It checks the
first delivery, a later change in tree count, cancellation during a swing
and playback controls. Images are review artifacts and stay outside the
game package.

The [building health decision](decisions/025-building-health.md) describes
epoch scaling, settlement repairs and the `keepMax` snapshot field.

### Citizen rig across all epochs

Run `mise run art:citizen` with Blender in Applications (tested with 5.3.1).
The [authoring script](../art/citizen.py) creates an editable armature and
keyframes in `target/art/citizen.blend`. Regeneration overwrites that preview.
It also writes the [pose library](../assets/citizen.json) embedded by the
offline packager. No Blender installation is needed for an ordinary game build.

- The idle, walk, chop and carry markers start at frames 1, 9, 25 and 37.
  Build, gather and mine start at frames 53, 63 and 73.
  The Clubman and Rock Thrower share this armature. Their nine-frame
  actions start at 83 and 92. The fifth sample sets contact and release.
  `mise run art:work` writes `target/art/combat.html` and a resource
  depletion comparison in `target/art/harvest.png`.
  The Guard and Bow Crew use brace, loose, guardMarch and bowMarch
  starting at frames 121, 130, 139 and 147. Their second sample channel
  stores local left and right gloves, neck, pelvis and both elbows in
  that order. The fifth attack sample aligns with spear contact or arrow
  release. Run `mise run art:front` to check sole contact, hand placement
  and finite body and equipment coordinates at all three detail levels.
  Scrub Drill to compare both attacks in 20 ms steps.
  The Swordsman and Pikeman add cut, levelPike, swordMarch and pikeMarch
  starting at 155, 164, 173 and 181. Ranks uses the same time step.
  The grip check allows 0.04 map units of rounding around the baked
  8.15 unit spacing between the Pikeman’s hands.
  The Lancer and Mounted Archer use couch and mountedLoose from frames
  189 and 198. The [horse model](../ui/cavalry.js) drives saddle rise,
  stirrups and torso lean from distance traveled and turn angle. Riders
  in `mise run art:front` checks both boots and the pelvis throughout
  the trot, plus diagonal timing and hoof travel during stance.
  Run `mise run art:riders` to isolate the mounted clips, check contact
  velocity and compare the same instant on the Stable approach in
  `target/art/riders.html`. Run `mise run art:epochs` to capture regular units and
  building upgrades at fixed subject IDs for `target/art/epoch-audit.html`.
  The Canine Scout uses the same surface shading as the horse.
  `scoutPose` converts distance between visible snapshots to stride phase,
  `scoutStep` schedules paw contacts and `scoutLeg` solves the elbow or
  stifle above each paw. Scout and Trail in `mise run art:front` share
  a timeline. The fixture checks stance travel, gait timing, limb lengths,
  a turn without waypoints and the reset after a position discontinuity.
  The Dragoon uses carbine from frame 207. The fifth sample locks the
  muzzle position at 0.26 seconds. Volley checks grip spacing, recoil and
  muzzle clearance. Heroes uses couch for both mounted commanders.
  Medic dress and careMarch start at frames 216 and 225. Raider raid
  and raidMarch start at 233 and 242. The Aid and Patrol fixtures check
  these poses at inspection and field zoom. The existing treatment step
  records the second and patient ID in the Medic’s service record.
  The browser snapshot includes `patient` only during that second.
  The renderer resolves direction from a visible ally. The native
  `medic_records_only_actual_treatment` test covers eligibility and
  the gallery checks the signal over three simulation seconds.
  Crossbowman spanBow, stockMarch and Arquebusier matchlock start at
  frames 250, 263 and 271. The two firing clips share stockMarch.
  Each adds the lock position after the elbow coordinates so the weapon
  stays supported while the trigger hand loads. Combat records the
  firing second in `service.reload_started`. The snapshot sets
  `reloading` during the following second. The Reload and Line galleries
  show the cycle at 20 ms intervals. The gallery checks the live snapshot
  over three seconds and `reload_follows_a_real_shot_and_survives_a_checkpoint`
  verifies the saved firing time.
  The Marine uses matchlock at a faster cadence. The Rifleman uses
  breech from frame 284. Both use stockMarch. The stockArms table in
  [actors.js](../ui/actors.js) supplies the clip, barrel length and
  release time for the model and projectile. Firelock and Formation
  cover two volleys. The gallery checks both weapon types over two
  consecutive simulation seconds.
  Gunner supportFire and Ranger carbineBurst begin at frames 297 and
  301. Each clip has four keys for ready, raise, aim and recoil.
  The renderer resamples the last two keys for each round using the
  same spacing as the projectile and final impact. Burst and Squad
  show the firing sequence at two zooms. The gallery checks live weapon
  types and tests all three muzzle returns on each mesh.
  The Exosuit uses powerStrike and suitMarch from frames 305 and 314.
  The anchor channel adds the hip joint, knee and ankle on each side,
  then both shoulders. Armour, Breach and Assault compare close and full
  reach. The gallery checks tread contact, limb spans and recovery on
  all three meshes. The renderer samples the same reach-dependent pose
  for the arm and beam origin.
  Tracks and Column compare the Medium tank and Railgun carrier.
  The renderer offsets each belt by the turn angle times its distance
  from the hull center. The tank uses the extended barrel position for
  shell release. The carrier’s pulse follows the recoiling rail tips.
  Motor and Convoy follow the Scout car and Recon rover up a bridge ramp.
  Wheel travel comes from visible positions. The turret turns about the
  pitched roof mount. Burst fire starts at 0.16 s and the laser at 0.22 s.
  Both read the world-space muzzle from the rendered vehicle.
  Robotics and Range compare the Kestrel sentry and Argent Weaver.
  The renderer records each live emitter position after the upper body
  turns and any hit reaction is applied. The laser samples that position
  at 0.20 s for the Kestrel and 0.24 s for the Weaver.
  The simulation records `repaired_at` only when programmable matter
  restores HP. Unit snapshots expose `repairing` for that second and
  `locked` during the shared weapons lockout. The Foundry fixture checks
  these flags across recovery, reload and the next full-health tick.
  The hero catalog supplies recruitment keys and weapon types in pairs.
  `ui/heroes.js` assigns equipment by recruitment epoch and role. The
  portrait expands the field mesh into canvas triangles. Muster and
  Escort keep the same frame when switching zoom. Check all 28 heroes
  with `mise run art:front` and reload persistence with
  `hero_weapon_and_reload_follow_recruitment_epoch` in `mise run smoke`.
  The Priest uses dress and careMarch. The simulation records the patient
  on the same treatment clock as the Medic. The Prophet uses raid and
  raidMarch. At frame four, all pulses sample the same staff crown and
  volley heading. Compare Vigil with Procession in `mise run art:front`.
  The final channel of each worker frame follows the equipment meshes.
  Its five points are neck, hip, tool origin, shaft endpoint and head
  direction target. The Citizen and Engineer share these points.
  Workwear in `mise run art:work` compares the pair across 14 epochs.
  The fixture checks seven clips and their transitions on all three meshes.
  Bridge repair in `mise run art:work` stages a stationed Engineer on
  Twin Fords. The worker snapshot supplies `workPoint` for active bridge
  maintenance and friendly Engineer site work. Automatic maintenance
  leaves the Engineer available for orders. The trial verifies wear,
  facing, mallet contact and the return to idle.
  The chop track samples the swing from windup to impact. The WebGL client
  controls its timing and recovery. The walk and carry loops use separate
  stride lengths. Poses use local coordinates in 1/64 map units.
- Worker detail follows rendered pixels per map unit, including the capped
  device pixel ratio. The field mesh gives way to the intermediate mesh at
  2.5 and the full mesh at 3.7. All three share one skeleton. Compare
  `target/art/medium.png` and `target/art/reference.png` from
  `mise run art:crowd` at identical zoom. Material
  values −1 and −2 select faction cloth and skin at draw time. Value −3 selects
  the basket contents by resource. Values −4 and −5 select the tunic and
  cap colors by epoch, with Feudal variation from a stable worker ID. Append
  `#procedural` to the offline file URL before loading for the original Citizen.
- Run `mise run art:siege` to build the offline [siege replay](../art/siege.html).
  The [fixture](../scripts/art-siege.cjs) checks recruitment, travel, crew
  count, reduced motion, pivot length, recoil and the playback controls.
  Winch and push loops begin at Blender frames 101 and 109. The renderer
  samples the winch from the same shaft angle as the handles, and advances
  wheel rotation and walking distance from observed positions. Weapon
  release occurs 0.2 seconds into the visual volley. Simulation damage
  still resolves on the original tick.
- Blender reads the [three source materials](realistic-art-strategy.md#references-and-material-sources)
  and packs their brightness into the red, green and blue channels of
  `assets/workwear.png`. The offline build embeds that texture. For the body
  each triangle carries three surface codes after its material. Negative
  codes store the layer and two 11-bit UV coordinates in a 24-bit integer.
  The vertex shader unpacks them before interpolation. This keeps the
  fabric attached as the limbs move. The bake also casts 64 rays per
  vertex in the rest pose for local occlusion. The client computes smooth
  normals after posing so the sunlight follows the movement.
- Run `mise run art:timber` to compare both versions in
  `target/art/citizen.html`. The comparison checks the worker's position,
  action, grove supply and Settlement timber on each tick. The separate
  `timber.html` replay keeps the riverbank overview.
- Run `mise run art:work` to replay construction, berry picking, quarrying
  and both metals in `target/art/work.html`. The [work orders](../scripts/art-work.cjs)
  check clip changes, Workshop completion and each delivered load.
  The first year funds both farming studies, captures `first-winter.png`
  and checks the return of the deer in spring.
  First harvest repeats berry picking in the Prehistoric Age. The opening
  fixture builds a home and records `opening-v.png`, `opening-h.png` and
  `opening-field.png` in the same directory. Roundhouse roof faces encode
  the position around the eave in finish values 4.01 through 4.41.
  They also verify stroke timing and repeatable deposit meshes without
  advancing the terrain random sequence. WebGL finishes 7, 8 and 9
  distinguish quarry stone, iron and gold.
- Run `mise run art:match` to write `target/art/match.json`. The
  [match fixture](../scripts/art-match.cjs) stages 40 friendly Citizens at
  1920 × 1080. It runs three trials per zoom level and checks that the
  final stocks agree with the fixture. For one trial per view,
  `mise run art:match -- --pair` writes `target/art/match-pair.json`.
  Use `mise run art:match -- --native --pair` for hardware diagnostics.
  This disables software fallback and writes `target/art/match-native-pair.json`
  only after checking the reported device. Omit `--pair` for six native runs
  in `target/art/match-native.json`.
  Each of 600 samples includes a simulation tick,
  drawing and a synchronous pixel read. Check the device field before
  comparing timings across machines. The report counts WebGL submissions and triangles
  across all passes, bytes supplied to WebGL buffers per sample and samples
  over 33.3 ms. The largest sampled JS heap value excludes GPU memory
  and can be rounded by the browser. Where available, `WEBGL_multi_draw`
  submits multiple visible ranges in one call. The triangle counter sums
  all ranges in either path.
- For real-time pacing, run `mise run art:match -- --trace --native`.
  It writes `target/art/trace-native.json` after two 60-second trials.
  Omit `--native` for a diagnostic run in `target/art/trace.json`.
  The [profiler](../scripts/art-profile.js) calls the game frame loop on
  browser refreshes without a blocking pixel read. Each trial checks 600
  simulation steps and the final stocks. A hidden page, resize, lost context
  or gap above the game's 500 ms clock cap invalidates the trace.
- If headless Chromium cannot access the GPU, run
  `mise run art:match -- --profile`. Open `target/art/profile.html` in desktop
  Chrome and select **Profile GPU**. Keep the window visible and unchanged
  for both views, then select **Download trace**. The page runs offline
  with isolated preferences and saves. **Run unverified diagnostic** means
  the device check failed. The standalone view follows the window and
  display density. Match drawing buffer dimensions and map scale before
  comparing with automated runs.
- Run `mise run art:crowd` to produce `procedural.png`, `citizen.png`,
  matching `-contact.png` and `-field.png` sheets and `crowd.json` under
  `target/art`. The field sheet stages all four team colors.
  The [render fixture](../scripts/art-crowd.cjs) builds a synthetic crowd
  in an isolated page. After ten warmup frames it times thirty draws with
  a synchronous WebGL pixel read. A separate close view crosses the 16-bit
  index limit with 40 workers and checks that same-seed reloads discard
  old poses. Close other workloads before comparing runs.

### Settlement profiling

Run `mise run art:match -- --settlement` to stage 30 completed buildings
at 1920 × 1080. The fixture replaces the view in a disposable offline
match and leaves the simulation untouched during sampling. Each of four
views gets eight warm-up frames and 100 timed frames with a one-pixel
synchronous readback. The last view upgrades one House on frame 51.
After timing, the fixture checks removal, replacement and restoration.
Inspect `target/art/settlement-profile/timings.json` and the four PNG files.
The fixture counts calls to the building generator and bytes sent through
both WebGL buffer upload methods. It excludes startup allocations.

Use `mise run art:match -- --settlement --native` to require a verified
device and save under `target/art/settlement-native`. If headless Chromium
cannot initialize the GPU, run `mise run art:match -- --settlement --profile`
and open `target/art/profile-settlement.html` in desktop Chrome. The page
uses the current window size and yields to the browser every ten samples.
It records the device, dimensions, zoom scale and hardware verification
alongside timings. Keep the window visible and fixed until Download trace
appears. Compare runs at matching sizes on the same device.

### Ground surfaces

Run `mise run art:terrain` to capture thirty-six views in `target/art/terrain`.
The [offline check](../scripts/art-terrain.cjs) samples both cart tracks,
the bridge centers and the riverbed. It checks that regenerating cover
leaves the random sequence untouched, that water moves and that returning
to a fixed clock reproduces the image within antialiasing tolerance. It
also checks moving and reduced-motion foliage and loads generated desert
and mountain maps. The test checks the plateau rim against its world
coordinates. Compare `grove.png`, `stand.png`,
`food.png`, `stone.png`, `peak.png` and `ridge.png` at the same map seed.

Compare `north.png`, `south.png`, `shore.png`, `lake.png` and `coast.png`.
The water shader follows the centerline in `river()` and the beach curve in
`frontierRelief()`. Keep those curves aligned when editing the map.
The river uniform uses the two permanent deck centers and signed grades.
Frontier maps supply a zero span to skip river geometry. Downstream
wakes and a short band of shade start at the deck edge. The cached
snapshot keeps dry land while the renderer shades water live.
Procedural waves avoid sampling mip levels across cached fragments.
Reduced motion holds the surface clock at zero. The terrain check samples
green values on open water and the bridge boards, then compares red and
blue values in the river before atmospheric lighting.

Inspect `street.png` for the five-house footpath fixture. The renderer
builds strips of worn soil after the terrain snapshot and before contact
shadows. It rebuilds them when the map, visible sites, resource positions
or ages change. Unit movement alone does not invalidate a path. The test
checks a wall detour, water exclusions and a sample between the two
southern homes when the buildings disappear and return. Inspect
`doorstep.png` for the return fence, bench or jar and the open approach.

The same street hosts four controlled fronts. [Weather](../ui/weather.js)
draws two drifting layers of periodic noise into a small canvas. The
simulation clock drives the particles and the leading and trailing edges
fade in both directions. The renderer adds wet soil, rain rings and
snow after the dry terrain snapshot and before the paths. Roof tiles,
foliage, yards and paths use their own surface detail. Wind bends branch
tips in the color and shadow passes and turns cloth around the flagpole.
Reduced motion holds branches and flags still, removes particles and
rings and keeps the local surface response. The simulation still moves
the front. The offline check compares surface changes with motion
disabled, repeats a paused frame and advances the clock for each front.

Run `mise run art:front` to generate `target/art/front.html`. The crossing
fixture checks initial concealment, sight at both ends of each strike,
deck impacts, axle height on the approaches and matching simulation
timelines at two zooms. The model galleries, including Civic, use staged snapshots and
check mesh coordinates before capturing the WebGL scene. Grounds compares
[medical wards and training yards](../ui/yards.js) at close and field zoom.
The fixture checks the five ward tiers and both training sites at a fixed
epoch for distinct geometry, entrance contacts and valid coordinates
through all four damage stages.

Run `mise run art:battle` to generate `target/art/battle.html`. The
[battle fixture](../scripts/art-battle.cjs) checks health thresholds,
repairs, loss of sight, clock resets, mounted movement, reduced motion
and zero HP on a retained settlement. WebGL assembles damaged buildings
outside the intact mesh cache. In the model pass, negative red encodes
damage stage and the high part of green carries local deformation.
The path and yard passes keep their signed coordinates.

The client compares consecutive visible snapshots and uses the
[target ID in each shot](decisions/026-volley-targets.md). Melee contact
for procedural infantry occurs at 0.22 seconds. Bow and crossbow release
occurs at 0.24 seconds, before projectile travel. A surviving target
reacts to the first visible arrival and a fallen target to the last.
The simulation still resolves damage
on its own tick. The renderer delays visual reactions until contact.
Visible HP restores structural wear on load. Transient debris, falls
and ruins clear on load, loss of sight or a change of match.
Wind and snow use the existing 108-second forecast cycle. Dynamic
weather controls the seasonal tint independently of combat.

Run `mise run art:events` to generate `target/art/events.html`. The
[event fixture](../scripts/art-events.cjs) stages four regional hazards
and a scouting sequence. It checks reduced motion, compares the shroud
over black and white backgrounds at three sizes and verifies reloads.
The WebGL ground pass follows roads and precedes shadows and bridge decks.
The exploration renderer caches a distance field derived from the sight
grid. Only the simulation decides which cells are visible.

The lighting fixture holds the camera over two Feudal cottages. Dynamic
fronts use a 240-second daylight cycle. The shadow filter varies with
daylight and local front coverage. A moving cloud texture follows world
coordinates. The yard pass reduces precipitation under eaves and keeps
the middle of an open court exposed. Window panes reserve fractional
plain finishes between 0.14 and 0.42 for household lamp intensity.
The retained mesh stores the chimney mouth and plot center together.
The weather layer checks sight at the plot before projecting smoke from
the mouth. Reduced motion omits smoke and cloud movement. Tests isolate
smoke from the HUD and count lit pixels before the sky color is applied.

The player uses the committed `assets/ground.jpg`. To rebuild it on macOS,
run `mise run art:ground`. The [Blender bake](../art/ground.py) uses curl
on the first run and verifies [source checksums](../art/ground.json) in
`target/art/ground`. The [terrain study](realistic-art-strategy.md#ground-materials)
lists the artists. The top two quadrants contain vegetation and soil.
The bottom two contain gravel and a periodic noise field. The renderer
uploads each quadrant separately with its own mip chain.

[Terrain painting](../ui/terrain.js) builds a separate half-resolution RGB
mask for Twin Fords. Red controls wear, green follows gravel at the waterline
and blue excludes paths from the deck without erasing the shore.
The WebGL minimap marks both crossings and the flat renderer paints them
on the terrain canvas. The mask, verge clumps and ruts have no effect on
the simulation.

[Bridge geometry](../ui/terrain.js) takes its centerlines from the two
permanent decks in the map atlas. The renderer uploads the static boards
and rails when the map changes. Boards receive shadows and write depth
before the rail and actor passes. Only the rails cast onto the deck.
Ground units use the plank profile on the ramps and raised span.
The simulator still owns all positions, routes and crossing permissions.
The terrain check issues a movement order across each bridge and saves
a view of the worker at midspan.

The temporary deck uses the visibility-filtered pontoon project. The
renderer retains its planks, hulls and ropes until the lane, building
bank, progress or owner changes. The banner uses the regular cloth pass.
Completed and closing spans share a walking height. After removal the
renderer retracts the visible boards for up to 1.4 simulation seconds.
This last animation carries no units and ends immediately on a new
project, a match change or reduced motion. Rival projects under fog
vanish immediately. The flat renderer retains its painted pontoon.
The [terrain check](../scripts/art-terrain.cjs) stages both banks and
lanes and verifies coverage, closing, withdrawal and lost sight.

### WebGL submission

The renderer retains the walls, roofs and banner poles of completed
Prehistoric settlements and basic homes as well as Feudal halls, homes
and basic workshops in a shared buffer. It allocates
slots in powers of two, up to 64 slots of 1,280 triangles each (6.56 MiB
maximum). A Feudal hall or Courtyard House reserves two slots. Growth reallocates the buffer. Once allocated, each slot can be
updated independently. Position, side, model and upgrade changes invalidate
the affected slot. Leaving the visible set releases the slot and a terrain
change clears all slots. Banner cloth still follows the animation clock.
Other buildings, unfinished sites, oversized models and overflow use the
dynamic mesh. Both passes share the same visible ranges, with individual
draw calls on devices without multi-draw support.

The [renderer](../ui/renderer.js) groups static geometry into runs of 48
triangles and caches visible ranges per camera. The bounding rectangles
cover both the projected model and its ground shadow. Below 1.75 framebuffer
pixels per map unit, trees and ferns omit smaller sprays. Retained
branches keep their attachment points. Harvesting uses the same crown count at either
zoom level.

[Plant geometry](../ui/geometry.js) builds needle sprays, broadleaf clusters
and fern fronds in the upper-right quadrant of the existing surface texture.
The generator draws into the upload canvas and leaves the source asset
unchanged. Surface values 16 through 31 encode the tile index and two
corner bits. The visible and projected passes use the same coverage threshold.
An opaque shadow program keeps the indexed worker bodies independent of
leaf texture lookups. Mountain rock uses finish 10. The static ridge mesh
and its loose stone share a seed derived from the summit coordinates.

On the second frame with the same projection the renderer copies ground color before
shadows and actors. The snapshot uses alpha to flag water for live shading.
The renderer immediately restores framebuffer opacity. On subsequent frames
it samples dry land through the temporarily unused workwear slot, then
restores the cloth texture before drawing actors. The same relief triangles
still write depth. During a pan the renderer offsets samples from the
original snapshot and shades newly exposed strips directly. Linear
filtering can soften fine detail between pixels. The renderer captures
fresh ground when either offset exceeds a quarter of the corresponding
viewport dimension or the camera stops away from the original position,
even while paused. Zoom, viewport, resolution, map or material changes
invalidate the snapshot. The copy is capped at 3840 × 2160 pixels in area, about 32 MiB
of RGBA data. Larger views shade the terrain directly.

The [worker stream](../ui/actors.js) shares a vertex when position index,
material and UV all agree. Normals are accumulated on the original skin
before splitting seams. The body buffer uses 16-bit indices and shifts
the vertex attribute base for each additional group. Shadows come from
the convex outline of each connected garment or body piece projected
onto the ground. All casters write the same coverage into one reusable
RGBA mask at 65% of the CSS viewport dimensions. Four bilinear samples
soften the union of the shadows in one fullscreen triangle. This avoids
darkening overlaps and preserves terrain depth for workers and tools.
The mask borrows texture unit zero during composition, then restores soil.
Branch tips move with the simulation clock in both passes. Reduced weather
effects disable sway. The renderer expands the visible bounds for motion
and filtering.

### Order feedback

Skirmish rules in `src/rules.rs` select the founding tradition. `src/heritage.rs` applies its tradeoffs. Area guards keep their post in the simulation. `src/tactics.rs` handles orders and `src/combat.rs` handles interception. The interface draws the assigned area from simulation data.

The [wall planner](../src/walls.rs) owns section positions and costs. The browser passes friendly anchor centers at both ends. The planner fits the gap in steps of at most 60 by 36 and reports blocked sections for the preview. The [renderer](../ui/architecture.js) uses the same limits and extends the last panel into a tower. Run `mise run art:siege` to inspect `target/art/tower-curtain.png`.

The Economy panel calls `dispatch_idle` with a goods index and head count. [Workforce](../src/workforce.rs) checks live visibility and reachability and issues ordinary gathering orders. There is no stored quota to restore on load.

The [worker view](../src/view.rs) identifies the resource or site for the
current leg, including the depot while carrying goods. The [overlay](../ui/orders.js)
resolves this identity through visible state. It extends the displayed path
from the last safe waypoint to the target before applying visibility clipping.
Military building orders retain the target in the client for the lifetime
of that order in the current session. Loading restores the military route
without the temporary target association.

### Sound

[The browser score](../ui/music.js) reads the visible snapshot after exploration filtering and schedules recorded notes against Web Audio time. Audio cannot issue orders or advance game time. The browser stores four volume percentages and mute under `riverbound.sound.v1`. No audio state enters a replay. [Source recordings and cue map](music.md) describe the bank. Run `mise run check:browser` to check offline signal, switching cues, both speaker buttons and pause behavior.

[Outdoor sounds](../ui/soundscape.js) share the score’s audio context. Camera distance, visibility, local weather and solar time drive five looping tracks. Short effects use the visible strike and worker lists. The browser build embeds the field recordings and their index as a pair. [The offline audio test](../scripts/test-audio.cjs) renders stereo samples separately from music.

### Day and night

The [power simulation](../src/power.rs) defines the daylight interval and the length of a cycle. [The browser adapter](../src/view.rs) sends both in the atlas. The match clock, lighting and river mist use simulation seconds. Clear skies keep the scene evenly lit while the clock still reports the solar cycle.

### Delegation and diplomacy

[Worker commands](../src/workforce.rs) check the selected store, reserve and crew size. Recall uses pairs of worker and order IDs. [Relations](../src/relations.rs) expires a pact on game time and validates the participant against the truce mask on reload. [Scenario codes](../ui/skirmish.js) version the setup separately from saves. [Decision 031](decisions/031-offline-orders.md) describes the ownership and verification.

## Offline saves

Each version 13 slot has its own browser storage key under `riverbound.v2.`.
Its checksum covers the simulation, camera, selection and visible checkpoint.
The client loads exact Rust state into a separate WebAssembly instance and
validates the checkpoint before replacing a live battle. Writes use a new key
before retiring the previous autosave, so a stale tab cannot delete a newer save.
The importer reads the visible version 1 checkpoint or the version 2 checkpoint
and precise routes. It starts a new economy with five workers per faction,
restores the player's farms, food and existing troops, and retires timed drafts.
The rival rebuilds its economy. Version 1 uses Relaxed. Version 2 retains difficulty.
Version 3 loads with empty production queues, full health for previously indestructible buildings and workers, and the original settlement and troop health. Version 4 also stores ordered training jobs, remaining simulation steps and damage. Version 5 persists node reserves, farm yields, pickup progress, cargo, delivery destinations and pending orders. Older saves start with full reserves and empty packs.
Version 6 adds an immutable map seed. Rust regenerates forest obstacles and
resource coordinates independently of the rival's mutable random state. Saves
from versions 3 through 5 retain their original deposits and camera scale.
Version 7 preserves map size, faction slots, individual citizen records and
the map seed. Rust regenerates the layout before validating routes, sites and
the stocks of each deposit. Older saves initialize citizen records at import
and retain their original Twin Fords coordinates.
Version 8 adds order IDs, truces, previous work, shelter, mineral reserves,
upgrades and a bounded ledger of deliveries. Earlier games keep their
existing deposit indices and cargo. New seams under existing buildings are omitted.
Version 9 preserves building upgrades, decisions about incompatible recruits,
rally orders, construction fractions, free recruits, engineer qualifications,
bridge wear and water conditions. [Building lifecycle](decisions/006-building-lifecycle.md).

See the [physical economy decision](decisions/005-physical-economy.md).
The existing storage prefix lets the browser discover previous slots.
The autosave clock uses active browser time, independent of simulation speed.

Version 11 includes study state in the visible checkpoint. Version 10
slots load with no previous studies or delivery evidence.

Version 12 persists the Hall, discipline, host, survey clock and installed
retrofit. Version 11 checkpoints compare the original flood fields and
start with an empty academy. The optional local advisor is off by default.
The browser sends only evidence counts and flags to an available on-device
model. Rust accepts a fixed numeric allocation and a host ID through the
study command. [Decision 009](decisions/009-parallel-studies.md) covers
fallback, replay and rollback.

Version 13 records portable kits, the shared pontoon and player godmode.
The browser stores a confirmed, pending code in the paused view and never
stores a partial sequence. [Decision 010](decisions/010-crossings-and-testing.md)
describes the simulation boundaries. The optional balance feature is built
by `mise run balance` and runs without a display or model.

The balance feature also owns the offline [trial runner](experiments.md).
Proptest is a Rust dev dependency. Bombadil runs from the locked npm tools.
The browser pilot adds an observation script only to a disposable HTML copy.
Neither tool ships in the game. Set `CHROME_SHELL` to a local chrome-headless-shell
executable to override Chrome discovery in the pilot.

The [payment verification decision](decisions/024-bounded-payments.md) owns
the standalone Kani 0.68.0 check. Rustup and Cargo must be on PATH. The first
run installs the verifier under `target/verifiers`, its release bundle under
the user's Kani home and its matching nightly through rustup. It leaves the
pinned game compiler unchanged. The [installation guide](https://model-checking.github.io/kani/install-guide.html)
describes platform support. Keep the Kani-only crate outside the game graph.

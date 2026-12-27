# Flint & Fission art direction and production plan

**Production review · 21 December 2026**

The [visual art roadmap](roadmap.md#visual-art--twin-fords) tracks the playable work and the next pass. The studies below record decisions at the time of each experiment. Native GPU profiling remains deferred.

Build one playable riverside worksite in Twin Fords. Use Blender for the source art and test it in the existing orthographic client. Defer engine changes, paid tools and mass asset production until the scene looks convincing in motion and plays well on the target Mac.

The visual target is a settlement that looks built, occupied and shaped by water. At normal zoom a player should see where logs travel from the woods to the workshop. At close range, wheel ruts, worn thresholds and stacked offcuts should explain how people use that space. At field scale, the crossing, opposing forces and open routes must remain obvious.

## Outdoor work and deliveries

Use the worker’s animation to place objects. The hammer head sets the height and position of the plank. The worker’s stride turns the wheels, and the ground height under each wheel sets the tilt of the cart. A partial load should look lighter even when the player pauses.

Show the cart only when the worker carries food or timber with Carts researched. Keep miners’ baskets distinct. Check a full load against the open Depot gate and verify that the gate closes after delivery. Use the handbook’s Feudal, Industrial and Information scenes for comparison. The pale blue pattern should appear only on hidden parts of a friendly worker. A worker inside a shelter should disappear entirely.

## Fields and harvests

Follow the worker’s palm through the reach and return stroke. The garden sickle has a wooden back with individual stone edges. Later sickles use a continuous blade. From Steam onward, a rake gathers loose straw next to a mechanical reel. These are visual cues for the same gathering order. A worker picking berries should have empty hands until the fruit comes away.

Keep three cues distinct. The season changes the height and colour of standing grain. The food left on a plot controls how many rows have been cut. A farmer at work starts the wheel or reel. Check these cues on both plot sizes, including sloping ground. Anchor each root to the ground beneath it and keep the machine frame rigid.

## Livestock

The goat pen occupies the strip below the planted rows. Leave the middle of the front fence open. Give the two animals different coats and feeding rhythms. Sample the slope at each hoof, fence post and stool leg. The research thumbnail uses the same goat on level ground.

An empty stool means no farmer is assigned. The seated milker is part of the farm artwork and stays visible while a farmer delivers food. Grazing alone never signals income. Keep the rate and staffing rules in the simulation. Compare the unstaffed and staffed views in the handbook before changing the silhouettes.

## Wild herds

Keep the herd on its simulation trail. Stagger individual starts, then bring every deer back to its position in the group at the end of each step. A planted foot holds its place until the swing begins. Use that contact for the lead animal’s prints. The grazing muzzle follows the terrain and the pale underside of the tail signals alarm.

Check the same group at rest, on its autumn trail, in flight and beside a hunter. A deer beside a hunter replaces one in the group. When there are more hunters than visible deer, show the others standing guard. The food counter remains the measure of stock.

## Winter wolves

Use the herd’s protection status and the hunter’s progress to time the encounter. The wolf lowers its head before a lunge, pins its ears and lowers its tail when breaking away. When help arrives, turn from the current position before running back to the edge of the herd. Clear the trail when the herd leaves view or a fresh match starts.

Keep the wolf’s winter coat distinct from the scout’s harness. Compare the same hunt with a lone Citizen, a second hunter and a scout. Check the carried food and health after pickup as well as the animation. The milder outcome must remain visible even when the camera is too far away to see the wolf’s jaw.

## What the review changed

The [80 Level interview](https://80.lv/articles/how-isometric-environments-are-made) describes detailed modeling, reusable pieces, material development and a separate lighting pass. Apply that division of work to a scene we can rearrange. A finished background would lock in shadows and objects that Flint & Fission needs to remove, build, obscure or relight during play.

| Earlier assumption | Revised decision |
| --- | --- |
| More detailed models will solve the cartoonish appearance. | Compare proportions, light, materials and motion separately at gameplay size. Spend detail where the difference survives zooming out. |
| A hybrid renderer will be fast. | Treat baked surface detail on real-time geometry as a hypothesis. Measure frame times, memory and offline size before expanding it. |
| Start with a complete settlement, wildlife, mounts and effects. | Prove one work cycle first. Add the expensive second skeleton and atmospheric effects only after the first scene passes review. |

The [current renderer](../ui/renderer.js) already samples surface textures, projects shadows and draws contact shading. It requests WebGL 1 and supplies position, tint and a surface identifier to its vertex shader. An exported GLB needs an import and shading path. The [building](../ui/architecture.js) and [actor](../ui/actors.js) builders also serve as useful baselines. The first matched captures below isolate a change in architecture and roof mapping. They leave the terrain, people and surrounding lighting unchanged.

## Art direction for the first scene

Choose one documented place and period compatible with the selected opening epoch. Collect landscape photographs, building sections, tool references and footage of people lifting or chopping. Record sources and distinguish evidence from artistic interpretation. Set a scale sheet using a standing Citizen, doorway, axe, log and bridge width. Render a plain gray version through the game camera before painting any textures.

| Subject | Direction | Review in motion |
| --- | --- | --- |
| Terrain and water | Follow the flood line from exposed gravel through damp earth to dry grass. Cluster reeds in sheltered pockets. Break repeated textures with broad moisture and soil variation before adding fine grit. | Pan along the bank. A ford must read differently from deep water, and decorative stones must leave valid routes clear. |
| Architecture | Give the workshop a plausible load path from rafters to posts to footings. Vary roof edges and timber widths. Place stains under runoff and wear near hands and feet. | Build, complete and remove it. Check that shadows, props and scaffolding follow the building state. |
| People and equipment | Ground proportions in the scale sheet. Distinguish a worker from a guard by stance, tool and silhouette. Reserve strong faction color for cloth, shields and pennants. | Identify roles and all four factions against sunlit ground and dark trees. Keep selection outlines visible. |
| Animation | Start with idle, walk, chop and loaded return. Plant the supporting foot, turn the hips before the strike, align both hands to the handle and let the torso recover. Shorten the loaded stride. | Interrupt a swing, reverse course, pause and change speed. Watch for foot sliding, floating tools, snapping joints and motion continuing during pause. |
| Light and atmosphere | Use one consistent sun direction, soft skylight and restrained contact darkening. Bake local surface relief. Keep directional shadows responsive to the scene. | Compare clear afternoon, overcast and night. Check silhouettes, fog boundaries, double shadows and roofs hiding workers. |

Use the [field journal](design-system.md) and [Twin Fords interaction guide](isometric-design.md) when judging readability. Preserve the legibility of real orders even where a physically accurate prop would be too small to recognize.

## Production workflow and ownership

1. **Environment artist** — Assemble a reference board, scale sheet, camera-matched composition and lighting study. In Blender, author one modular workshop, a tree cluster, cut logs and a small ground material set. Keep editable sources and reusable pieces. Review a neutral render alongside the lit scene.
2. **Character artist and animator** — Fit a shared human rig to a Citizen and guard. Mark foot contacts, grip points and impact frames. Match stride to distance traveled. Use in-place clips so the simulation remains in control of position. Review a side view for mechanics and the game view for readability.
3. **Technical artist** — Export a versioned GLB interchange sample. Validate axes, scale, pivots, bounds, UVs, triangle counts and clip names. Bake high-resolution detail into base color, normals, roughness and local occlusion. Export only channels the client uses. Check texture seams and minification at the actual screen size.
4. **Offline client owner** — Prototype a build-time conversion of one static mesh into indexed geometry and an embedded texture atlas through the [offline packager](../scripts/play.py). Test UVs and normal lighting on that mesh before adding animation. Compare a small baked pose sequence with skeletal playback for the Citizen, including memory cost at crowd scale. Keep authoring tools out of ordinary builds.
5. **Art lead and playtesters** — Review paired stills and short clips. Record which version reads better, why, and the next change. Seek specialist review of anatomy, historical construction and movement before duplicating the kit across epochs.

Track source URL, creator, license, redistribution and modification rights, attribution, tool version and export settings for each asset. Verify rights for embedded offline distribution and future public builds. Keep unverified assets out of releases. Provide a named root mise task for repeatable exports if the prototype becomes a supported workflow.

### Source art

Use Blender to regenerate the committed assets. The Sculta wheel comparison produced no game assets and has been retired.

### Runtime boundaries

Follow [decision 015](decisions/015-epochs-and-rendering.md). Rust owns positions, routes, visibility, resources, construction and combat outcomes. The client interpolates visible movement and poses. An axe impact must never award timber. Decorative paths and plants must never change navigation or expose hidden activity. Derive variation from stable visible inputs and keep it consistent across reloads.

Keep the current camera, picking coordinates, shared model builders and flat fallback available. Use the existing models for unsupported assets and failed loads. Test the new path behind a reversible client switch. If WebGL 1 cannot meet a measured requirement, compare a small WebGL 2 prototype with the same scene and device. Document any dependency, interface or ownership change under the [architecture rules](../ARCHITECTURE.md) before adoption.

## Delivery plan

| Stage | Deliverable | Decision to advance |
| --- | --- | --- |
| 1. Establish the baseline | Build with `mise run play`. Save a Twin Fords match and record opening epoch, viewport, device scale, camera, weather, simulation time, browser, hardware and build. Capture close, normal and Fit views plus a movement clip. | Reproduce the same framing and action. Agree on the target Mac and performance budget. |
| 2. Prove the composition | Gray workshop, riverbank, crossing, tree line, Citizen and guard at the actual camera angle. Run the wheel comparison separately. | Players can locate the crossing, identify the worker and place a building without misleading scenery. Choose the modeling workflow. |
| 3. Prove the surfaces | Embed the workshop and bank materials. Compare geometry alone, then materials, then lighting with the camera locked. | Reviewers can point to improvements at normal zoom. The scene opens offline with no missing textures. |
| 4. Prove the motion | Play through walking to timber, chopping, carrying and returning. Show several Citizens out of phase and a nearby guard. | Contacts look grounded at normal speed. Interrupted orders, pause, replay and reload preserve gameplay behavior. |
| 5. Stress and decide | Test a crowded four-faction match and a second map seed. Compare the existing and proposed paths using the same workload. | Pass the review below or narrow the failing feature and repeat. Keep the existing renderer available for rollback. |
| 6. Expand the kit | Produce a second building and a contrasting epoch from the same workflow. Then add combat clips, mounts, siege equipment, seasonal vegetation and weather effects in separate batches. | Record time per approved asset, reuse, package growth and visual consistency before scheduling the remaining catalog. |

## Acceptance review

Treat the numerical limits below as proposed pilot budgets. Record actual baselines first. If the existing build misses a target, document that gap and agree on a revised budget before judging the prototype.

- **Visual quality.** Show five reviewers unlabeled, order-randomized pairs at normal zoom. Aim for at least four to prefer the new scene for realism. Ask what looked artificial and why. Treat this as directional feedback from a small group.
- **Playability.** Have the same reviewers identify faction and role, select a worker behind a roof, find the crossing and issue a gather order. Compare errors and median completion time with the baseline. Investigate any increase in errors or slowdown over 10%.
- **Performance.** On the agreed Mac at 1920 × 1080, run three warmed 60-second trials per version. Target a 95th-percentile frame time below 33.3 ms in the crowded scene. Report peak memory, texture memory estimates, draw calls and stutters alongside the median trial result.
- **Delivery.** Keep pilot growth within 20% of the baseline HTML bytes and median cold start within 10% of baseline over five launches. Open the file with networking disabled. Test missing assets, disabled WebGL and context restoration. Check Chromium, Safari and Firefox before wider rollout.
- **Regression.** Exercise fog, picking, building placement, resource depletion and save/reload. Add browser assertions for visible actions and run `mise run check:browser` and `mise run check` for implementation changes. Follow the [verification skill](../.agents/skills/verify-change/SKILL.md) and [roadmap](roadmap.md) before closing a milestone.

## First study · Feudal Workshop

The [reproduction guide](stack.md#workshop-art-study) covers the Blender export and offline browser captures. This is an architecture study on the player side of Twin Fords. The complete riverbank composition, movement study and player review are still open.

- The first study drew a 636-triangle Workshop from a roughly 22 KB indexed mesh. A stepped entrance, oak braces, open bench bay and flue replace the generic industrial details. Slate courses follow the roof pitch. The large repeated slates, sharp timber edges and uniform plaster stood out at close zoom.
- The captured Workshop occupies the same site and reaches the same completed state at 18 seconds in the original WebGL, revised WebGL and flat views. Selection rings can overlap the roof. Inspect those separately before changing the visibility rules. The flat painter struggled with overlapping roof planes, so it retains the earlier model.

## Second study · The south ford timber route

[Replay the delivery](stack.md#timber-delivery-study) to inspect the approach, grip, strike and loaded return. The Workshop is a landmark along the route. The Settlement receives the load under the existing simulation rules.

- Twin Fords shares a shoreline between the ground texture and reed clusters. Mud, gravel and shallows soften the transition to open water. The crossings retain the map's deck positions. The WebGL ground shader also reduces texture distortion and glare on other maps.
- The WebGL grove shows one to six standing trees while timber remains. Stumps replace trees as supply falls. Only visible deposits contribute to the mesh. The capture starts with 400 timber, reaches 384 at pickup and credits 16 to the Settlement on delivery.
- The Citizen uses a distance-based stride, a two-handed axe and a shorter loaded step. The near side of the grove has a cutting block. From other approaches the worker may face the stand without making exact blade contact. This first worker and the trees used procedural geometry. The replay samples simulation ticks and cannot establish continuous frame rate or animation smoothness.

## Third study · Rigged Feudal Citizen

[Reproduce the comparison](stack.md#citizen-rig-across-all-epochs) with the same worker,
route, camera and starting resources. Both models delivered 16 timber in
103 captured frames. The Blender version has a narrower waist, bent knees,
gloved hands, a belted tunic and separate axe and log attachments. Changing
the spacing and height of the grove keeps the grip and strike visible from
all four tested approaches at a distance of 19 units. Other distances and
uneven ground can still leave a gap or cause the blade to pass through wood.

The WebGL client interpolates baked poses. Two levels of detail add about
0.68 MB to the offline build. At field scale the body uses 362 triangles,
down from 1,296 in the close view. The first 40-worker software WebGL trial
using full detail at field scale took roughly 71 ms per draw at the median,
compared with 39 ms for the old worker. Keep the lighter mesh for field
views. The isolated comparison at 1056 × 720 with 40 workers gave these
times over thirty measured draws after ten warmups.

| Model | Median | 95th percentile |
| --- | ---: | ---: |
| Original procedural Citizen | 39.35 ms | 40.7 ms |
| Blender field mesh | 35.2 ms | 38.0 ms |

Both exceed the proposed 33.3 ms budget in this software WebGL test.
A synthetic draw with synchronous pixel readback cannot establish the
hardware frame budget for a full match.

## Fourth study · Construction and gathering

The Feudal Citizen now uses one skeleton for idle, walking, chopping,
carrying, building, picking and mining. Each detail level has 82 baked poses.
The body turns through the shorter angle and blends over two simulation
ticks (0.2 seconds). Shared tools follow the hands across a transition.
A basket replaces the log bundle for food, stone, iron and gold. The hammer
also covers repair and retrofitting. Later passes extend the rig to
Engineers and combat units. Flat rendering retains the original figures.

Run `mise run art:work` and open `target/art/work.html`. Scrub through the
last step, first contact and pickup. In the five seeded trials the builder
finished a Workshop and the four gatherers each deposited 16 units of the
expected resource. The berry picker reaches a lower branch. At close zoom
the regular clusters of berries and flat faces of the ore boulders still
stand out against the ground. Give those resources more varied silhouettes,
surface detail and contact shadows in the next environment pass.

### Crowded match

`mise run art:match` stages 40 friendly Citizens on Twin Fords and runs
60 simulated seconds per trial. The 1920 × 1080 test includes simulation,
scene preparation, drawing and synchronous pixel readback. It ran alongside
other checks on SwiftShader before the final tool and target selection
adjustments. Native WebGL failed during shader compilation on the test Mac.
These diagnostic timings cannot establish hardware frame rates.

All six trials ended with identical stocks. The ranges below span three
runs per view. Both views exceeded the budget in software.

| View | Median per tick and draw | 95th percentile |
| --- | ---: | ---: |
| Field | 62.15–87.4 ms | 92.5–148.8 ms |
| Close | 92.9–106.7 ms | 117.4–132 ms |

**Next study** — Profile a hardware-accelerated match at both zoom levels
against the 33.3 ms frame budget. Separate CPU mesh preparation from GPU
drawing and compare the two meshes at the same camera position before
extending the rig to guards or more epochs.

## Fifth study · Feudal workwear

The bright stripe across the old tunic and the flat planes on the arms
stood out in the chopping and building views. The revised worker wears
a shoulder cape with its hood folded down, a gathered linen tunic, rolled
sleeves and a leather sling that leads to the belt pouch. The shoulder
cloth carries the faction dye. Cap and tunic tones vary by Citizen and
stay consistent between zoom levels. Rawhide straps hold the logs together.

### References and material sources

- [Paul Fish on isometric environments](https://80.lv/articles/how-isometric-environments-are-made)
  informed the review at two camera distances. At field scale, check the
  shoulder color, load and tool silhouette. At close range, check how the
  sling crosses the hood and how the hem moves over the working knee.
- [FIT's history of the chaperon](https://fashionhistory.fitnyc.edu/chaperon/)
  informed the short shoulder cape. The outfit combines historical cues
  with gameplay color coding. The exact cut, sling and palette are artistic
  choices.
- Shape the largest cloth folds around the belt, elbows and shoulders. Keep the fabric readable at a distance by varying broad areas of color beneath the fine weave.

The three 1K diffuse images under `art/materials` are unmodified downloads
from Poly Haven under its [CC0 asset license](https://polyhaven.com/license).
Only a 256 × 256 derived texture ships in the offline build.

| Source | Creator | Runtime use |
| --- | --- | --- |
| [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass and Rico Cilliers | Tunic, cuffs and hem |
| [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) | colormass and Rico Cilliers | Hood, cap and trousers |
| [Brown Leather](https://polyhaven.com/a/brown_leather) | Rob Tuytel | Boots, gloves, pouch and sling |

### Review

Compare the four approaches in `target/art/citizen-contact.png` with the
field view in `target/art/citizen-field.png`. Replay the five orders in
`target/art/work.html`. The work cycle and delivery quantities are unchanged.
The new body has 666 triangles at field scale and 2,776 at close range.
The pose data and embedded texture add about 1.37 MB over the fourth study.

The lowered hood, sling and boots give the figure a clearer silhouette.
The face and grips still simplify at close range. The folds follow the
skeleton and have no independent cloth motion. Review the next art pass
against a real chopping reference, particularly the shoulders, hand spacing
and shift of weight before impact. The rocks and shrubs beside the worker
remain conspicuously geometric.

## Sixth study · Weight transfer and resource sites

Watch the worker from the side in `target/art/citizen.html`. The axe rises
on the shoulder side. The hips start the downswing, the upper glove slides
down the handle and the head settles briefly at the block. The
[Forest Service splitting sequence](https://www.fs.usda.gov/t-d/pubs/pdfpubs/pdf18232812P/Part11b_UsingAnAx.pdf#page=28)
informed the staging. The 0.9 second cycle follows the game clock. The
positions are authored poses, with a two-link solve for knees and elbows.

The gloves have separate finger shapes, and the face has cheekbones, eyes
under the brows and a mouth line. In the binding pose the close body has
3,244 triangles and the field body has 778. The Blender bake checks the
space between the hands, alignment with the shaft, clearance around the cap
and foot contact. Inspect the strike from all four directions in
`target/art/citizen-contact.png`. The check at the block uses a fixed reach
of 19 units. A different stopping distance can still leave a visible gap.

At the worksite, look for low fruiting shoots at hand height, gaps between
conifer branches and smaller fragments at the feet of rock faces. Mineral
veins use the same world coordinates across adjacent faces. The procedural
patterns use the location of each deposit, so revealing another deposit
does not rearrange the visible ones. The resource positions, amounts,
collision rules and deliveries are unchanged.

**Next review** — Check the revised silhouettes and faction recognition
at normal speed before reducing detail. Keep the close shots as references
when profiling the extra geometry and material shading. Hammer and pick
contact still depends on the shape of the worksite. The gloves follow the
tool as one grip and the fingers do not articulate separately.

## Seventh study · Renderer review

The first profile traced two avoidable costs. Twin Fords submitted all
66,464 scenery triangles for both the model and shadow passes, even when
zoomed in on the workshop. Each close Citizen also expanded 3,244 triangles
into 9,732 vertices on every draw. The renderer now skips offscreen geometry
and submits 3,309 indexed body vertices while preserving UV and material
seams. The field body uses 956 vertices instead of 2,334. See the
[renderer notes](stack.md#webgl-submission) for grouping and shadow rules.

| Review finding | Change and check |
| --- | --- |
| Loading the same map could reuse the last worker pose. | Tie pose history to the simulation instance. Compare a same-seed replacement with a clean pose after a time gap. |
| Contact shading followed the simulation position ahead of the walking feet. | Use the interpolated position for the worker and contact patch. |
| A screen-edge crop could remove the shadow of a tall object still reaching into the view. | Include the full projected shadow in the static bounds test. |
| A full close crowd exceeds one 16-bit index range. | Split uploads into indexed draws and check the total body index count and shadow batches with 40 workers. |
| Removing back-facing triangles changed the appearance without a clear timing gain. | Keep both sides and use separate projected outlines for cast shadows. |

### Matched software diagnostic

One paired trial per view compared commit `a7f8a06` with this revision
at 1920 × 1080 on SwiftShader. Each trial ran 600 ticks of the same staged
match with 40 friendly Citizens, including a synchronous pixel read.
All four trials ended with the same resource totals.

| View | Median before | Median after | 95th percentile before | 95th percentile after |
| --- | ---: | ---: | ---: | ---: |
| Field | 107.30 ms | 60.00 ms | 129.90 ms | 82.50 ms |
| Close | 194.05 ms | 102.85 ms | 216.50 ms | 126.20 ms |

In the separate 1056 × 720 crowd fixture the median dropped from 71.45 to
30.00 ms and the 95th percentile from 74.20 to 30.50 ms. The smaller
fixture excludes simulation and resource deposits. In matched captures,
685 of 760,320 field pixels and 376 of 540,800 axe-contact pixels changed.
The simplified shadows can fill a concave fold. Fine foliage changes at
distance. Review those differences at the riverbank and around the boots.

The full software scene still misses 33.3 ms. Hardware acceptance remains
open. Run the three trials per view on a native renderer, record the device
and measure presentation intervals separately from synchronous readback.

### Repeatability and remaining costs

The instrumented `mise run art:match` then ran three more trials per zoom
on the revised build. Each view produced the same final stocks every time.
The measured JS heap sample peaked at 73.1 MiB in Chromium. This rounded
reading does not include GPU allocations or establish total peak memory.

| View | Trial medians | Trial 95th percentiles | Mean triangles per sample | Mean draws | Mean buffer upload |
| --- | ---: | ---: | ---: | ---: | ---: |
| Field | 60.0–60.3 ms | 82.7–83.0 ms | 83,481 | 85 | 1.44 MB |
| Close | 103.25–103.3 ms | 126.1–126.6 ms | 174,164 | 37 | 4.29 MB |

All 3,600 samples exceeded 33.3 ms. Culling splits the original eight
draws into more visible ranges. Test the submission overhead on the
target GPU before tuning the range size. At close zoom, profile the
4.29 MB of dynamic uploads per sample and compare GPU interpolation
against the existing CPU skin before reducing the character meshes.

### Zoom and animation review

A command can refresh a snapshot halfway through a stride. The renderer now
retains the prior tick and the distance advanced when the same worker is
still in the same pose at the same coordinates. A new simulation still
clears the history. The crowd test compares the rendered frame before and
after a mid-stride refresh.

Repeated zoom changes also rebuilt scenery and the indexed body buffers.
The renderer now keeps the two scenery versions for the current terrain
and reuses a stream per body mesh. This trades some resident memory for
fewer stalls. The zoom regression in `mise run art:crowd` recorded eight
static uploads before the fix. The same sequence now needs one for the
new intermediate mesh. Browsers with `WEBGL_multi_draw` can submit
disjoint visible ranges together without drawing the intervening geometry.

The intermediate mesh uses 1,556 body triangles from 2.5 to just below
3.7 rendered pixels per map unit. It adds about 1.03 MB to the offline
file. Compare the two crowd captures at identical scale. The sleeves and
tool edges lose some fine detail. Inspection zoom keeps the full body.
The original field and full pose libraries are unchanged. The field,
close, block contact, riverbank, food and ore captures matched pixel for
pixel on the same software renderer.

The following comparison uses the first trial at each zoom from
`ad4d8ad` and one new paired run. The test covers 600 simulation steps
per view on SwiftShader at 1920 × 1080 with synchronous readback.

| View | Median before → after | p95 before → after | Mean submissions | Mean triangles | Mean upload |
| --- | ---: | ---: | ---: | ---: | ---: |
| Field | 60.3 → 59.75 ms | 82.9 → 82.2 ms | 85 → 10 | 83,481 → 83,481 | 1.44 → 1.44 MB |
| Close | 103.3 → 68.7 ms | 126.6 → 90.8 ms | 37 → 12 | 174,164 → 97,832 | 4.29 → 2.35 MB |

Both trials ended with stocks of 975, 845, 360, 0 and 0. The field
difference is small enough to treat as noise. All 1,200 samples still
exceeded 33.3 ms. The native Chromium process exited before the scene
could load here. Run `mise run art:match -- --native` on a GPU host and
record frame presentation intervals in a separate interactive trace.
Prioritize field terrain fill cost and worker skinning in that trace.
Retain the full inspection mesh while evaluating GPU interpolation.

### Native profiling protocol

Use the [real-time profiler](../scripts/art-profile.js) for the next
hardware decision. The historical match benchmark advances one tick and
forces pixel readback on every sample. The profiler drives the same two
views of the 40-worker match at normal game speed. The game clock advances in
100 ms steps while workers interpolate on browser refreshes. Each trial
checks the final tick and stocks. The generated copy keeps preferences
and saves isolated from the playable build.

1. Run `mise run art:match -- --trace --native` at 1920 × 1080. For desktop
   Chrome, use `mise run art:match -- --profile` and open
   `target/art/profile.html`. Keep the window visible at a fixed size.
   Save the JSON from **Download trace**. Repeat three times on the same
   device. Record the display refresh rate alongside the traces.
2. Check device, drawing buffer dimensions and map scale. A masked device
   or software renderer leaves hardware acceptance open. Compare the two
   zoom levels separately. A dense display can select a different mesh at
   the same browser zoom.
3. Inspect the p95 browser callback interval against the 33.3 ms target.
   This measures scheduling cadence. Use a browser performance recording
   to verify compositor presentation and dropped frames.
4. Compare elapsed time inside the game frame call with the sampled WebGL
   timer. Frame calls include simulation, UI, submission and any driver
   stalls. The WebGL timer spans commands on the scene context and excludes
   the separate canvas overlay. These measurements overlap. Subtracting
   one from the other cannot isolate CPU time.
5. Where available, `EXT_disjoint_timer_query` samples every fourth frame.
   The profiler polls asynchronously, caps outstanding queries at 16 and
   discards the view's GPU readings if the timer becomes disjoint. A null
   GPU result means timing was unavailable. Check the recorded sample count
   before interpreting the distribution.

If long frames coincide with high GPU times, isolate terrain fill and
shadow overdraw at a fixed camera. If frame calls are long while GPU times
stay low, profile worker skinning and uploads before changing the models.
Avoid another geometry reduction based on software timings alone.

The managed Chromium process failed during startup when Apple's
`MTLCompilerService` could not be reached. The OpenGL retry did not
produce a verified hardware context. The local SwiftShader run exercised
both levels, including download and resize interruption checks.
Hardware acceptance remains open.

The automated diagnostic recorded these results in Chromium at 1920 × 1080.
Both views ended with stocks of 975, 845, 360, 0 and 0. SwiftShader exposed
no WebGL timer. The GPU column stays empty until hardware measurements
are available.

| View | Refresh intervals | Callback p95 | Frame call p95 | GPU p95 |
| --- | ---: | ---: | ---: | ---: |
| Field | 965 | 66.7 ms | 61.3 ms | — |
| Close | 856 | 83.4 ms | 70.6 ms | — |

The animation review also found that a worker leaving and reentering
visibility within a simulation step could interpolate from an old position.
The renderer now drops that worker's old position while preserving the
stride of continuously visible workers. The crowd regression compares
the reveal frame with a fresh appearance at the same tick.

### Ground materials

On Twin Fords, review the road at three distances. At field scale the two
routes should remain readable. In the middle distance, the carts should
appear to follow the same ruts onto the planks. Up close, inspect the grass
between the tracks, broken edges and shaded stones under shallow water.
The painted road follows the original route anchors. Its slight variation
is decorative. The flat renderer and minimap share the new painted paths.

The offline bake uses three [CC0 Poly Haven materials](https://polyhaven.com/license).
Each source contributes color, OpenGL normals and ambient occlusion.

| Scan | Artist | Use |
| --- | --- | --- |
| [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni | Leaf detail over broad changes in moisture |
| [Brown Mud Dry](https://polyhaven.com/a/brown_mud_dry) | Rob Tuytel | Exposed earth in wheel ruts and broken verges |
| [Dry River Pebbles](https://polyhaven.com/a/dry_river_pebbles) | Amal Kumar | Gravel above and below the waterline |

The bake fixes the light direction to match the current scene. A moving
sun would need separate normal data. A rotated, larger moisture field breaks
up repeated patches, with finer variation in the grass, soil and reflected
light. Water keeps moving when the camera stops. On the frontier, inspect
the continuous ocean edge, fading grove shadows and gradual changes in
lake depth. These are visual depth cues. Navigation and water boundaries
still belong to the simulation.

#### Ground cost and follow-up

A paired SwiftShader run compared the previous build (`675dd5d`) with
the terrain revision at 1920 × 1080. Each fixed view used the same
40-worker match with 600 synchronous samples. A separate exploratory
pan used its first 100 ticks, shifting the camera right by two map units
per tick. Both builds ended with identical stocks for each workload.

| View | Median before → after | p95 before → after |
| --- | ---: | ---: |
| Field, still | 59.5 → 56.1 ms | 81.7 → 78.0 ms |
| Close, still | 67.95 → 64.8 ms | 90.3 → 86.8 ms |
| Field, moving | 59.8 → 72.4 ms | 79.8 → 92.4 ms |
| Close, moving | 68.2 → 79.4 ms | 88.8 → 99.1 ms |

The offline file grew by about 0.77 MB. The snapshot saves work at rest.
Camera movement invalidates it, exposing the extra surface samples.
Measure panning on native hardware before extending the cache. If the
cost persists, test world-space tiles that reuse overlapping land as the
camera moves. Inspect tile seams, changing zoom, water animation and
subpixel motion against the uncached view.

### Woodland and rock review

The timber sites retain six harvestable conifers and the original cutting
block. At close zoom, inspect the exposed stem between sprays, the ends
of stacked logs and the worker's reach over the block. Removing a crown
leaves a stump at the same terrain height. Scenery groves mix conifers
and broadleaf trees with low fern fronds, fallen leaves and contact shade.
The new foliage uses intersecting textured planes on actual branch axes.
A plane can still look thin when seen edge-on. Wind animation remains open.

The mountain study replaces a single conical summit with three intersecting
crests. Local erosion breaks the outline. Loose stone and low plants break
up the transition into the surrounding grass. Compare the quarry with the
iron and gold deposits. Moss should be visible on ordinary stone without
covering either mineral vein. The rising ground and cliff faces are visual
features. The simulation retains ownership of the obstacle footprints.

Review the captures from `mise run art:terrain` alongside the timber and
gathering replays. The terrain fixture uses full visibility for inspection.
The replays exercise actual scouting, resource changes and deliveries.

The first 1920 × 1080 paired run compared the previous terrain build
(`27fa832`) with the woodland pass. Each view staged 40 workers and ran
600 steps on SwiftShader with synchronous readback. Both runs ended with
stocks of 975, 845, 360, 0 and 0.

| View | Median before → after | p95 before → after | Mean triangles before → after |
| --- | ---: | ---: | ---: |
| Field | 56.1 → 62.0 ms | 78.0 → 85.4 ms | 87,889 → 91,587 |
| Close | 64.8 → 68.9 ms | 86.8 → 92.4 ms | 102,632 → 99,212 |

The close view costs more time even with fewer triangles. Measure overlapping
leaf fragments and the projected shadow pass separately on native hardware
before simplifying the crowns. Include a dense forest and a moving camera.

## Woodland lighting and order feedback

Keep the sun angle fixed so the shadows under people, structures and trees
agree. The renderer now filters their combined silhouette on the ground.
The darker contact at the feet and trunks stays sharp. Cooler light in the
lower branches separates them from the grass, while the upper sprays catch
warmer light. A small amount of blue haze softens the high rock faces.

The simulation clock drives a wave across the canopy. Only the branch tips
move, and the same bending calculation projects their shadows. Check a
paused game and the reduced weather option alongside the running view.
In both cases, foliage should stay still.

Use the grove and summit from `mise run art:terrain` to review the light.
Use `mise run art:work` for the interaction check. A selected citizen should
mark the visible resource or building, stop at a reachable position beside
it and mark the depot on the return trip. Verify the route stays clipped
through unexplored gaps.

The lighting pass adds one fullscreen draw and a reusable 3.34 MiB shadow
mask at 1920 × 1080 CSS pixels. A single `mise run art:match -- --pair`
run with 40 workers returned the same stocks as the woodland baseline
after 600 steps per view.

| SwiftShader view | Median before → after | p95 before → after |
| --- | ---: | ---: |
| Field | 62.0 → 57.6 ms | 85.4 → 80.1 ms |
| Close | 68.9 → 66.0 ms | 92.4 → 87.7 ms |

These are separate runs with synchronous readback. Repeat on a native GPU
before attributing a speedup to the shadow mask. Check fine leaf shadows
while panning, especially at low zoom where thin branches can flicker.

## Entrances and foundations

The second Feudal Workshop export uses 936 triangles and a 32 KB indexed
mesh. Compare the recessed plank door, rafter ends, stepped threshold and
anvil in `target/art/detail.png` after `mise run art:capture`. The roof has
smaller slate courses and scattered moss. Limewash darkens at the eaves
and along the footing. The chimney uses separate brickwork and coping.

At normal zoom, look for a patch of worn soil extending from each main
doorway. The patch appears when construction finishes. It follows the
building and disappears when the building leaves the visible scene.
It is a visual cue and does not track individual footsteps. The shared
house model extends its foundation farther into uneven terrain.
The [capture check](../scripts/art-view.cjs) compares the same placement
at 18 seconds in the original, authored and flat views.

## Feudal hall and turret

The open turret and arched gate distinguish the main settlement from
the workshop. At ordinary zoom, check the tower silhouette and the
team flag against the road. In `hall.png` from `mise run art:capture`,
inspect the recessed windows, separate stones around the arch and
the join between the front eave and the round shaft. The two slate
directions should follow their respective eaves. The tower has an
exposed timber platform behind a crenellated parapet.

The default WebGL hall uses 1,190 triangles including the flag at each
upgrade level. The previous model used 956, 956 and 1,172 respectively.
These counts exclude the two ground triangles for the yard. The new
geometry uses the existing material textures and draw batches. The
classic and flat variants keep the earlier hall. Building placement,
collision and interaction remain in the simulation.

## Feudal homes

Compare the House, Longhouse and Courtyard House beside the stone hall.
The House has a steep timber gable, the Longhouse has a braced porch and
the Courtyard House turns two smaller gables toward the lane. Check the
flag against the roof at field zoom. At close zoom, inspect the shutters,
limewash, split wood and water cask. The cask appears with the first upgrade.

The [home renderer](../ui/architecture.js) uses the plot coordinates to
choose plaster, roof tone, shutter colour, pitch variation and chimney side.
It reuses the existing material sheet and contact pass. In the Twin Fords
fixture the visible models including banners have these triangle counts,
excluding the yard.

| Home | Previous | Revised |
| --- | ---: | ---: |
| House | 416 | 572 |
| Longhouse | 440 | 750 |
| Courtyard House | 992 | 1,056 |

The [capture workflow](stack.md#workshop-art-study) plays the same
construction and upgrades in the three presentation modes. The detailed
models apply to age 5 in WebGL. Later housing types retain their earlier
models.

Next, profile a busy settlement on a native GPU at field and close zoom.
Measure the cost of rebuilding static walls alongside animated banners.
The Longhouse has the largest increase. Check the porch and barrel at
low zoom before deciding which details to simplify.

## Settlement footpaths

Use `mise run art:terrain` and inspect `target/art/terrain/street.png`.
Follow the upper house to the northern cart track. The two homes south
of the hall share a path and the pair to the east join the southern road.
The central patch in a Courtyard House reaches the recessed entrance.

The default WebGL view adds paths for compatible House, Workshop and
settlement layouts. The renderer searches a local grid extending 192 map
units horizontally and 144 vertically on either side of a door. Twin
Fords supplies the cart tracks. Generated maps connect nearby entrances
of the same side. Later homes can join an existing path. An isolated or
blocked door can retain just its yard. The classic and flat views are
unchanged.

The path uses the visible map, including obstacles still under construction.
With fog enabled, only the player's entrances start paths. Clearance is
conservative around trees, water and raised regions. Wear is decorative
and does not affect unit orders, speed or placement.

## Dense settlement performance

The [settlement fixture](stack.md#settlement-profiling) compares a fixed
30-building layout with the same banners and camera motion. The initial
renderer regenerated every visible building on each frame. The revised
renderer keeps static geometry on the GPU and rebuilds the animated cloth
separately. The upgrade trial regenerated one building in 100 frames.
All four final PNG files matched the baseline byte for byte.

| View | Median before → after | p95 before → after | Mean upload bytes before → after |
| --- | ---: | ---: | ---: |
| Field | 62.8 → 58.2 ms | 64.8 → 59.4 ms | 2,122,512 → 71,568 |
| Close | 89.95 → 85.2 ms | 91.9 → 86.7 ms | 2,121,504 → 70,560 |
| Pan | 101.8 → 96.3 ms | 107.9 → 102.3 ms | 2,121,504 → 70,560 |
| Upgrade | 90.7 → 86.05 ms | 95.7 → 88.4 ms | 2,142,274 → 71,877 |

The table compares the baseline and final runs on SwiftShader with
synchronous readback. A second optimized run gave medians within
0.5 ms of the figures above. These trials
isolate rendering from simulation and exclude the initial upload. They
do not establish native GPU frame rates.

## Terrain during camera movement

The renderer now reuses overlapping dry ground during a pan. It shades
newly visible terrain and water live and keeps relief depth, shadows and
actors current. Fractional shifts can soften fine texture while moving.
The first stationary frame restores full detail even when paused.

In the same 30-building SwiftShader trial with synchronous readback,
the 100-frame pan used three ground copies. The median fell from 96.3
to 85.6 ms and the 95th percentile from 102.3 to 92.9 ms. A separate
pair of runs measured 96.5 and 85.55 ms at the median. The stationary
close view measured 85.7 ms after the change, up from 85.2 ms.

All four settled PNG files matched the previous build byte for byte.
The terrain check also compares moving and freshly shaded views across
the grove, road, shore and ridge, including the exposed edges.

When native profiling resumes, measure frame pacing on a verified GPU. Compare the cost
of refreshing ground with ordinary pan frames and the stationary close
view before reducing any material or building detail.

## Settlement edges and weather

Review the five-house street at both play scale and close zoom with
`mise run art:terrain`. The Feudal cottages and longhouses use a short
fence on one side. Cottages vary between a bench and a clay storage jar.
The threshold opens onto irregular paving, compacted soil and gravel.
The props are visual details and leave placement and movement unchanged.

Compare `Rain.png`, `Snow.png`, `Fog.png` and `Wind.png` in
`target/art/terrain`. These are staged views of the same street at the
center of a front. Rain darkens the ground and produces rings in pools
and water. Snow catches on exposed roof tiles, branches and grass with
less coverage on worn roads. Fog banks drift at different speeds. Wind
carries leaves and dust and bends foliage in the direction of the front.
The WebGL surface effects follow local exposure and clear as the front
leaves. The flat fallback shares the atmospheric layers and particles.

For the next visual review, follow a front across the river and into a
dense settlement. Check whether the transition between sheltered yards
and exposed streets needs more local variation. Keep worker silhouettes,
team colors and route visibility legible at normal zoom.

## Daylight and shelter

Run `mise run art:terrain` and compare `noon.png`, `dusk.png`,
`night.png` and `arrival.png` under `target/art/terrain`. The camera
stays on the same two homes. Watch the relative brightness of the panes,
the worker silhouettes against the grass and the dry soil beneath the
eaves. The last view puts one home inside a rain front while the other
still receives warm evening light.

Dynamic fronts use the existing four-minute sky cycle. The weather
layer cools ambient light at night and brings out warm light at dusk.
WebGL softens cast shadows under a front and lights cottage windows.
The direction of the cast shadows stays fixed to match the baked lighting.
Visible Feudal homes emit wind-driven chimney smoke even with clear skies.
The smoke is a screen overlay anchored to the modeled flue. It respects
fog of war but does not test depth against intervening branches.

Next, review the waterline at dawn and dusk. Look for changes in the
sky reflected in open water, broken highlights near the banks and
consistent brightness where bridges cross the river.

## Water and permanent crossings

Compare the same bend in `river-noon.png`, `river-dusk.png` and
`river-night.png` from `mise run art:terrain`. The reflective band follows
the channel, with broken highlights and darker water near the banks.
Dynamic fronts supply the sky color. Clear skies retain daylight.
Shallow water reveals gravel under scattered foam. A wet strip darkens
the river stones and the sand above the ocean waterline.

Inspect both permanent crossings for turbulence downstream of the
supports and shadows below the decks. The generated lake has slower
ripples, while the coastal waves break toward the beach. These effects
use the existing WebGL ground pass and leave navigation unchanged.
Reflections approximate the sky and clouds. Trees and units do not
produce mirrored images. Deployable pontoons retain their existing art.

## Permanent timber bridges

Inspect `north.png`, `south.png` and `crossing-0.png` through
`crossing-1.png` after `mise run art:terrain`. The permanent bridges have
raised boards with worn tracks, iron fasteners, split rails, diagonal
braces and stone abutments. A worker follows the original route across
the deck. The elevated boards receive the worker and handrail shadows.
The water stays visible between the supports and keeps moving in their
shade. The minimap marks the routes and the flat renderer keeps the
painted crossings.

## Temporary pontoon bridges

Run `mise run art:terrain`. Compare `pontoon-2-west.png` with
`pontoon-2-east.png` and `pontoon-2-open.png`, then repeat with lane 3.
The staged views show the build direction, a guide across the remaining
gap, a team banner at the starting bank and a timer above the deck.
Ropes sag between completed stakes. Iron straps and lashings secure the
timber floats. Check that the deck still supports a retreating unit
while the label reads Closing. The visual withdrawal starts only after
the simulation releases the span. Reduced motion skips that animation.

### Prehistoric settlement and first harvest

Run `mise run art:work` and choose First harvest in `target/art/work.html`.
Watch the worker slow into the picking pose and return with a full basket.
Compare the shoulders and stride with the Feudal berry picker. Both use
the same armature and tools. The warmer hide palette and the roundhouses
are artistic interpretations of the opening age.

In `opening-field.png`, follow the worn path between the three roofs and
the single dwelling. Inspect `opening-v.png` and `opening-h.png` for staggered
reed edges, grain running down each pitch, dark entrances and team flags.
The worker trial and the completed home are separate starts on Twin Fords.

### First engagement and visible harvest

Run `mise run art:work` and open `target/art/combat.html`. This staged
volley uses the game renderer. Scrub from the weight shift to the strike
and release at 0.32 seconds. Compare the Clubman and Rock Thrower with
the Citizen beside them. Check hand contact at each mesh resolution.

Inspect `target/art/harvest.png` from left to right. Each column removes
another quarter of the initial supply. Standing timber gives way to stumps,
berries thin on their stems and deposits recede towards their centers.
At zero the simulation removes the node and releases its footprint.

### Siege crews and impact

Run `mise run art:siege` and open `target/art/siege.html`. The fixture first
recruits a Ram Crew from a completed Workshop and issues a movement order.
The first five clips stage a controlled approach beside a Clubman.
The Prehistoric settlement and Feudal Capitol each start 30 HP below full
strength. The clips hold damage fixed to isolate movement and impact.

Check the operators’ gait against the wheel spokes. At 0.68 seconds the
ram strikes, the stone leaves its cup or the gun fires. Check clearance
between the beam, counterweight and axle and watch the crew turn the
winch during recovery. The operators are part of the engine’s visual model.
They cannot be recruited, targeted or lost individually.

**Hillside gate** isolates the footings of a diagonal wall. **Twin gates**
follows a single attack order at ten simulation ticks per second. The crew
climbs a staged plateau, breaks the gate at a T-junction and swings toward
the adjacent gate. Check the straight approach for sideways jolts. After
the first gate falls, the wall ends should stay apart. This visual memory
uses the surviving section IDs and resets when the match reloads.

### Regional hazards and exploration

Run `mise run art:events` and open `target/art/events.html`. The preview
uses Twin Fords seed 34 and suppresses local weather fronts for clarity.
Watch the entry at normal speed before the recovery time lapse. Fragments
separate from the burning trail, then ejecta and suspended dust follow the
shock wave. Hot fissures cool inside a broken rim on land. Water strikes
leave foam and ripples. Check that the public warning stays legible over
unexplored ground while the impact details remain hidden.

Compare flood currents, translucent ice plates and cracked drought soil
against the same landmarks. WebGL places these surfaces beneath bridges,
buildings and units. The 2D fallback uses simpler shapes. Reduced motion
keeps the region readable while suppressing fast particle and wave motion.

Drifting weather fog remains separate from exploration. In the scouting
sequence, compare the original shroud, temporary sight and remembered
terrain. The soft edge extends into known land so unexplored cells stay
opaque. Cross-browser review remains deferred.

### Battlefield and settlement study

Run `mise run art:battle` and open `target/art/battle.html`. The first
five scenes run live fights from staged starting positions. Six more
isolate individual actions on Twin Fords.

- **Frontage** follows six Lancers from South Ford to the Barracks. Step through the last second to check that all six stay separate and within reach.
- **Field** and **Close** start two opposing ranks of seven per side.
  Use the slider to compare the same tick at either zoom. The preview
  checks that both runs produce identical shooter and target pairs and
  casualties. Watch the outer horses take the bend, then follow a pike
  and the first arrow volley. Movement comes from observed positions
  so a hidden enemy route stays private. Health bars remain for damaged
  and selected units. At distant zoom, small team markers identify
  healthy troops.

- **Overview** and **Town** show the same 84 troops at zoom 1.7 and the
  current opening distance on a 1056 × 720 screen. Check that the number
  beside a chevron changes as riders separate. Compare the attack and
  casualty timelines before adjusting unit spacing. Frame 30 in each
  scene supplies the two ranks images in `art/handbook/` for the
  offline handbook. Refresh those files when the markers change.

- **Repair** follows a Feudal hall from intact to 75%, 50% and 25% HP
  and back. Check the first cracks, the broken roof and exposed frame.
  The restored view should match the original. Construction progress
  alone must never trigger the damage model.
- **Collapse** follows a boulder through the final hit. Watch for a
  directional spray of fragments, rising dust and broken masonry after
  the dust clears. Early settlements leave charred timbers. Later ones
  expose reinforcing rods. Ruins last up to 25 simulation seconds.
- **Cavalry** pairs a lancer and mounted archer against a guard. Follow
  the diagonal hoof pairs, knee and hock motion, reins, saddle blanket,
  weapon angle and fall. Infantry use helmet guards, shoulder plates,
  belts and quivers according to their equipment.
- **Materials** compares eight settlements at 40% HP. Column capitals,
  roof profiles, industrial stacks, glazed floors and rooftop equipment
  help distinguish epochs. The mesh check covers all fourteen ages.
- **Village** places a cottage, market and farm together. Inspect the
  washing line, awning edges, handcart, baskets, grazing sheep and grain.
  These details are decorative and leave the navigable space unchanged.
- **Seasons** samples the dynamic forecast at saved simulation times.
  Warm broadleaf colour accompanies wind. Frost builds and recedes during
  the snow cycle. The setting sun warms elevated surfaces. Clear matches
  retain the original daylight.

## Crossing and model review · 19 December 2026

Run `mise run art:front` and open `target/art/front.html`. Crossing and
Deck replay the same staged encounter on Twin Fords with live simulation
and limited sight. Follow the front wheels onto the ramp. The carriage
now pitches between the axles, while crew members stand on their own
footing. Weapon origins, impact effects and selection rings follow the
raised deck. Compare the same tick at both scales.

Streets, Companies, Machines and Fleet are posed studies. Review the
roofline and business end of each building before zooming in on the
materials. The shared builder now varies wall construction with age and
adds details such as boiler bands, hoist drums and gantry bracing.
The Stable has open stalls and a fenced yard beside a lower loft.
The radar reflector and assembly arms give late production buildings
distinct profiles. Clothing and sailcloth sample the workwear atlas in
local coordinates. Dished shields, draped robes, weapon fittings and
tracked vehicle equipment add depth to the existing procedural models.

### Shield Guard and Bow Crew · 19 December 2026

The two starting infantry types now share the Citizen armature, facial
geometry, garment textures and three detail levels. Each has a separate
march cycle. Blender exports glove, elbow, neck and pelvis positions
alongside the body. The game uses these positions to fit the shield,
spear, bracers, helmet, quiver and bending bow. This keeps the equipment
attached when the walk blends into a planted stance.

Open Drill in `target/art/front.html`. Each frame advances 20 ms.
At 0.22 seconds the Guard’s spear should meet the spark. At 0.24 seconds
the arrow should leave the drawn bow. Check the same equipment moving
on the sloped bridge in Deck. The drill is staged and the bridge replay
uses the simulation. The procedural fallback remains available for icons
and the comparison build.

### Civic architecture and infantry · 19 December 2026

In Civic, follow the bell tower as the School gains teaching wings, roof
lights and eventually twin turrets. The Research Center has a copper
observatory with an open telescope slot. The Hall of Heroes has a broad
staircase, bronze detailing and a columned entrance. Compare the second
frame with the final two to see the same buildings at full, half and
quarter health.

In Ranks, step through the Swordsman’s cut and Pikeman’s two-handed
thrust. Both reach contact at 0.22 seconds. The shaft follows the two
gloves, with limited adjustment for the ground slope. The armature uses
separate marches for carrying a long pike and a sword with a buckler.
Use Field and Close in `mise run art:battle` to check the same models in
a moving formation.

### Lancer and Mounted Archer · 19 December 2026

Select Riders in `target/art/front.html`. The first 0.8 seconds stage a
turn into the attack. Follow the diagonal hoof pairs, then check both
boots against the stirrups as the saddle rises. The Lancer holds the reins
in the left glove. The Mounted Archer loops them at the withers
so both hands can work the bow. The lance reaches contact at 0.22 seconds
and the arrow leaves at 0.24 seconds on the displayed clock.

Blender supplies the two seated riders. The horse uses procedural geometry
and motion, including a shaped barrel, neck and head with smooth lighting.
Use Cavalry, Field and Close in `target/art/battle.html` to compare a charge
and the two sides of a crowded engagement.

### Medical buildings and training grounds · 19 December 2026

Select Grounds in `target/art/front.html`. The left side follows the
Infirmary through its five medical tiers. Look for the covered cots,
washstand and herb beds. A second ward replaces the garden at Hospital
level. The Medical Center has glazed roof lights. A marked landing pad
appears with Air Rescue and remains on the taller Regenerative Institute.

The Drill Yard on the right starts with a timber shed, straw targets,
practice spears and a training dummy. The Military Academy adds a
permanent hall. From the Motor Age, a rope climb, ladder and hurdles
replace the spear rack and dummies. The gate and the medical entrance
align with the same paths throughout upgrades.

Compare frames 1–5 with 6–10 for partial damage. The last three frames
show the two ends of the progression and the damaged late buildings at
field zoom. Equipment is scenery. Training and healing rules are unchanged.

### Mounted fire and command · 20 December 2026

In Volley, step from 0.24 to 0.32 seconds. The archer releases first.
At 0.26 seconds the Dragoon fires past the horse’s right ear. The stock
drives the shoulder back over 50 milliseconds while both boots stay in
the stirrups. The reins loop over the horn to free both hands. The shot
and smoke use the baked release pose so they stay behind during recovery.

In Heroes, follow the Chariot Lord’s transverse crest and the Banner
Knight’s twin plumes as the riders turn. The mantles follow the shoulders
and lift with the trot. Check the saddlecloth chevrons on the outside of
the turn. Both commanders use the Lancer’s seated thrust. The changes
affect presentation only.

### Field medicine and Raider combat · 20 December 2026

Open Aid in `target/art/front.html` and compare the same sequence in
Patrol at field zoom. The Medic carries a canvas pack, turns toward a
visible patient when stationary and unwinds a dressing between both
hands. Treatment works up to 85 map units away. The animation shows
preparation at the Medic’s position. Walking takes priority while moving.

The Raider plants the lead foot and cuts with a short curved blade.
Check the swing at 0.22 seconds, then follow the free arm through recovery.
The blade responds to elevation within a limited arc. Close targets can
still fall inside its reach. Combat and healing rules are unchanged.

### Crossbow and matchlock · 20 December 2026

Open Reload in `target/art/front.html`. The Crossbowman releases the bolt
at 0.24 seconds and the Arquebusier fires at 0.30 seconds. Check the string
return, butt against the shoulder, muzzle flash and drifting powder smoke.
During recovery, follow the right glove from the trigger to the string
or barrel and back. Line shows the same sequence at field zoom.

Both troops share a carrying stride. The reload gestures are compressed
to fit the existing two-second firing interval. Moving during the second
half blends the hands back into the carrying pose. The simulation keeps
its existing weapon power, range and rate of fire.

### Marine and Rifleman · 20 December 2026

Open Firelock in `target/art/front.html`. The Marine wears a folded hat
and crossed buff belts. The Rifleman carries a rolled blanket over a pack
and wears a short visor. Watch the Rifleman open the breech and reach
for a cartridge while the Marine brings the musket upright.

Formation places three of each unit in the same field view. Compare the
smaller rifle flash and thinner smoke with the Marine’s longer plume.
Both reloads fit the existing one-second firing interval. The gestures
are abbreviated for play. Attack power, range and cadence are unchanged.

### Gunner and Ranger · 20 December 2026

Open Burst in `target/art/front.html`. The Gunner on the left braces a
drum-fed weapon in a wide stance. The Ranger on the right shoulders a
shorter carbine. Look for the steel helmet and ammunition pack on the
Gunner, and the soft brim, headset and antenna on the Ranger.

Step through the first volley. The Ranger fires at 0.14 seconds and
the Gunner at 0.20 seconds. Both fire three rounds spaced 86 milliseconds
apart. The shoulder absorbs each kick and the muzzle returns to aim.
Squad shows two volleys at field zoom. Check that the small flashes and
smoke leave the silhouettes readable. The simulation still resolves
one attack per unit per volley.

### Exosuit · 20 December 2026

Open Armour in `target/art/front.html`. Watch the Exosuit brace against
a nearby Raider, turn the right shoulder and retract without extending
past the target. Breach shows the full 45-unit reach against a wall.
Assault places both attacks side by side at field zoom.

The Exosuit retains its short-range laser. The gauntlet fires at 0.26
seconds and holds for 0.12 seconds. The shoulder plates and leg pistons
follow the baked joints. Watch the gap between the tread and ground
during the approach. Damage, range and movement speed are unchanged.

### Hero roster · 20 December 2026

All 28 heroes use the infantry or mounted poses. The recruitment card
shows the field model. War heroes wear a red and gold cuff, research
heroes a green and pale blue cuff. Look for the difference in silhouette
first. The Fleet Admiral wears a cocked hat while the Cartographer
carries a chart case. The Orbit Marshal has armoured shoulders and the
Astrobiologist carries specimen vessels.

Run `mise run art:front` and open `target/art/front.html`. In Muster,
each group of six frames follows one pair from stride to recovery and
reload or reset. Switch to Escort at the same frame to judge the pair
next to ordinary troops. Check both the weapon and the off hand.
Melee contact precedes the arrow by 20 ms. Later pairs share a weapon
family, so their headgear and carried tools have to distinguish them.
Check that the beam stays attached throughout its pulse.

### Temple specialists · 20 December 2026

Open Vigil in `mise run art:front` to see the Priest lower a bronze
bowl during treatment. The Prophet extends a free hand while holding
the sun wheel forward. Two pulses leave that wheel together at 0.28 s.
Procession adds the Medic at field zoom. Compare the short field coat,
pale linen coif and dark hood as the three figures walk and stop.
The cards use the same garments and equipment as the field models.

### Engineer · 20 December 2026

Use Bridge repair in `target/art/work.html` after `mise run art:work`.
The Engineer faces the deck while wear remains. Check the mallet at
the top of the lift, the fastener at contact and the return to rest.
The rope coil and banded head identify bridge work. Site repairs use a
steel hammer and retrofits use a narrower peening hammer. All three
share the same swing and grip. A split apron follows the walking legs.

### Citizen workwear · 22 December 2026

Run `mise run art:work` and choose Workwear in `target/art/work.html`.
The Citizen stands on the left and the Engineer on the right. Each epoch
has six views covering rest, walking with a pick, carrying food, raising
the hammer, striking the workpiece and standing at field zoom. The
Engineer carries a different kit as the settlement advances. Compare
the same 84 views in **How to play → Workwear** in the handbook.

The Citizen follows the settlement epoch. The early waistcloth and
head wraps give way to felt caps, canvas braces and protective shells.
The Orbital pack follows the spine when the worker bends. Tool materials
and bindings change while the baked cutting edges and grips stay in place.
Use the simulated Workshop and First harvest orders to inspect the
transition into work and the return with cargo.

### Repairing a Settlement

Run `mise run art:district` to repeat the three live repairs on Twin Fords, seed 34. Each trial starts a match in Feudal, Industrial or Information, removes 16 HP from the founding Settlement and empties the timber stockpile. One Citizen waits beside the building while a second cuts and delivers timber. The trial checks the hammer direction, repair cost, final HP and release of the builder. The handbook shows the stock and health from each frame.

### Canine Scout · 20 December 2026

Run `mise run art:front` and open `target/art/front.html`. Scout follows
a staged walk, trot, turn and stop. Watch the wrist and hock above each
planted paw. The walk has four separate footfalls. At a trot the diagonal
pairs land together. Switch to Trail to keep the same frame and compare
the harness and shoulder height with a Citizen at field zoom.

The model uses a deep chest, tucked flank, tapered muzzle and a dark
saddle marking blended into the coat. The girth runs behind the forelegs.
The tail counters a turn and the ears move independently at rest.
Movement comes from visible positions. The animation needs no enemy
waypoints and changes neither sight radius nor movement speed.

Run `mise run art:scouts` and open `target/art/scouts.html` for the two
stride views plus Footing and Watch. Follow the front paws up the bridge
and check when the hind paws leave the bank. In Watch, look for the
dyed shoulder strap, raised muzzle and still tail as the scout faces the
herd. The scout keeps its position. A player can move it at any time.

### Kestrel sentry and Argent Weaver · 20 December 2026

Run `mise run art:front` and select Robotics in `target/art/front.html`.
The Kestrel on the left has reverse knees, a long barrel and finned
capacitor banks. The Weaver has forward knees, ceramic scales and
an extending projector. Switch to Range on the same frame to check
the beam origins, ground contact and silhouette at field zoom.

The middle second stages the end of a 12-second lockout. Both projectors
fold and amber indicators replace the active optics. The Weaver draws
its scales forward below half health. The repair sweep follows actual
restored HP and can finish on the frame that brings the unit to full
health. The gallery stages these states. The Foundry test checks them
against the simulation and a saved game.

### Scout car and Recon rover · 20 December 2026

Compare Motor and Convoy at the same frame in `mise run art:front`.
The Scout car has a high cab, a short bonnet, four wheels and a
recoiling burst gun. The rover spreads its weight over three axles and
carries a raised optical head above a low laser mount.

Watch the front wheels crest the ramp while the rear wheels are still
climbing. Each wheel samples the road independently. The hull takes its
pitch from the outer axles. Tire rotation follows visible travel and
stops when the vehicle stops. The turret can fire across the road
without changing the direction of the hull.

### Medium tank and Railgun carrier · 20 December 2026

Open Tracks and Column in `mise run art:front`. Follow a shoe along the
lower run as the hull climbs the ramp. It should stay planted until it
comes around the rear wheel. The five wheel stations on each side
sample the ground independently. The hull follows the average front
and rear heights. This is a visual approximation of suspension travel.

Compare the tank’s single cannon, cupola and radio aerials with the
carrier’s long cooling banks and open paired rails. The tank fires at
0.24 s and the carrier at 0.32 s. Check the barrel returning to battery
against the stationary turret. At field zoom the carrier’s brief
discharge should leave both the vehicle and target visible.

### Historical progression · 20 December 2026

Use the [historical reference](epoch-history.md) when placing a new asset
on the timeline. Streets compares an open hunting rack and teaching fire
with the Copper roundhouses. Companies starts with the hide mantle on
workers and fighters. Workwear follows the transition from stone and
copper tools to metal equipment. Keep later campus and observatory
models for the chapters that support their materials and institutions.

### Early workshops and the first three ages

Run `mise run art:work` and compare the `craft-*.png` views under
`target/art`. The trial grants starting supplies and a truce, then places
buildings, buys flint, funds all three required studies, pays both epoch
costs and reloads the Bronze workshop. Clear skies isolate the building
changes. The settlement, workshop and their orders keep their identities.

- **Prehistoric** — Compare the raised hammerstone, impact, shaft shaping
  and scraper poses. The hide frame faces the artisan. Flint blades and
  completed hafts appear independently. The fish rack thins with supply.
- **Copper** — Compare the roundhouse, ore, clay furnace and copper blades.
  Upgrading the Town Center adds a flat-roofed hall among the roundhouses.
- **Bronze** — Look for a raised civic courtyard, shaded entrance and clay
  tablets. The Workshop uses a supported crucible and open molds. The pour
  starts with Bronze casting. The animation carries no independent game state.

### Copper and Bronze districts

Run `mise run art:work` and compare `target/art/district-*.png`. These are
staged views on the same ground. They isolate building identity and upgrades
without asserting which orders are available in a match.

- Compare Copper roundhouses and reed roofs with Bronze earthen halls,
  timber lintels and plaster roof edges. The Bronze Drill Yard and Infirmary
  keep their practice equipment and shaded beds.
- Follow the spear racks and shields to the Guard School. Look for slings,
  stones and targets at the Marksmen’s Lodge.
- Check the temple stair and paired braziers against the hero monuments
  and the meeting benches. Grain bins and jars identify the depot.
- At field zoom, look for paired awnings over the market and a timber hoist
  beside the mine. At close range compare hewn blocks with rough ore.

The study compares vertex positions at a fixed seed and checks the contact
yards. It checks movement at two times for the trade scales, fires and
hoists, then checks that reduced motion holds the same pose.

### Iron and Classical districts

Use the same `mise run art:work` study. Compare the four `district-*-civic.png`
views with their `-upgraded` and `-upgraded-field` counterparts. The study
uses level 1 for the Town Center and level 2 for the Capitol. Check that the
two towers only appear with the Capitol in Iron and Classical.

- Iron uses timber braces, steep thatch, rubble foundations and a palisade.
- Classical uses pale stone, shallower clay tiles and a colonnaded court.
  Monumental halls extend the gable over the front columns.
- Compare the stepped temple and braziers with the assembly benches and
  hero monuments. Check that the taller furnace, bellows and metal bars
  remain visible beside the workshop and that reduced motion stops the forge.

These are regional design choices for the game. The towers and palisades
decorate the civic compound and grant no additional attacks.

### Feudal districts

Run `mise run art:work` and compare `district-feudal-*.png` with the
Classical views. Use `mise run art:capture` for the original workshop
and the Feudal homes in a playable settlement.

- The Capitol adds a guarded entrance with paired banners and battlements.
  The upgraded workshop keeps its original doors and adds a brick forge,
  an anvil and a hammer. Check the chimney and fire at field zoom.
- Look for steep slate roofs over framed bays. A bell tower identifies
  the temple. The Hall of Heroes carries shields on paired monuments.
- Compare the guards’ pointed shields with the slings and targets of the
  Marksmen’s Lodge. Follow the winch on the mine and quarry as the bucket
  reverses. Reduced motion holds the winch and forge still.

The staged study covers Copper through Feudal. It checks the animated
equipment separately from the static base workshop. The new defensive
details leave combat rules unchanged.

### Renaissance and Age of Sail districts

Run `mise run art:work` and compare the `district-renaissance-*.png` and
`district-sail-*.png` views in `target/art`. These staged scenes extend the
district study through the Age of Sail. The regional styles are art direction
for the game. Building unlocks, production and combat rules stay the same.

- Compare the low tile roofs and rendered walls with the brick warehouses,
  stepped gables and slate roofs. Look for a raised bell at the Capitol
  and compare courtyard and row housing in the homes view.
- Check the Arsenal against the Workshop. The Royal Arsenal adds a second
  gun carriage. The Workshop keeps the animated forge beside its entrance.
- Compare the Marine Yard with the Naval Docks on the west bank. Check
  the sailcloth and hull ribs, then follow the crates between the piers.
  The Shipyard adds a second crane. The study checks that reduced motion
  holds both sails and cargo still. The riverbank is staged for inspection
  and does not exercise ship orders or validate placement.

### Steam Age districts

Run `mise run art:work` and compare `target/art/district-steam-engine.png`
with `district-steam-engine-upgraded.png` and its `-field` view. Compare
the Steam Age and Age of Sail civic and waterfront views on the same plots.

- The Engine House has a single coal stack. Steam Works adds a second
  stack and a larger flywheel. A fixed-length rod connects the crank pin
  to the horizontal piston. Watch the piston reverse at each end of travel.
- The valve above the boiler releases short pale wisps. The darker stack
  plumes travel farther in the wind. Neither source produces a fire glow.
  The study checks the source count, offline shutdown and reduced motion.
- Look for multi-pane glazing, raised roof vents, the civic clock tower and
  iron crane frames. The clock face is decorative. The smoke and machinery
  do not change resource consumption, pollution rules or production rates.

### Industrial and Motor districts

Run `mise run art:work`. Compare `district-industrial-industry.png` with
`district-motor-industry.png`, then inspect their `-upgraded` and
`-upgraded-field` views. These staged plots show the buildings without
changing costs, production rules or the units available in a match.

- Look for brick sawtooth roofs over Industrial machinery, then concrete
  service bays with paired skylights in the Motor Age. Compare these with
  nearby houses and the civic clock tower.
- The Ordnance Mill has one press and a crate yard. The Munitions Factory
  adds a second press. Check that the press heads reverse above the beds.
- The Motor Pool lifts a wheeled chassis between the posts. Tank Works
  replaces it with tracks and adds a separate turret on a stand.
- At the riverbank a travelling crane lowers a plate over the hull ribs.
  The study checks that reduced motion and offline status stop the moving
  equipment, and that an offline mill stops emitting coal smoke.

### Atomic and Information districts

Run `mise run art:work`. Start with `district-atomic-signals.png` and
`district-information-robotics-upgraded.png` under `target/art`. Compare
the upgraded field views with the Motor Age service yards.

- The Atomic buildings have concrete frames, deep window shades and
  narrow glazing. Information buildings use taller panes and metal framing.
- Follow the radar sweep. The dish, feed and supports turn together. The
  Command Station has a larger dish on a taller pedestal. The Research
  Academy adds a floor beside the observatory.
- Compare the School and University with the Polytechnic. The Institute
  of Advanced Studies adds a glazed bridge in the Information Age.
- The Robotics Lab has one arm. The Autonomous Foundry has two. Each
  uses two fixed-length links to reach the workpiece on the conveyor.

The staged comparisons sample 17 poses over each radar and robotics
cycle, check for invalid coordinates and compare stationary poses during
upgrades and reduced motion. Grid shortages can remove production bonuses.
The visual pass leaves power consumption and production rules unchanged.

### Orbital district and civic progression

Run `mise run art:work` and open `target/art/district-civic-progression.png`.
The sheet shows a Prehistoric Town Center and the later Capitols in epoch
order. Each view uses the same plot, camera and scale. The comparison is
staged and does not advance a match or grant any new building unlocks.

- Compare `district-orbital-launch.png` and its `-upgraded` view. The Launch
  Complex gains a taller gantry and paired boosters at Orbital Port.
  Strategic Command adds a control room. The final upgrade adds a covered
  silo. The travelling service lift is independent of launch readiness.
- In `district-orbital-skyline-upgraded.png`, compare the Capsule Hotel
  with the planted terraces and recessed glazing of the Garden Arcology.
  Check the Classical courtyard against the adjoining Longhouse in
  `district-classical-homes.png`.
- Compare the Information and Orbital radar, robotics, workshops, docks and
  industrial yards. Their moving equipment should survive advancement.
  Check raised roof panels, shade structures and the steel mine hoist.

The study compares geometry at a fixed seed, ignores differences in tint,
and checks for ground contact and invalid coordinates. Repeated appearances
of the same building variant are checked once. It samples selected upgrades
across all epochs. Playable orders, funding and reloads have separate tests.

### Defensive architecture and building catalog

The current age determines the frame, roof and construction materials.
The purchased tier determines the weapon or sensor. Advancing without
buying a refit keeps the installed equipment. A Watchpost starts as a
lookout. Only its armed upgrade can fire. A radar antenna indicates the
warning upgrade, with no extra weapon or range implied by the model.

This also applies after the final upgrade. For example, the Military
Academy keeps its training benefit while its archery field becomes a
range with a control room, steel targets and covered firing points. The
Imperial Stud keeps the stalls visible as its construction shifts from
timber to masonry, iron trusses, roof glazing and a solar canopy.

Run `mise run art:work` and inspect these files in `target/art`.

- `district-training-progression.png` shows the Military Academy on the
  left and Imperial Stud on the right, from Classical through Orbital.
  Both upgrades stay fixed throughout. Inspect the corresponding
  `training-upgraded` views at close zoom.
- `district-defense-progression.png` pairs towers and watchposts from
  Copper to Orbital, then compares the laser batteries. Check the timber
  staging, raised Bronze base, masonry keeps, gun platforms, concrete
  observation floors and open radar masts. Compare the corresponding
  `sentries` and `sentries-upgraded` captures for carried equipment.
- `building-audit.png` shows all 54 base entries from the construction
  menu at Orbital. Compare silhouettes at identical scale. The test also
  checks every shared Feudal and Orbital base mesh for unchanged geometry
  and validates electrical upgrades for finite coordinates. Buildings
  unlocked after Feudal only enter the late catalog.
- Check the mine headframe against the open quarry hoist, the muster
  gallery against the housing row and the raised temple entrance against
  its stair. Fields keep their harvest masks and stables keep their stalls.

The automated study stages all fourteen ages and makes 1,025 comparisons
across adjacent ages with the same building and upgrade. It fixes the
terrain, coordinates, seed and animation time. Identical vertex positions
fail even when materials change. The comparison detects repeated meshes.
Use the sheets to judge the size and readability of changes. They sample
refits and do not cover every wall junction in a played match.

### Rocket battery and Mass driver

Run `mise run art:front` and open Launch and Salvo in `target/art/front.html`.
Use the slider to hold the same frame at both zooms. The battery plants
four feet on the ramp and elevates its six tubes. The rocket leaves the
upper center tube at 0.24 s. The Mass driver charges its paired rails
and fires at 0.36 s. The release position stays fixed through recoil in
the stationary firing study. Both use the tracked suspension. Reduced
motion keeps the existing simplified shot line.

### Residential streets

The camera sees roofs before doors. Compare the same three plots under **Residential streets** in the [handbook](flint-and-fission.html). Start in Feudal and switch settings. A household keeps its plot variation when the camera moves. The setting changes how people cover a roof and mark the yard. Age and upgrades still determine what the building can do.

| Reference | Decision for Flint & Fission |
| --- | --- |
| [Historic England on local roofing](https://historicengland.org.uk/advice/your-home/maintain-repair/roofs/) describes the wider distribution of slate after improvements in transport. | Regional roof finishes are strongest from Classical through Sail. From Steam onward, standard roof covers become common and some local wall color remains. |
| [Leicestershire building stones, p. 45](https://historicengland.org.uk/images-books/publications/building-stones-england-leicestershire/bse-leicestershire/#page=45) describes the larger slates at the eaves. | Feudal stone roofs have closely spaced courses near the ridge. Floodplain roofs use staggered clay tiles and overlapping ridge caps. |
| [Iceland’s turf house tradition](https://whc.unesco.org/en/tentativelists/5589/) documents timber framing protected by turf. | The cold region uses a lower Feudal roof, irregular sod seams and a thick timber edge. This is one cold-climate reference for a fictional setting. |
| [Ogle medieval village](https://historicengland.org.uk/listing/the-list/list-entry/1017737) preserves plots and banks along a street. [Dumfries Street in Luton](https://historicengland.org.uk/education/schools-resources/educational-images/numbers-45-55-dumfries-street-luton-ioe01-00534-02) shows a mid-19th-century workers’ terrace. | A nearby friendly House can close the side of a yard. Early rails give way to masonry or planted strips. Industrial rows share a roof pitch and vary the stacks and door hoods. |

The geographic associations and epoch cutoffs are art choices. The renderer generates the patterns from the game’s own materials. A street remains passable, and each House stays separately selectable. Check a single dwelling, a pair and a row after demolition. Keep openings, team colors and lit windows visible at field zoom.

### Feudal reference settlement

Use **A Feudal settlement** in the handbook to compare 13 buildings on fixed plots. The daylight and evening views show the whole district. Compare the same Workshop in dry weather and rain, then inspect the House and kitchen garden. The demonstration stages production and field activity using the live renderer. It is not a saved match.

The third Workshop export uses 839 triangles. The editable Blender scene retains full trim geometry. The fixed game camera allows the exporter to omit the far sides of trim pieces while preserving the main envelope. The loft has slatted vents, plaster cheeks and slate projected across the main ridge. Dressed stone at the flue and foundation breaks up long edges. Split slate joints fade at field zoom. The lighting pass cools surfaces facing away from the evening sun. Revised shoulders, elbows and hand positions keep the smith over the bench. The gardener leans from the hips toward the planting bed.

Run `mise run art:workshop` and `mise run art:capture` before changing the scale or projection. Check the active building against the original at the same camera position. Keep the Workshop inside the retained drawing budget. The hall and homes now use their own Blender shells. Compare the Settlement, Town Center and Capitol on the same plot. The stair tower and loft rise with the upper storey. The entrance stays at street level. On the House plot, check the cross gables and covered entrance after both upgrades.

Run `mise run art:settlement` to regenerate the editable scene and game assets. The normal and roughness map comes from seamless procedural grain. It adds small changes in reflected light to slate, limewash and masonry. The regional surface colors still come from the plot. Run `mise run art:citizen` to bake the revised forearm, jaw, knee and lower leg profiles at all three detail levels.

Compare the Barracks, Guard school and Marksmen’s Lodge from the same angle. The standards frame an open lane so the weapon rack remains visible. The extra chimney marks the larger quarters. Check that the Temple’s square belfry and spire stand clear of the hall’s round tower in daylight and evening. The Sanctuary raises the spire and adds three pinnacles above the steps.

Compare the Market and Exchange with the Depot and Freight yard. The Market has an open arcade below a counting room. The Depot has a loading bay and a sack hoist. Keep the receiving counter, logs and rain cover clear of the repair scaffold.

In the four repair views, the Citizen stands on the path for comparison. In play, the simulation chooses a free position around the building. The browser uses the assigned work point to aim the hammer. The Feudal hall, houses, Barracks, Temple, Market and Depot place the scaffold on the side with more room for the crew. With several workers on both sides, neither side is guaranteed to be empty.

### Field recognition across the epochs

Use **Recognizing buildings** in the handbook to check the same three plots in clear weather and rain. Preserve the distinct Prehistoric camps. From Copper onward the House has a low porch, the Barracks has a pair of team banners, and a loading frame stands beside the Workshop. Check the entrances against the terrain at field zoom before adding small props. Ground shadows follow the entrance dimensions. Wet surfaces pick up sky light and bright finishes keep their color as they approach white.

Use **The river road** to compare repairs with the entrance clear. Check the gate axis with neighboring segments in different build orders. In the siege study, follow the crew and wheels over the hillside. In battle, look for the hands to settle during a reload and the unit to resume its stride after release. In the first year, follow the herd through consecutive steps and back to grazing. Keep new tracks and hunting cues within sight.

### Repair and collapse

In **The river road**, compare the Workshop at 45% and 88% health. The working platform gets lower and supplies run down as repairs progress. A staffed hoist carries timber, masonry or metal depending on the epoch. The lift follows the animation clock. Scaffold height follows building health.

Compare collapse, smoke and rubble on the same plot. Loose fragments leave the breached side, rafters bounce and roof sections settle against the remaining walls. Smoke thins in the wind over 14 seconds in dry conditions. Local rain and snow suppress smoke and reduce dust. Rebuilding clears the remains. These effects never block movement or change repair costs.

Next, follow a quarry worker from the stone face to the Depot. Check the exposed ledges and the point where the pick meets stone.

### Life around the Market and Farm

Watch the left stall in **Life in the square** and the field edge in the seasonal Farm views. A shopper pauses, turns and walks back carrying a basket or bag. Sparrows visit Copper Age fields. From the Bronze Age a hen and two chicks forage beside the crops. This timing is an art choice for the game. Neither poultry nor residents count as units or change yields.

Keep the cook and seller under cover during showers. Hide exposed visitors, gardeners and farm birds during local rain or snow and at night. Keep movement local to each plot, freeze poses for reduced motion and leave the existing cooking steam and evening window light on their own schedules.

### Reading a busy street

Compare training, idle time and upgrades in the [handbook](flint-and-fission.html). The camera stays fixed over three plots. Follow the bench on the left and the pair of recruits on the right. Moving both recruits out of the doorway keeps their hands and practice weapons clear of the wall. Their poses share the same grip points as their equipment. Only the local player sees drills linked to a Barracks queue.

When production pauses, stop the machinery and remove the operators. A temporary trestle marks an upgrade. The shopper in the middle follows an independent route, filling the basket at the counter and emptying it at the other end of the lane. This cycle has no effect on trade.

### Inside the training yards

Follow the groom at the second stall. Keep the right gate and the center of the practice field open. The Military Academy uses both target lanes with a short delay between draws. The second figure represents faster training. Both lanes share one queue. Keep the later roof above the shooters and their weapons. When checking idle movement, compare the horses separately from the wind blowing the flag.

### Where research happens

Use the funded project’s building ID for the researcher. Keep the dome opening aligned with the telescope as it turns. The Hospital table sits to the right of the beds. The Workshop and Study Hall already have real workers, so show their work on the table only after arrival. The model bridge and the marked sheet follow separate timers. Run `mise run art:district` to check cancellation, completion, assignment and motion.

### Inside the ward

Use the last simulation tick’s treatment counts to fill one or both cots. The strongest operating ward receives the count. Equal wards use the lower building ID. The attendant works in the aisle and the research desk stays clear of the beds. The figures represent treatment and have no unit identity. Compare all five tiers in the handbook, including the shortened pavilion beside the Medical Center canopy.

Check the health bar against the difference between consecutive snapshots. A simultaneous hit can reduce the visible gain. A promotion that changes maximum health should never flash as treatment.

### Roads through time

Use **Roads through time** in the [handbook](flint-and-fission.html) to compare a fixed bend on Twin Fords. Follow the worn tracks through Classical paving, smaller stone blocks, compacted gravel, asphalt and the panel joints of the Orbital Age. The surfaces are visual cues for the game’s epochs. Only stretches near completed buildings change. The open countryside and bridge decks retain their original surfaces.

Check a wet junction at close range. Rain should collect in ruts or gutters, the curb should break at the entrance and the grass should stop at the path. Remove a building and check that the unused tread and paving disappear. On maps without fixed roads, nearby entrances can share paths. None of these surfaces affect orders, travel speed or resource costs.

### Gathering berries and hunting

In **Food and deliveries**, compare the full bush with the same patch at one quarter. The outer shoots stay within reach from six working positions. Check the berry in the returning hand and the color of the basket load. Watch the deer raise their heads and tails, then compare the hunter’s strike and preparation poses. The animal beside the hunter replaces one member of the assigned herd. Run `mise run art:work` to verify the hand positions, hunt and return trips.

### Timber and forestry

Compare the Coppice and Managed forest in **Timber and forestry** in the [handbook](flint-and-fission.html). New shoots and a stack of cut timber face the road. A taller stack marks the upgrade. The saw runs independently of Citizen orders because these buildings produce timber automatically.

In **Timber and forestry**, follow the Feudal deposit from six mature trees to five, three and one. The remaining trees stay in place. The original coordinates determine the spacing and height of each tree, including the trunk that falls and the stump it leaves. At close zoom, check the splintered cuts, scattered branches and chips. The stacks at the Depot are scenery. The stock count changes when the carrier arrives.

Run `mise run art:timber` to inspect a live trip to the Settlement. Use `mise run art:district` to check delivery to a nearby Depot. Watch the axe meet the block or a short round of wood at the worker’s feet. A visible cut tips the lost tree about its stump, followed by a brief bounce and settling branches. Reduced motion skips the fall. Reset the animation on a map change or time jump. Do not replay hidden harvests when the player scouts an area.

### Quarries and mines

Use **Quarries and mines** in the [handbook](flint-and-fission.html) to compare the basic buildings. The Stone Pit begins with a hand-worked face. The Quarry has cut benches and a sling for dressed blocks. The Mine has a braced entrance and a skip for loose ore. From the Industrial Age, compare the open quarry beam with the enclosed winding house at the Mine.

The buildings illustrate handling methods. Their animations loop independently of Citizen orders and pause during upgrades. The separate stone, ore and gold deposits show stock. Inspect the front edge as each quarter is removed. The surviving rocks keep their positions and expose loose fragments on the ground beneath. Compare all three deposits at the same zoom. The pick strikes a loose slab at the worker’s feet. Its edge should meet the slab before the chips scatter. Compare the shaded stone, iron and gold in the baskets with the source rock. Run `mise run art:work` for the pick and load checks and `mise run art:district` for the Depot trips. Terrain height, routes, load bonuses and stock are unchanged.

### Fields and harvests

Compare the same Classical Farm across four seasons in **The farming year**. Seasonal growth changes the height and color of standing grain. Food remaining determines which rows have been cut. The two signals must remain distinct in winter.

Use **Fields and harvests** in the [handbook](flint-and-fission.html) to check basic and upgraded plots in all fourteen epochs. Follow the change from hand watering and channels to bucket wheels and pipes. From the Steam Age the reel turns when a Citizen works your farm. The browser reads a local work indicator so the machine stops during deliveries and upgrades. The indicator reveals no enemy assignments. The equipment is decorative and the existing harvest rules still determine production.

The Feudal comparison follows standing grain through all four cuts. In a match, the final load removes the plot. The handbook stages the empty field to show the last cut. Crop roots follow the same triangles as the ground, while the wheel turns on a single axle. The rails stop short of the corners where workers approach. A goat pen takes the place of the wheel tracks on plots that have one.

Use the Farm and Depot views in **A Feudal settlement** to check the receiving counter in rain and the field edge at dusk. The farmer faces the assigned plot. Check the live order and return trip in `mise run art:district`.

### Industry through time

Compare the two rows in **How to play → Industry through time** in the [handbook](flint-and-fission.html). The first row follows the Workshop, Ironworks, Arsenal and Engine House. The second appears with the Ordnance Mill and adds the Motor Pool, Robotics Lab and Automated Factory. All views use basic buildings at the same zoom.

Judge the buildings by what players can see at field distance. The Ironworks grows from a clay furnace to a plant with hot stoves and overhead pipes. The Workshop has a sawtooth roof in later epochs. The Arsenal hoist straddles a barrel cradle, while the Engine House keeps its flywheel. The Robotics Lab inspects parts between its arms. The Automated Factory moves its arms over rollers along the side wall. Check the full arm cycle, then cut power and check that the arms stop.

### Military buildings

Use **How to play → Military buildings** in the [handbook](flint-and-fission.html) to compare the basic buildings at a fixed zoom. Read the plots from left to right as infantry quarters, training ground, stables and fort. Each appears when its family enters the catalogue. Use the building cards to compare purchased upgrades.

Check that the raised Military Academy pavilion stands above the Drill Yard gallery in the middle epochs. Keep the practice targets visible below the gallery and the horses visible behind the stall doors. Look for vented lofts on the older stables and roof extractors on later ones. The Keep and Citadel share a central entrance. Follow the outline from round medieval towers to angled brick bastions, then to low enclosed firing positions and a glazed observation room. These changes leave footprint, health, training and unlock rules alone.

### Landmarks through time

Use **How to play → Landmarks through time** in the [handbook](flint-and-fission.html) to compare the same plots from Prehistoric to Orbital. The Temple plot first appears in Copper. Keep the basic upgrade level, camera and weather constant so a roof change can be attributed to the epoch. Look at the upgraded buildings in the main catalogue as well.

- **Settlement halls.** In Steam and Industrial, the clock face clears the ridge and the open upper stage supports the cap. The eight columns, copper dome and weather vane at [Ryde Town Hall](https://historicengland.org.uk/listing/the-list/list-entry/1217046) informed the Industrial profile. In Motor, look for a stepped cap. Later halls use concrete fins, horizontal sunshades and an exposed roof truss.
- **Temples.** Follow the paired offering bowls and central steps. The Feudal belfry has stepped supports. Later domes have windows around the base, and a small lantern or skylight above. The outward curve of the Atomic ribs draws on [UNESCO’s photograph of Brasília Cathedral](https://whc.unesco.org/uploads/activities/documents/activity-54-30.pdf#page=177). The glass lantern and Orbital ring are fictional designs.
- **Surfaces.** Weathering varies across copper with the position and slope of each panel. In the regional comparisons, look for slate, clay or turf covering complete roof faces. The renderer rounds the material code before reading the variant to avoid triangles of turf on plain roofs.

### Public squares

In the [handbook](flint-and-fission.html), open **Public squares** and compare the same four plots in Classical, Feudal, Industrial and Information. The arrangement is staged. Players still decide where each building goes. The camera, weather and lots stay fixed so the roof and entrance changes are easy to see.

- **Barracks.** The separate parade ground at [Hardknott Roman Fort](https://www.english-heritage.org.uk/visit/places/hardknott-roman-fort/history/) illustrates the space needed for drills. Flint & Fission compresses that space into the forecourt. A roof shelters the equipment on one side while leaving the approach and weapons rack visible.
- **Temple.** The [Newchurch tower photograph](https://historicengland.org.uk/images-books/photos/item/AA092237) shows louvred bell openings and a pointed spire. These inform the Feudal tower. The later ribbed dome is a different design chosen for visibility above neighboring roofs. The sequence represents a fictional settlement.
- **Market and settlement hall.** [Faversham Guildhall](https://historicengland.org.uk/listing/the-list/list-entry/1343844) brings a market arcade, council chamber and clock tower together. Here the Market keeps its covered aisle, goods and scales, while a separate civic building carries the public gallery or clock. Look for the platform scale from the Motor Age and the glass entrance canopy from Information.

At close zoom, compare the same Market and civic entrance under **Life in the square**. The seller works at the end of a counter, the cook stirs a pot and a resident reads the public notices. Visitors and pigeons leave during local rain and snow. These figures belong to the building renderer. They do not reveal hidden sites or create simulation units. Check the clear aisle, hand positions and pot steam with full motion, then verify still poses with reduced motion.

Roof patterns come from the existing game materials. A completed entrance can connect to a nearby path from the founding camp onward. Paths use the player's visible map and provide no movement bonus. Upgrade level still controls the size of the equipment bay, and banners retain the owner's color.

### Industrial yards and power stations

From Industrial onward, the quarry flatbed carries cut stone and the mine hopper
carries loose ore. The press feeds a plate over rollers. A striped scale marks
the depot entrance. Only the depot gate responds to approaching carriers.
Machine cycles illustrate work. They do not measure production or change income.

Coal smoke and pale condensation from the reactor towers follow the wind.
Offline stations stop emitting. Check these at close zoom with full weather
effects. The handbook compares both stations under Power and expeditions.

The nuclear impact uses the launch clock. Ground dust spreads under a rising
column and a widening cap for three seconds. Reduced motion shows one still
cloud. The orange warning circle before impact remains the range indicator.
The public target is visible through fog. The effect needs no information about
the firing site or casualties.

### Visual maintenance after revision 107

All five [Feudal building groups](roadmap.md#feudal-art-review) now have a close-up pass. Compare **How to play → Recognizing Feudal buildings** in the [handbook](flint-and-fission.html) with the same sites in a match. The handcarts and iron bars mark the type of work done at a site. Only the catch trays and barrels track the Fishery’s remaining food. The water pens add no naval commands.

### Mounted units across epochs

Run `mise run art:riders` and open `target/art/riders.html`. Switch among Riders, Volley, Heroes and Paddock without moving the time slider. At field zoom the horses pass the Stable and the Gate. In close views watch the alternating diagonal steps, bent knees, curved reins and boot positions. The feet follow local ground within four map units of the body. This limits stretching across a cliff. The rider and saddle share one vertical motion.

Regular cavalry changes headgear with the player’s epoch. Keep the spear, bow and carbine recognizable. The Chariot Lord and Banner Knight retain their own period dress. The Chariot Lord rides a single horse in the game. The name does not imply a simulated chariot. Use **How to play → Horses and riders** in the handbook to check both heroes and the two Stable tiers.

### Moving through a volley

Run `mise run art:motion` and open `target/art/motion.html`. Switch between Advance and Rivals while paused to compare identical steps from the two sides. The route is empty in Rivals. At release, the boots can move through the stride while the upper body keeps the weapon aligned. The Exosuit uses separate knee and heel sockets. Horses keep their own stride beneath the seated rider. Compare the four frames in **Combat and recovery** in the handbook.

The automated check turns and stops 49 regular units and 28 heroes on both sides at three levels of detail. It compares two foot phases at the same attack instant for fighters on foot. Muster and Escort show six moments for every pair of heroes in a close view and at field zoom. These are staged animation studies. They do not measure attack speed or competitive balance.

### Comparing the full roster

Run `mise run art:epochs` and open `target/art/epoch-audit.html`. The capture holds the subject ID constant within a family, so a different coat color or roof seed cannot count as an upgrade. The report compares each building version and regular unit across consecutive epochs. The version includes the gate core, the Gatehouse, and alternate training and production paths. It excludes heroes, research previews and higher unit ranks. Treat identical pictures as candidates for review. A new roof color alone also deserves inspection even though it changes the image. Compare building activity, entrances, contact shadows and the full silhouette in a match before signing off an epoch.

Run `mise run art:structures` to exercise all 1,365 building entries at completion, during construction and repair, with structural damage and during collapse. The check also moves a friendly worker inside each of the 236 gate entries and checks that the leaves move.

### Reading equipment at field scale

Start with **How to play → Equipment through the ages** in the manual. Follow the weapon first, then compare headgear, clothing and supplies. A Bow Crew should still read as archers beside a Shield Guard after either changes dress. Check bags against moving elbows, headgear against drawn bows and siege crews against the moving carriage. Use `mise run art:front` and `mise run art:siege` for action views.

For buildings, compare the same job in different materials. The open water channel explains what a settling basin does. The Ballista keeps its bow when its base becomes a reinforced platform. Check the market stalls beneath both industrial glazing and modern roofs. Compare the base and upgraded versions within one epoch before moving to the next. Shared construction details reach several buildings at once, so check the smallest footprint for overlap.

### Hillside streets

Run `mise run art:district` to reproduce the 28 hillside pictures in the manual. The `slope-` and `terrace-` files in `target/manual/` show the same nine plots at field zoom. Compare the three central entrances while the six surrounding houses stay fixed. Start with the Prehistoric, Feudal and Orbital views to compare the timber facing, stone courses and metal handrails. The elevated Town Center is the regression case. Its downhill wall must reach below the visible terrain even where the old level stair ended in midair.

Use the building’s own transform when sampling the terrain. A Town Center has a larger scale than a House, and a local step toward the street changes both map coordinates. The retaining wall follows the yard dimensions. Leave the center of the approach clear. These details belong to the renderer and leave placement, routing and upgrade prices unchanged.

### Housing and industry on a bend

In **How to play → Housing and industry at a bend**, hold the epoch and middle plot fixed while moving the high ground. Look for steps ending at the verge and a loading ramp meeting the road. The six epochs use the Terraced Row through the Garden Arcology. The industrial sequence shows Steam works, Munitions factory, Tank works and finally the automated and robotic factories. The clock and camera stay fixed.

Run `mise run art:district` to capture the 24 views. The check measures the center entrance against the rendered terrain and both outer edges of its approach against the track. Run `mise run art:terrain` for the plateau path and neighboring plot tests. Only the north face blocks the visual path on a plateau. An enemy structure hidden by fog must never shorten the player’s steps. Geometry and surface wear are visual cues. The simulation still owns movement and placement.

### Building, repairing and clearing a plot

Use **How to play → From construction to rubble**. Compare the 25% and 75% stages with the completed structure. The same camera should show both ends of the stair. During repair, watch which side of the opening the worker uses. The short scaffold should stand on the other side. On a steep site, check the ladder feet and braces against the slope.

Run `mise run art:district` for 84 Workshop views and 24 late housing and industrial views. Run `mise run art:battle` to check the sequence in motion. Frozen debris must match the terrain below the former raised floor. Look for the torn hide, flue, wheel or folded roof at a Workshop. At a Robotic Factory, check that the arms have fallen over the roller bed. At the Garden Arcology, look for the broken planting trough on the edge of a slab.

The renderer owns these details. The one-minute debris lifetime, visibility checks and immediate cleanup on rebuilding still come from the battle marks. A visible ruin does not reserve the plot.

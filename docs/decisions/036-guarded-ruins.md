# 036. Keep ruin placement, combat and rewards in the simulation

The [frontier](../../src/frontier.rs) owns the layout for each configured
match. The new game screen passes density to `ruin_density` before the
opening epoch. Restart uses the saved density. A separate random stream
keeps terrain, resources and weather independent of density. Earlier saves
still use their single landmark and original snapshot fields. The loader
recreates the initial layout before restoring wandering herds and checks
guard identities, homes, health and claims.

Sites compete for space within map sectors. Twin Fords gets two open
sites on opposite banks and, at standard density, a guarded crossing.
The other maps mix open and defended sites. Terrain preferences yield to
clearance around camps, obstacles and existing ruins.

Guards use the combat grid's neutral side and normal volley resolution.
Giving them a nation of their own would change victory and diplomacy.
The first scout to reach a cleared ruin claims it. Research and housing
bonuses are derived from the claims. Coins awarded for duplicates are
recorded when the claim is made. A later change to the cap must not pay a
claim twice.

The five models are original geometry. Run
`blender -b --factory-startup --python-exit-code 1 -P art/wardens.py`
from the repository root to produce the editable scene in
`target/wardens.blend` and offline meshes in `ui/warden-models.js`.
The WebGL and Canvas renderers share joint pivots and indexed triangles.

Run `mise run coverage` for map counts, focus fire, retreat, rival
escorts, saved battles and bonus caps. Run `mise run art:events` for
both renderers and scout orders. To retire the encounters, stop configuring
density on new matches and retain the loader for existing fields.

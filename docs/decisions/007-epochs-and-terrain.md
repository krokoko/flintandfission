# Epochs and terrain

Rust keeps the paid advance on the nation. A settlement issues the order,
but losing that building leaves the investment intact. A production queue
would tie progress to a single site and compete with civilian recruitment.
The simulation counts tenths of a second. The browser draws each building
from the current age of its owner, so no per-site migration is needed.

The browser supplies six terrain choices alongside the seed at restart.
Rust regenerates obstacles, coastlines and causeways from those choices.
Extending north leaves starting districts intact. Causeways keep islands
accessible before naval transport exists. Sand affects the renderer only.
Defaults retain the original generator's random draw order.

Version 10 saves include terrain and remaining advancement steps. Older
slots default to the original layout and zero pending steps. Preserve
version 10 slots separately before rolling back to an older reader.

Run `mise run check` for the paid timer and reload test
`town_and_epoch_are_separate_paid_decisions`, the island route test
`custom_frontiers_connect_islands_and_keep_the_opening_clear` and the
browser checks for terrain replay and distinct artwork in each age.

## Command previews and recruitment levels

Rust owns the prerequisite checklist, combat statistics and completion
effects. The browser queries card_stats and upgrade_preview on demand.
Previewing a retrofit applies the same completion code to a copy of the
selected site. This keeps transient presentation data outside the saved
checkpoint and avoids charging the player during inspection.

The level of a squad is its recruitment epoch plus one. Inferring this from
HP would conflate armour and specialist bonuses with advancement. The
optional trained_age field keeps this information in version 10 saves.
Earlier readers can ignore it, but re-saving in those readers loses the
level history. Missing history stays unknown. The browser skirmish check
covers locked cards and previews. The recruitment_age test covers advancing,
saving, loading and importing a squad without that field.

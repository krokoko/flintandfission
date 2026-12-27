# 012 · Player exploration

The browser owns player exploration alongside the camera in each saved
match. A single world grid drives the battlefield, minimap, inspection and
placement previews. Its 16-unit cells retain one discovery bit each. Current
sight is rebuilt from friendly positions. Last sightings store names, map
locations and game time, never live queues or enemy routes.

Construction previews and orders use the discovery bit for the building center
or each new wall section. Citizens can return to a surveyed site after losing
sight. The simulation still checks terrain, occupancy, cost and access.

Painting only the minimap would leave inspection and the main camera free
to expose enemies. The client filters the displayed snapshot before hit
testing. Rust accepts a separate movement order for unseen ground so clicks
cannot assign a hidden deposit or select a distant siege target. Combat and
rival planning remain simulation responsibilities.

Checksums cover the exploration data alongside the existing game checkpoint.
Absence of the grid restores the fully revealed view. This also gives a
reversal path by omitting exploration from new matches.

Run `mise run check:browser` for minimap pixels, scouting, stale reports,
save and retry. The native blind movement test checks resource assignment.

## Independent computer scouting

The simulation now stores each computer's building reports, known deposits
and outstanding search points. The browser enables this for Unexplored
matches on creation and restore. Older fog saves start with empty computer
memory. A repeated activation preserves any existing reports. Fully revealed
matches keep the original controller and omit the extra save data.

Sharing the player's exploration grid would leak discoveries between
opponents. Instead, Rust supplies the same sight radii to the browser and
the controllers. Each commander samples its own sources on the one-second
planning tick. A stale location can guide an expedition. Only a fresh
sighting updates its contents. Eliminations are public. The path planner
still checks actual obstacles for legal movement. Combat searches locally
within the observing unit's or building's sight.

To revert to revealed planning, disable scouting on creation and load and
clear the optional controller memories. See the [simulation scenarios](../../src/scouting_tests.rs)
and [paired trials](../m3-balance.md).

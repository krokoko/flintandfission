# Generated frontiers and citizen records

The Rust simulation owns terrain, faction membership, defeat and citizen
records. The browser chooses a random seed unless the player supplies one.
It passes the setup to Rust and draws the returned map. Drawing obstacles
from a separate browser generator could disagree with pathfinding.

The version 7 save keeps the original seed, size and faction slots, including
defeated slots. Removing a slot would shift ownership on reload. Keep this
generator available for these saves when changing the layout algorithm.
Classic remains the importer for prior saves and the terminal edition.

Each living citizen owns a home site reference, occupation, employer, craft
affiliation, totals and eight recent events. A job change updates employment
without changing allegiance. Limiting recent events keeps save size independent
of the number of orders issued. Extending records to cover a lifetime would
require a separate archive. To roll back, keep version 7 readable or preserve
its saves separately. Older formats cannot represent all factions or routes.

[Seeded tests](../../src/skirmish_tests.rs) cover starting districts, access,
elimination, draws, reloads and personal records. [Browser checks](../../scripts/test-view.cjs)
exercise setup, map changes, citizen inspection and a four-faction reload.

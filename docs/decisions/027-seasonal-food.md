# 027 · Seasonal food and moving deposits

The simulation owner maintains herd location, seasonal loads, milk and
spring planting in [harvest](../../src/harvest.rs). The 120-second calendar
uses the existing simulation clock. Movement and planting run once per
second after outlook events. A herd retains its deposit ID and stock.
The renderer interpolates successive visible positions and shows no route
through fog. Walking hunters can change route. For loaded workers only the
return target changes.

The original map seed cannot reproduce a migration blocked by a temporary
building. Save one bounded step count per herd in `herd_steps`. On load,
reconstruct each location from its starting point and validate the final
locations together. Replacing deposits during migration would invalidate
worker jobs and scouting records. Simulating each animal separately would
require another stock ledger and separate orders.

[Economy tests](../../src/economy_tests.rs) cover a full migration, obstacles,
a reload on every step of a delivery, seasonal load limits and farm yields
for both sides. To revert migration, stop issuing moves, restore the original
deposit positions and reassign hunters before dropping the step counts.
Keep earned food and paid research in their existing national records.

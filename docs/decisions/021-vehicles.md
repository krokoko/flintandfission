# 021 · Naval and aerial movement

Accepted 18 December 2026. The Rust simulation owns vehicle routes, firing
rules and production. The browser renders the catalog, including the two
optional buildings. Keeping these separate from the eleven progression
halls preserves the existing epoch requirements on inland maps.

Vehicles use the existing squad, queue, research and combat records.
Using land routing would let ships cross causeways and make aircraft
queue for bridges. Ship orders therefore check the basin, follow the river
channel or detour around islands. Aircraft travel directly within map bounds.
The shared movement clock advances these routes without bridge reservations.

Save version 19 adds catalog entries after the existing hero identifiers.
Older checkpoints compare against their original building and study lists.
For rollback retain version 18 saves, since older clients lack the new units.
Run `mise run check` for the vehicle movement, production, combat, rival and
browser scenarios.

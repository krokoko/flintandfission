# 025 · Building health across epochs

The simulation owner maintains building durability in [combat](../../src/combat.rs).
Use the current owner's epoch for every site, including sites still under
construction. Each epoch adds 5% of the design's base HP. Round down once
after summing the bonuses so small structures benefit from every epoch.
Each Town Center or Capitol upgrade also adds 10 HP. These values are an
initial balance choice. Compare siege duration across epochs before release.

Ordinary sites store damage. Calculate their maximum on demand so buildings
of the same design and age have the same strength regardless of construction
date. The founding settlement stores current HP because victory depends on it.
Increase that value by the same amount as its maximum on a successful upgrade.
Keep defeated factions at zero or below. A proportional refill on advancement
would penalize damaged buildings by increasing the missing HP. Retrofitting
a particular design still carries the existing damage fraction forward.

The browser reads `keepMax` alongside `hp` and consumes the simulation's
projected maximum in upgrade cards. The simulation save flag `epoch_health`
distinguishes current HP from the former 100-point scale. Old browser
checkpoints can fail validation because they recorded different site values.
Start a new skirmish for this development build.

To revert the balance choice, remove the epoch and level bonuses together
with their current-HP increments and regenerate the development checkpoints.
The engineering tests cover late openings, repairs, damage and repeated loads.

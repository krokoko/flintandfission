# 013 · Towers in walls and Bronze retraining

The simulation owns placement, movement, training and damage. A Tower
occupies one position on a friendly wall line. Its existing collision
rectangle overlaps adjacent sections. A separate invisible blocker would
need its own destruction and save rules. The view snaps the pointer and
draws the joins. Wall plans skip occupied anchors before charging timber.
Only a Wall can be converted into a Gate.

A Drill Yard owns the five-second retraining job. It references the
Clubman's existing ID so the soldier remains targetable and occupies
one population slot. Completion changes the unit in place. Losing either
participant ends the job. A replacement unit would lose its route and
break selection. The save loader checks that each veteran has only one
job and belongs to its Yard. Version 14 stores service history and pending
jobs. Older troops start with unknown enlistment time and zero recorded hits.

The combat resolver checks cover per shot. Direction matters so flanking
can change a breach into a successful defense. Revisit the cover distance
if formation orders change unit spacing. Run the Bronze scenarios in
[the simulation tests](../../src/bronze_tests.rs) and the graphical
skirmish before changing the placement grid or training queue.

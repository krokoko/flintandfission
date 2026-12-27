# 028 · Show epoch capabilities and observe rival advancement

The simulation owns a building's ability to engage aircraft. Rust filters
ineligible targets before ranking contacts and uses the same rule when
reserving defensive power. The building card and upgrade preview receive
`antiAir`. Checking the owner's age in JavaScript would incorrectly arm
an old tower after a national advance. The medical study card receives
`firstAge` from the ward catalog so locked previews can show the intended
facility even in earlier ages.

Research duration belongs to the national program. The simulation uses the
same duration for funding, save validation, progress and cancellation.
Philosophy affects unit upgrades only. Existing development saves made
before this change with Philosophy and a newly started long study may
exceed the shorter timer's validation bound.

The experiment runner reports `opening_progress` per side. These observations
remain outside save files and AI decisions. First observations distinguish
a missing prerequisite from a stalled budget and a match won before the
timer expires. The [experiment guide](../experiments.md) describes their limits.

The renderer retains a released muzzle location in the shooter's visible
pose history for one volley. This avoids serializing camera-dependent
geometry. A newly revealed shooter uses the recorded origin and reconstructed
pose. Combat resolution is unchanged.

Revert the card fields with their UI
consumers if those cards are removed. The experiment output can be retired
independently. Reverting the study bonus requires changing the duration
helper and its description together.

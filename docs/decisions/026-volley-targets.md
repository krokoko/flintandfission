# 026 · Match combat animation to the intended target

The simulation owner records the ID selected by [combat](../../src/combat.rs)
in each [shot](../../src/ordnance.rs). The renderer uses that ID to match
visible hits to an actor or building in the preceding snapshot. The sight
filter still requires both endpoints to be visible. A shot carries no
route, damage amount or subsequent position.

Nearest position was ambiguous in a formation. Two neighboring defenders
could recoil in the same direction even when hit from opposite sides.
Serializing a full damage log would add a second account of combat.
One ID uses the existing volley lifetime and keeps damage resolution in
Rust. Older shots default to ID zero and can still draw their trajectories.

The client chooses the first arrival for a living target and the last
arrival for a fallen one. This is visual timing for simultaneous damage.
It confers no kill credit and never changes the tick of a loss.

Run `mise run art:battle` for adjacent targets, crossfire and identical
volleys at two zooms. The tower ladder test checks the ID at every tier.
Revisit this field if the simulation starts emitting individual impact
events with their own target IDs and arrival times.

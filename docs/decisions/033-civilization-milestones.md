# 033. Keep civilization choices and ability timing in the simulation

The simulation owns civilization history. Each nation stores its charter time,
landmark, reform and most recent activation in [civic.rs](../../src/civic.rs).
The economy panel and computer commanders use the same eligibility, resource
and cooldown checks. The client draws each landmark on the visible founding
settlement. Scouting reports keep the building name and location. The score
reveals all nations' choices when the match ends.

A browser timer would lose synchronization on pause, accelerated playback,
save or replay. Saving one timestamp per permanent choice and the last use
keeps the record bounded. Store the activation phase as well as the second
so that a click between second boundaries receives the full duration and
cooldown. Treat missing phases in earlier saves as zero. An existing cycle
uses the terms in effect at its start. Wait until the following simulation second before adopting a reform
after activation so two different rules cannot apply at one timestamp.

Version 34 adds the player's civic summary to the visible checkpoint. Omit
that field when verifying earlier checkpoints. Older charters have an unknown
adoption time. Shared rules never require civic state.

Run `mise run test` for the ordering, geography, timing and restoration cases
in [civic.rs](../../src/civic.rs). Run `mise run check:browser` to exercise
the visible decisions, landmark geometry, resume and retry. The
[paired trials](../experiments.md#civilization-combinations) compare every
combination on two map types. If the feature needs to be withdrawn, disable
new offers while continuing to read existing milestones and honor paid orders.

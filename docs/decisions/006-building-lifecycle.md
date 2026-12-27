# Preserve buildings through construction and upgrades

The Rust simulation owns site identity, work, payments, recruitment and
movement. Replacing a building on upgrade would break references from
workers, queues, selection and rally orders. Each site therefore owns
its engineering state and stays in the same footprint. Its existing damage
is scaled to the new maximum with integer rounding. Capture the original
training progress in simulation steps so that changing training speed does
not erase progress.

A foundation owns its unspent percentage. Removing it before paying the
refund makes a second cancellation harmless. Queues already reserve
population and materials. The Economy panel derives totals from those same
entries. Destroying a producer drops them once. Only an explicit Lodge
confirmation refunds incompatible jobs. Declining a conversion retains
the entire queue. Ordinary repairs spend timber only while a crew is present.

When a site disappears, the simulation releases its crews and reroutes
deliveries. Finishing construction or an upgrade ends the assignment so
repairs require a separate spending decision. Friendly units can pass through
an existing gate during an upgrade, preserving rally points on the crossing.

The browser and terminal call the same rules. Version 9 saves preserve the
upgrade timer, conversion decision, rally point, specialist roles, crossing
wear and water conditions. The optional warning_steps field preserves
partial seconds. Earlier version 9 slots resume at whole seconds.
Older saves initialize missing fields with defaults.
For rollback preserve version 9 slots separately. Earlier readers cannot
represent a paused conversion or its refund.

[Engineering tests](../../src/engineering_tests.rs) exercise destruction,
cancellation, both branches, water, faction ownership and reloads. Run
`mise run check:browser` for the command bar and the offline save round trip.

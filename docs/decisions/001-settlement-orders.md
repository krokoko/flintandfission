# Construction and recruitment belong to the simulation

The Rust game component owns production. A build order carries citizen IDs,
a site type and coordinates. A training or advancement order carries the
producer ID and an action. Both clients and the rival use these checks.
The browser presents the allowed actions and sends the selected IDs.
The terminal automatically chooses available workers and a legal site.

Disabling buttons alone would leave direct simulation calls and the rival
able to bypass prerequisites. The native tests in [tests.rs](../../src/tests.rs)
cover rejected orders, construction with multiple workers and paid advancement.
The [browser test](../../scripts/test-view.cjs) reloads a partial foundation.

The old order log cannot reproduce the new economy. The browser imports
older checkpoints into version 3 as described in the [stack guide](../stack.md).
To reverse this decision, restore the previous client and simulation together
and use a prior save backup. Older clients cannot interpret version 3 saves.

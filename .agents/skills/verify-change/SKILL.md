---
name: verify-change
description: Verify a change to this project's public behavior and record the observable result.
---

From a fresh checkout, follow the [README](../../../README.md) before contributor setup. Run `mise run` and compare the product output. Exercise the named root task with the issue's input and a failing case. The [stack guide](../../../docs/stack.md) locates the public interface for native assertions. Use `mise run setup` for the contributor toolchain, then run `mise run smoke` and `mise run coverage`. For a regression, demonstrate that reverting just the behavior makes the new test fail. Record the test name, command and result in the PR.

## Keep the player handbook current

After every change, compare the affected rules, names, controls, artwork and interface with the [player handbook](../../../docs/flint-and-fission.html). Update the source text in [scripts/handbook.html](../../../scripts/handbook.html), simulation data in [src/manual.rs](../../../src/manual.rs) or captures in [scripts/manual.cjs](../../../scripts/manual.cjs) as needed. Run `mise run manual`, open the rebuilt handbook offline and compare the affected entry with the game. Include the refreshed HTML and regression checks with the change. Record what was checked, including when a change has no player-facing effect. Never patch the generated HTML by hand.

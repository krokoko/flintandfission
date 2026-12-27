# 031 · Keep shared openings separate from live orders

A player can share a challenge without sharing the progress, private scouting or orders in a save. The browser validates version 1 against the setup controls before applying it. A whole checkpoint would bypass those controls. Use the same build on both machines since generation rules can change.

Rust owns crew eligibility, order identities and pact expiry. A preview runs the same crew command in an isolated simulation. Recall compares the original order numbers so it cannot override a newer assignment. The browser keeps the last crew receipt until the session changes. Group names belong to the saved view. A wall clock would consume a pact while paused, so the simulation counts its 90 seconds.

Run `mise run check:browser` and `mise run component:game:coverage`. See the [comparison](../experiments.md#delegation-and-recovery). To withdraw these controls, remove the menu actions first and keep expiry active for existing saves.

# 029 · Share discovery rules across advancement and orders

The simulation owns teaching-site discoveries in [discoveries.rs](../../src/discoveries.rs). A required discovery supplements an existing unit study. An optional discovery can gate a unit or building order. Both use the existing national project, save data, cancellation and resource accounting. Only the transition out of the current epoch is evaluated.

The alternative of hiding commands in the browser would leave other callers able to bypass research. A second project queue would also let players ignore the choice between improving the economy and hiring troops. The epoch guide, research panel, terminal, rivals and handbook read the same simulation rules. To change a prerequisite, change the catalog and recheck its consumers. Removing an entry outright also needs a decision on saved projects using that key.

Run `mise run coverage` for the two research orders, save validation, resource loads and placement checks. Run `mise run check:browser` for the research panel and `mise run manual` for the offline guide.

## Study tree and workshop feedback

The browser reads campus prerequisites as study keys from the board. A linked prerequisite selects another card. Only Start research funds a project. Completed derives the highest earned levels from the same board. It adds no save fields and cannot infer the order in which players made purchases.

The building view exposes an active training flag for Workshops. Simulation and presentation share the production checks in `Game::can_produce`. Queue length alone would incorrectly show an operator working through a retrofit, an ash cloud or a staffed Workshop investigation. The operator is scenery and takes no population slot. Removing this layer only requires disabling the yard draw call and dropping the flag from the view.

The browser tests follow a dependency, inspect a completed upgrade and check an occupied Workshop before and during an upgrade. Run `mise run art:district` to compare the same bay while idle and active. The staged pictures illustrate the scene and do not measure production rates.

# Keep generated terrain independent of opponent decisions

The Rust simulation generates mirrored deposits and forest obstacles from a
fixed match seed. The browser renders these positions and varies the grass,
trees and river decoration locally. Generating obstacles in the browser would
leave the rival and the movement planner without a common map. Using the
rival's changing random state would move deposits after a reload.

Version 6 reconstructs this layout from the original seed. Keep the generator
stable for these saves when adding another map format. A missing map seed
loads the original eight deposits and no extra groves. Reverting to the old
bounds would require migrating positions and routes outside those bounds.

The [map test](../../src/tests.rs) checks 24 seeds for mirrored, reachable
deposits and reloads after opponent state changes. The [browser test](../../scripts/test-view.cjs)
checks selection, panning and identical terrain on retry.

# 030 · Follow a visible enemy by ID

A right-click on a moving soldier used to issue a ground order. The soldier could leave the destination before the attack arrived. Moving just the marker would leave combat free to choose a different opponent.

The simulation owns this order. The [tactics adapter](../../src/tactics.rs) accepts a focus order through the existing maneuver interface and stores the enemy ID in the soldier's follow field. The order mode distinguishes a hostile target from a friendly escort. [Combat](../../src/combat.rs) checks hostility, visibility, weapon compatibility and range before moving or firing. Losing contact ends the lock. The previous approach can finish without learning the enemy's next position.

The [browser](../../ui/orders.js) draws the ring from the visible actor in the latest snapshot. It never reads an enemy route. Ground movement, attack-move and building attacks retain their existing controls.

Run `mise run art:readability` for the right-click and reload check. Run `mise run test` for target priority, visibility loss and replacement orders. To withdraw the feature, stop issuing focus orders first. Keep support for saved orders until they can be converted to ordinary last-known routes.

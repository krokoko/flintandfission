# 014 · Orders, movement and service records

Rust owns a soldier’s orders and combat record. The browser owns the active
targeting tool, numbered selections and camera. Storing a patrol as a list of
screen clicks would lose the original assignment when combat interrupts it.
Instead the simulation stores world destinations and friendly escort IDs.
It rebuilds the path after pursuit. Retreat bypasses automatic engagement.
An expiring pontoon takes priority over holding position.

Moving troops reserve 15 units of space in their direction of travel each
step. The simulation processes ties in roster order. After 12 waiting steps
the follower retries its path and may advance to break a jam. Head-on traffic
can pass. This is soft spacing, so troops can overlap while stopped or fighting.
The path planner still enforces walls and owner-only Gates.

The service record stores up to eight recent defenses and rescues and the
latest incoming hit. A defense credits each participant in the decisive
volley near a friendly building. A rescue requires treatment that changes
a lethal volley into a survivable one. The client requests the selected
soldier’s record and can center on the historic location under fog. Enemy
service records and production queues stay private in Unexplored mode.

Version 15 saves numbered groups in the view and orders with the soldier.
Older records default to empty groups and ordinary movement. The loader
compares older checkpoints without newly available production buttons.
Removing these controls later requires preserving the readers for active
orders or explicitly converting them to ordinary movement.

Run the [simulation scenarios](../../src/bronze_tests.rs) and
[graphical skirmish](../../scripts/test-view.cjs) before changing the rules.

# Citizens carry stock between pickup and delivery

The Rust simulation owns the quantity at each source, inside each pack and
in each nation's balance. Pickup subtracts from a shared source immediately.
Delivery credits the balance once the worker reaches a friendly center.
Crediting on pickup would let players spend supplies still crossing the river.
Waiting to subtract until delivery would let two workers claim the last load.

The browser reads quantities and uses the same placement check for preview
and construction. Ownership determines where workers can deposit supplies.
Bank coordinates determine routing and footprint clearance.

The [native tests](../../src/tests.rs) exercise competing workers, a redirected
delivery across a reload and an outpost on the other bank. Version 5 saves
preserve these trips. A rollback to direct income would require settling each
pack once and converting indexed assignments before exporting older saves.

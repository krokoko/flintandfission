# 008 · Funded discoveries

Accepted 17 December 2026. The Rust simulation owns research.

Keep a project on the faction so losing the desk or researcher suspends work
without destroying the investment. Use the existing simulation clock and
training queue. Both clients and rivals use the same rules.

Drawing on completion would let players change the result by delaying the
last tick. Instead, first payment captures bounded delivery counts and fixes
two offers using the map seed, faction, project and evidence. Cancellation
releases the desk and refunds unused time while preserving that draw.
Rules version 1 fixes the price, duration and effects. Future balance changes
must preserve those terms or explicitly migrate active projects.

Browser version 11 checkpoints include research. Rust defaults missing
research on older saves. For rollback keep version 11 slots separately
and restore pre-upgrade saves before launching the earlier client.

Run `mise run check` for simulation and browser coverage including save
migration, interrupted staffing, banked findings and permanent adoption.

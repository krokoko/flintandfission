# A physical economy with a bounded ledger

The Rust game component owns the rules for every faction. A worker removes
goods from the source on pickup. The load remains on that worker until a
friendly center or Depot accepts it. Rerouting changes the destination and
preserves the load. Shelter is a trip to a center and protection starts on
arrival. A Depot can take deliveries but cannot shelter anyone.

Measuring changes in stock would count purchases as production and hide
deliveries spent on construction. Instead, each nation records at most 60
one-second delivery totals. Pending goods come directly from living workers.
Both views use simulation time, so pausing and loading cannot distort rates.

The initial balance gives each district three directly workable mineral
deposits. Market prices are fixed. Equipment and fortification are optional
so losing access to ore cannot prevent basic defense. The last Citizen can
be replaced without resources while a center survives, with normal training time.

[Economy tests](../../src/economy_tests.rs) compare depot distances, redirect
loaded workers across saves, exhaust deposits and check trading. Run
`mise run check:browser` for the controls and minimap. To revert the format,
preserve version 8 slots separately or provide a reader for them. Version 7
cannot represent mineral loads, shelter or active truces.

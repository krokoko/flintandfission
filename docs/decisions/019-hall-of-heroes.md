# 019 · Hall of Heroes

Accepted 18 December 2026. The simulation owns hero recruitment, active
effects and recharge. The UI supplies personal names and displays the same
roster in the epoch guide and the Hall. Earned appointments remain separate.

Use the existing production queue, troop combat and service records. Each
epoch has distinct recruit keys so a paid recruit keeps its title if the
epoch changes during training. Replacing the recruit on completion would
change the stats the player bought. A nation reserves a title at payment
and releases it on death or loss of its queue.

The cast second and simulation substep drive mana and attack duration.
Older saves default to the start of their recorded second. Combat records
the attacking hero's last volley by unit ID so a rival can respond after
movement without confusing two units at the same location. Browser timers
would advance during pause and diverge on reload. Insight reduces an
existing timer and leaves completion to the ordinary simulation step.
The browser uses save version 17 to account for the extra blueprint.
The terminal accepts `build Y x y`, `hero hall_id war`,
`hero hall_id research` and `power unit_id`.

Verify with the hero and research tests and the graphical skirmish.
To withdraw recruitment, remove the build and training actions for both
players and rivals while retaining deployed and queued heroes in saves.

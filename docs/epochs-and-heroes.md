# Who carries a civilization into its next epoch?

Design notes for [Flint & Fission](roadmap.md). The [playable progression](skirmish.md#playing-the-later-epochs) covers fourteen epochs. The paths below explore alternate unlocks and future roles.

## Progression goals

Each transition should change a decision about production, movement or defense. Keep the role of a familiar building legible as its tools and appearance change.

## A first set of choices

Preserve the opening roster and existing advancement prices while testing these additions. Start with the first three rows. Each offers an investment that can matter even if the next age is delayed.

| Playable epoch | Producer and role | Decision and response |
| --- | --- | --- |
| Prehistoric | A Trail Camp trains a Pathfinder. | Mark a safe supply route or keep scouting. A marked route ages as conditions change. Existing Canine Scouts remain the fast option for finding raids. |
| Copper | A Study Hall trains a Scholar. A Workshop can still run the first study alone. | Send the Scholar into a floodplain for better evidence or keep them teaching at home. A rival can contest the survey site. |
| Bronze | A [Drill Yard](decisions/013-bronze.md) trains Shield Guards. A Workshop equips a mobile Ram Crew. | Guards cover slow crews against missiles but leave the flanks exposed. A defender can raid the crew or repair the gate. The existing Ballista remains stationary. |

Try stoneworking as an optional early craft. A player who invests in cutting tools can build terraces before learning metallurgy. A river settlement can spend the same labor on boats. Adding a compulsory fourth opening step would delay both experiments.

### Possible later epochs

These are alternative directions for a match. A drought might turn a canal builder into a rail pioneer. A coastal rival could still depend on pilots and convoy treaties. Keep the common age visible alongside each civilization's specialties.

| Proposed era | Evidence and investment | Example unit and building | Constraint or counter |
| --- | --- | --- | --- |
| Charter towns | Repeated shortages and negotiated deliveries fund common reserves | Quartermaster at a Granary or Mediator at a Guild Hall | A reserve ties up food. Towns may refuse unfair distribution. |
| Navigation | Repeated crossings fund charts and pilot training | Pilot and Ferry at a Landing, escort Cutter at a Shipyard | Shore batteries threaten convoys. Roads remain useful inland. |
| Steam | Long delivery routes justify a railway | Track Crew and Freight Engine at a Rail Yard | A broken span forces costly transfers to carts. |
| Electrification | Independent towns pool generation | Lineworker at a Power House or Signal Officer at a Relay Station | Central supply is efficient but vulnerable to interruptions. |
| Flight | Long scouting journeys justify aerial surveys | Survey Airship at a Hangar, Observer at a Listening Post | Weather grounds flights. Ground observers can warn defenders. |
| Automation | Persistent labor shortages fund delegation | Maintenance Drone at a Control House or union-trained Technician at a Repair School | Operators can halt automation. Manual capacity determines recovery time. |
| Contact | Recovered signals and a public mandate finance expeditions | Envoy at an Observatory or Survey Crew at an Orbital Port | Contact consumes scarce power and can be refused. Local development remains viable. |

Each new branch needs a distinct silhouette, a visible prerequisite, an AI purchasing rule, an affordable response and a save test. Match seeds may shape opportunities. Only validated simulation orders can change the world.

## Heroes

The [Hall of Heroes](skirmish.md#hall-of-heroes) recruits two specialists
per epoch. The epoch guide names each pair and their powers. The
[simulation](../src/heroes.rs) owns their combat values and recharge times.

### Earned appointments

The [M4 service record](decisions/014-field-orders.md) marks defenders and rescuers as candidates. Select a starred unit and press **Y** to visit each event. Special appointments and retirement remain future work.

Start with a question the player can answer from the match history. **Who kept this town alive?** An earned appointment recognizes an existing person with a visible record. Retain their identity when they change occupations, move home or retrain.

| Candidate | Earn recognition by | Active choice | Cost or counterplay |
| --- | --- | --- | --- |
| Gate Captain | Protecting evacuees during a breach | Hold a narrow passage while civilians withdraw | The captain must stay in place. Attackers can flank. |
| River Warden | Delivering food to a cut-off town during a flood | Open the emergency spillway | Preview which fields will flood and whose harvest is lost. |
| Road Builder | Restoring a broken supply route under threat | Lead a temporary crossing crew | Engineers stop their ordinary work and consume timber. |
| Keeper of Seeds | Saving a harvest through two shortages | Distribute the reserve or preserve it for planting | Relief now competes with future resilience. |
| Peace Speaker | Negotiating a safe return for displaced families | Propose a short evacuation corridor | Both parties must agree. Breaking terms damages trust. |
| Star Reader | Confirming a predicted celestial event | Share an advance warning or keep exclusive access to a landing site | A public warning also helps rivals. |

### First playable hero test

1. A Citizen delivers food to an isolated settlement during a recorded flood. Store the event ID, destination and recipient. Count the rescue once even if the player repeats the trip.
2. Offer recognition in the citizen record with a map link and a reason. Declining preserves the person's ordinary job. Give each AI faction the same opportunity.
3. Appoint the River Warden. Preview the spillway footprint, expected relief, lost crops and affected owners before confirming. Allow one intervention per flood. The ordinary evacuation order stays available.
4. Save before recognition, during an intervention and after retirement. Replay identical orders and compare the person, event, affected tiles and stocks. A reload cannot produce another appointment or a second intervention.
5. When the Warden retires, choose between teaching an apprentice and writing a public flood atlas. The apprentice can travel. The atlas stays at the school and can be copied by visiting scholars. If the Warden dies before teaching, the town retains the story but loses the technique.

**A match worth retelling.** A rival takes the school, copies the atlas and uses it to save its own capital. Decades later its engineers offer to restore the original town's flood defenses in exchange for harbor access. One citizen's work has become a diplomatic bargaining chip.

# The Twin Fords

## Reading the battlefield

The river divides the map into two banks. A player should be able to locate a ford, pick a nearby worker and follow the route to the opposite bank without changing the camera angle.

## Movement and combat

Random maps place two to four camps at least 660 units apart. Each has two
food and two timber deposits with a common starting layout. Additional
deposits, lakes and woods vary with the map seed. The camera starts near
the player. The arrow keys and the outer 16 pixels of the window pan at a
configurable speed measured in screen pixels per second. Camera movement
uses wall time so it also works while paused. Left-drag and middle-drag
pan directly. Click or drag the minimap to recenter. Fit shows the whole
field and J returns home.
The command bar cycles through three construction lists. A rally flag is
visible on producer selection. Upgrade scaffolding gives way to a stone
base and pennant. A Watchpost highlights its location on the minimap during
an alert. Engineering orders and previews come from the Rust simulation.

The [opening guide](skirmish.md) lists the map dimensions.

The simulation checks attack range ten times per second. Squads move freely on each bank. When a direct path is blocked, Rust searches a graph of visible obstacle corners for the shortest detour. The shorter route across the river wins unless the rival orders a particular crossing. Redirecting halfway across a bridge follows
the remaining deck toward the requested bank.

Azure, Crimson, Amber and Violet identify factions. Each figure represents one unit.
Recruits have no initial movement order. Idle fighters pursue targets within
155 map units. Prophets target people only. The rival issues separate wave
orders every eight seconds. Clubmen and Rock Throwers stop when a hostile target enters reach. One volley
per second resolves simultaneously, including Tower shots. Priority goes to
mobile units, then workers, then structures, with distance and ID breaking
ties. A spatial index limits searches to nearby cells. Damage is independent
of the attacker's remaining health. Destroying a founding Settlement eliminates its faction. The last surviving faction wins. The overlay uses the same world-space radius as the Tower
targeting rule. Hover reveals current HP on either side.

Buildings, lakes and dense groves block movement. New foundations trigger rerouting. Twin Fords reserves the central river corridor for transit.

## Group orders

Shift-drag adds all friendly people inside the rectangle to the selection,
including mixed groups. Shift-click toggles one member. Military orders
use a formation with fallback to the center if a slot is blocked. Citizens
approach separate work positions around a resource or foundation.

The minimap projects current coordinates onto a fixed canvas. Faction-colored
squares mark sites, small dots mark exposed workers and larger dots mark other
units. Marker sizes stay constant when the map changes size or the camera zooms.

## Economy and selection

Each faction begins with five Citizens. Assign them to food, timber, minerals or an
unfinished building. Each trip removes up to 16 units (24 with a Market upgrade, up to 40 for minerals with machinery) after one second of work.
The load belongs to the Citizen until delivery at a completed friendly center or Depot.
Berries hold 300 food, timber piles hold 400 wood and farms hold 240 food.
Citizens can gather and build across the river. Construction begins on arrival and stops when the last builder
leaves. The client offers contextual actions from Rust with costs and unmet
requirements. Selection follows stable IDs. Only a completed producer can
recruit, and inspecting a rival gives no control.

The command bar cycles through three construction lists. A rally flag is
visible on producer selection. Upgrade scaffolding gives way to a stone
base and pennant. A Watchpost highlights its location on the minimap during
an alert. Engineering orders and previews come from the Rust simulation.

The [opening guide](skirmish.md) lists costs and shortcuts. The two paid
age advances leave the battlefield running throughout.

# Flint & Fission field journal

Use this guide for the offline skirmish. The [theme](../ui/theme.css), [command cards](../ui/cards.js) and [epoch guide](../ui/atlas.js) are the working examples.

## Interface goals

Keep the battlefield visible while a player checks resources, selects a group or places a building. Use consistent colors and positions for costs, warnings and unavailable actions.

## Foundations

| Role | Token or rule | Use |
| --- | --- | --- |
| Surfaces | Ink #181b19, walnut #332f27 | Dark quiet edges around the lit field |
| Text | Paper #f6ecd5, muted #cebfaa | Orders and numbers first, explanations second |
| Metal | Brass #dbbc80, rule #887451 | Section labels, divisions and thin inset rims |
| State | Green #284c43, focus #ffe09b | Primary actions, active chapter, keyboard outline |
| Typography | Georgia for display, system sans for commands, tabular figures | Reserve capitals for short labels. Keep long names in sentence case |
| Spacing | 4 px increments, 3 px corners, 1 px borders | Group related items with proximity. Use a divider between decisions |

Reserve faction colors for ownership, paired with names, shapes or positions. Keep text on a backing plate over terrain. Aim for WCAG AA contrast and test at small laptop sizes before release. Use a check or an empty circle with each prerequisite. Give a blocked command a written reason. Keep shortcuts visible and provide a pointer alternative.

## Components and interaction

- **Landing and setup** use one primary action per step. The scene establishes scale and leaves a quiet area for controls. Confirm replacement only after showing the match settings.
- **Status strip** groups stocks, workforce, epoch, time and playback. Keep the epoch button available as space narrows. Hide secondary counts first. Preserve Economy for detailed rates.
- **Command shelf** follows selection. Citizens use one category dropdown, producers show recruits, troops show orders. Tab cycles categories. A card contains one purchase. Hovering or focusing its separate information button previews stats and dependencies. Locked cards retain that preview. Keep time on the card while work is in progress.
- **Epoch guide** opens one step ahead with the timeline alongside. Inspecting a later chapter costs nothing. Only the next eligible chapter offers payment. Escape closes the guide. Long content scrolls inside it.
- **Map** keeps left drag for panning and Shift-drag for groups. A thin ellipse denotes selection. Reserve large circles for ranges. Dots and squares distinguish people and structures on the minimap. Apply exploration masks to both views.
- **Feedback** uses local meters for continuing work and short status bubbles for saves. Keep research, ledger and biography details in their own panels. Avoid interrupting play with incidental events.

## Art and motion

Start with the footprint and assign material and period. Model the structure of roofs, defensive parapets, framed walls, artillery carriages, factories and machinery. Show age with materials and construction methods. Put allegiance on flags and clothing. Keep weapons scaled to the person holding them. Check recognition from the normal camera before adding small ornaments.

Use fixed orthographic projection, terrain relief, directional face shading and contact shadows. Keep paths and interaction anchors in simulation coordinates. Resolve gait, work, aim, recoil, banners and water from simulation time. Keep motion cosmetic and pause it with play. Use the same mesh builders for thumbnails and reduced graphics. The fallback uses a flat map. The GPU view combines low-polygon geometry with [local textures](../assets/surfaces.png) for grass, gravel, limestone and slate. Mirror samples inside each quadrant and use filtered mip levels to reduce shimmer at distant zoom. Keep contact shadows soft. Blend movement between consecutive visible ticks only.

## Acceptance and maintenance

Run `mise run check:browser`. Also inspect 1024×640 and 1280×720, full and unexplored maps, normal and maximum zoom, keyboard focus, a blocked advancement, active progress and final age. For formative tests, record time to first valid order, wrong purchases, unnecessary menu visits and whether the player can explain the next unlock. These are proposed measures. No Flint & Fission player study has been run for this revision.

When adding a producer, update the Rust catalog, construction category, role text, model and training test together. Keep costs and availability in the simulation. Add a state to an existing component before introducing a new visual convention.

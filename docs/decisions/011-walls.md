# 011 · Connected Walls and Gates

Accepted 17 December 2026. The client anchors a drag on a friendly
section. Rust supplies both the preview and the order through the
`wall` export. One order validates every footprint and the full timber
cost before changing jobs. Repeated single clicks could leave invisible
gaps or charge for an incomplete line.

Unfinished sections share the first foundation ID. The crew moves to
the next surviving section after completion or cancellation. A Gate
reuses its Wall's ID, damage and stone reinforcement. A separate Gate
would leave the original obstacle in the path planner.

Run `mise run check` for the browser drag and
`wall_run_resumes_and_gate_reuses_the_middle_section`. To revert the
gesture, use single-section orders while retaining the saved run IDs
until existing crews finish.

## Eight directions and demolition

The simulation snaps in grid coordinates. A diagonal step spans 60 by 36,
so neighbouring 68 by 42 footprints overlap and seal the seam. A staircase
of horizontal and vertical orders would double the cost of many runs.
The client confirms demolition before sending the order. Rust protects
the founding site and reuses combat cleanup without triggering a raid.
To disable demolition remove the action and its binding. Existing saves
need no conversion. See the diagonal seam test in `engineering_tests.rs`.

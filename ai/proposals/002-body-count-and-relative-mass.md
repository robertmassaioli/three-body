# Vary the number and relative masses of bodies

Status — implemented locally for review. See [validation notes](../notes/002-custom-systems.md). Builds on [Compare nearby forecasts](001-forecast-sensitivity.md).

## The experiment

Take the same three starting positions and velocities, make B just 5% heavier, and run the forecast again. Does A become harder to predict? Now add a fourth, lighter body. Can a small error in its position change the future of a much heavier neighbour?

Keep the four existing presets and their results. Let people make a custom copy, add or remove bodies and set each mass independently. [Proposal 003](003-place-and-launch.md) describes the setup tab.

## What a mass means

Use a fixed base mass **M₀**. Every existing body starts at **1.00 × M₀**. Show the multiplier beside the body in Setup and in the simulation results. Offer a numeric input with 0.01 increments and quick choices of 0.5×, 1× and 2×.

| Body | Mass | Interpretation |
| --- | ---: | --- |
| A | 1.00 × M₀ | One base mass |
| B | 1.05 × M₀ | 5% heavier than A |
| C | 0.50 × M₀ | Half the base mass |
| D | 0.25 × M₀ | Half as heavy as C |

Using A as the unit would make its removal confusing. Scaling all values to a fixed total would change other bodies when someone edits B. Keep M₀ constant even if no body weighs exactly one unit. Doubling every mass preserves ratios but increases gravitational accelerations at the same positions. Keep positions, velocities and time units unchanged so that effect is visible.

Start by testing **2–6 bodies** and **0.10–10.00 × M₀**. These are proposed interface limits, not measured solver limits. Two bodies give a simple comparison case. Exclude massless particles, collisions, mergers, physical radii and uncertainty in mass for now.

## Model and forecast

- Represent a scenario as an anchor time plus an ordered list of bodies. Each body has a stable ID, display label, colour, mass multiplier, position (x, y) and velocity (vx, vy). Preserve surviving IDs, labels and colours across edits. Keep preset anchors at t = 3 and custom anchors at t = 0.
- In [physics.js](../../physics.js), compile the list into a separate mass vector and a state with 2N position components followed by 2N velocity components. Pass the same masses through reference integration, all trials and the timeline. Replace fixed offsets, loops, path slices and three-row allocations together.
- Keep G = 1 and softening ε = 0.12. For each pair, let **d** point from i to j and **q** = **d** / (|**d**|² + ε²)^(3/2). Add mⱼ **q** to i's acceleration and subtract mᵢ **q** from j's. Both bodies move. For an isolated pair with masses 1 and 2, the lighter body accelerates twice as much.
- Preserve the existing seeded offsets for A–C. Give additional IDs independent deterministic samples. Adding D or removing B must leave the offsets for surviving IDs unchanged. Hold masses and velocities fixed across the 100 trials. Compare each endpoint with its own reference in the same system. A change in orbit between two setups is a separate comparison from the miss rate within either setup.
- Generate the perturbation selector, results, labels, focus, bounds, chart lines and tooltips from the same list in [app.js](../../app.js), [render.js](../../render.js) and [index.html](../../index.html). Show letters alongside colours. Wrap or scroll crowded controls on small screens. If a removed body was targeted, select **All** and clear its focus.

## Responsiveness and numerical risk

Six bodies require 15 pair evaluations per kick, up from three. On macOS arm64 with Node 26.15.1 at `02bdfd2`, a single timing pass on Close encounter at the default horizon averaged 12.5 ms per traced forecast at t = 3 over 20 calls after four warmups. The 121 untraced timeline forecasts took 1.68 s. These timings exclude rendering and measure three bodies only.

Send a complete scenario snapshot to [timeline.js](../../timeline.js). Prioritise the selected instant, compute the chart in the background and reject replies from older setups. If playback stalls, move traced forecasts off the UI thread and skip stale frames. Preserve all 100 trials even when drawing fewer trails. Changing only the miss distance should still reuse cached distances.

Heavy bodies and close passes can amplify integration error. Repeat the [step-size comparison](../notes/001-numerical-validation.md) for representative mass extremes and encounters before settling on the range. If results shift materially, refine the step and retest or narrow the range. Reject non-finite states and show a clear error instead of reporting spurious percentages.

## Delivery and acceptance

1. Generalise the solver first. Keep all [existing tests](../../physics.test.js) green, including the 65%, 16%, 59% opening result. Add two-body acceleration, mass-weighted momentum, kinetic and softened potential energy, and body-order permutation checks.
2. Exercise a four-body fixture in both the worker and current frame. Verify zero error gives zero misses, targeting D moves only D initially, and every displayed percentage agrees with the counted endpoints. Test an add/remove cycle and unchanged offsets for surviving bodies.
3. Connect the editor. Compare 2, 3, 4 and 6 bodies at the default and maximum horizons on desktop and mobile. Record frame latency, chart completion and step-size sensitivity. Choose the supported limits from those results.

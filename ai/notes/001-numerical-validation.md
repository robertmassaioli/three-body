# Numerical validation

The initial velocity Verlet implementation gave different late forecasts at two step sizes. In Tangled orbits at t = 10.5, body C missed in 72 trials at a step of 1/400 and 30 at 1/800. This made integration error significant alongside the intended position errors.

The current solver composes three velocity Verlet steps symmetrically to achieve fourth order. A pair at displacement r contributes acceleration r / (|r|² + 0.12²)^(3/2) to the first body and its negative to the second. The input state for each scenario is anchored at t = 3. Backward integration gives the lead-in. Playback and the chart use forward samples.

## Reproduction

Run `npm test` with Node.js. On Node v26.13.0 on macOS, the seven checks passed. The convergence check rebuilds both reference orbits and perturbed forecasts at 1/400 and 1/800. It compares all three miss percentages at 121 start times from 0 through 12 in each of four scenarios. At the default error, target, threshold and horizon, all differences were at most one percentage point.

Other checks cover energy drift below 0.0001 in absolute simulation units on the sampled reference paths, momentum conservation, time reversal, deterministic target-specific offsets, zero error, percentile and threshold conventions, and agreement between endpoint paths and displayed rates.

In the local browser, the default close encounter gave 65%, 16% and 59% at t = 3 and 0% for each body at t = 6. Perturbing only A at t = 3 gave 41%, 0% and 33%. The mobile layout was inspected with an emulated viewport.

## Limits

Agreement at two resolutions tests numerical sensitivity for these examples only. It does not measure sampling uncertainty, validate all combinations of settings or establish a true error bound. Close-range softening changes the physical model, especially during a near collision. Selected scenarios illustrate behavior without estimating its prevalence.

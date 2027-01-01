# Custom systems and setup validation

The local review build supports 2–6 bodies and 0.10–10.00 × M₀ in 0.01 increments. These bounds keep the controls legible and make short forecasts tractable on the machine tested. They are interface limits. Arbitrary user-defined systems can still be numerically difficult.

## Numerical checks

Each custom run begins at the exact input state. A trial step is 1/400 divided by the square root of the largest mass rounded up to the next integer (minimum divisor one). Presets retain the original step. At each selected time the solver advances the unperturbed forecast and all 100 alternatives with identical step boundaries. This produces the dashed line and the endpoint differences.

For custom systems, integrating from the launch all the way to the playhead can magnify tiny numerical differences. On the heavy six-body case below, using the trial step for playback and then halving it changed one t = 12 miss rate by 74 percentage points. Playback now compares the reference orbit at successively finer steps, beginning with divisors 2 and 4 and stopping at 32. It checks every displayed position component over t = 0…12. If the maximum change between the last two passes is at least 0.0001 units, the app warns that late results may be sensitive to the integration step.

The following measurements used Node 26.15.1 on macOS arm64. The comparison used half the trial step and 1/64 of the original trial step for the playback orbit. For each fixture, compare miss percentages at t = 0, 1, 3, 6 and 12. Use error 0.01, threshold 0.10 and all bodies. Entries are the maximum absolute difference in percentage points over those times and bodies.

| Fixture | Horizon 2.5 | Horizon 6 |
| --- | ---: | ---: |
| Close pair | 0 | 0 |
| Four bodies | 0 | 0 |
| Six bodies | 0 | 1 |
| Heavy six-body system | 0 | 2 |

The close pair starts at (−0.2, 0) and (0.2, 0) with masses 0.1 and 10 and velocities (0, 1) and (0, 0). For four bodies, start with the Close encounter anchor as custom t = 0, set B's mass to 1.05 and add D at (0, 1.5) with mass 0.25 and velocity (0.35, 0). For six, add unit masses E at (3, 1) moving at (0, 0.8) and F at (−2, −1) moving at (0, −1). For the heavy case change A to 10 and C to 0.1. Use IDs 0 through N−1. [System tests](../../systems.test.js) exercise the close pair and heavy case.

The warning checks the orbit up to the playhead range. It cannot certify all alternative futures, the full forecast beyond t = 12 or the physical accuracy of softened gravity. High speeds, very close passes and long horizons deserve particular caution. The two-point result above is a sample observation, never a general error bound.

## Browser measurements

Measured on one Mac in the in-app browser, using 1280 × 720 and a 390 × 844 viewport override. Start from two unit masses, give one upward velocity, then add unit masses at (0, 1.5), (0, −1.5), (2, 2) and (−2, −2) at rest. Change the horizon to 6 then 2.5. Time from the control action until the first result appears and until the chart progress text clears. Timings include browser automation overhead and the 120 ms chart debounce. These are single observations, rounded to hundredths of a second.

| Bodies | Desktop chart 2.5 / 6 | Narrow chart 2.5 / 6 |
| --- | --- | --- |
| 2 | 0.44 / 0.84 s | 0.42 / 0.73 s |
| 3 | 0.52 / 0.93 s | 0.52 / 0.93 s |
| 4 | 0.63 / 1.14 s | 0.63 / 1.14 s |
| 6 | 0.83 / 1.76 s | 0.93 / 1.75 s |

First displayed results were observable in about 0.11–0.12 s for both horizons and all four counts. The polling interval limits precision. These are response times, not frame rates. At the heaviest six-body fixture and horizon 6 the Node packed forecast alone took about 154–158 ms. During playback the app skips intermediate frames when necessary. The narrow viewport tests exercise layout and pointer controls on a Mac. Physical phone performance and touch hardware remain unverified.

## Manual review

- Copy Close encounter at t = 3 and run unedited. The custom opening at t = 0 reproduced 65%, 16% and 59%.
- Click to place D, drag to move it, change the mass to 0.25, set a horizontal velocity, remove and undo, then switch tabs before running. The active experiment stayed unchanged until Run.
- Step forward in Custom. Setup restored the launch. Use current frame copied the playhead. Replacing a targeted body with a blank system returned the perturbation selector to All.
- Exercise the six-body limit, coincident placement warning, mass validation, keyboard controls, discard and restart. Test zero and vertical velocities, coordinate round trips and worker cancellation with [draft tests](../../draft.test.js) and [worker tests](../../forecasts.test.js).
- Stage the static files using the copy step in [the workflow](../../.github/workflows/pages.yml), serve that directory under a local `/three-body/` path and run four bodies there. The local server and package returned identical browser assets. No network deployment is required for this check.

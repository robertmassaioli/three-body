# Three-Body Lab

When does a small position error change a forecast? Follow two to six gravitating bodies, then repeat the forecast from 100 slightly different versions of the present.

[Open the simulator](https://robertmassaioli.github.io/three-body/) · [View deployments](https://github.com/robertmassaioli/three-body/actions/workflows/pages.yml)

## Run locally

Use Node.js 20 or later. No package installation or build is needed.

```sh
npm start
```

Open [Three-Body Lab](http://127.0.0.1:41735/). The server binds to loopback only. Set `PORT` to use another port. Run `npm test` for the physics and convergence checks.

## Build a system in Setup

1. Choose **Setup** to copy a preset at the current instant. Alternatively choose **Start blank**, then **Add body** and tap the sky to place each body at rest. You need two to six bodies to run.
2. Select a body in the list. Set its mass from 0.10 to 10.00 × M₀ in 0.01 steps. M₀ is fixed at the mass of a preset body. Setting one to 1.05 makes it 5% heavier without changing the others.
3. Choose **Move** and drag a body, or select it and tap its destination. Choose **Velocity** and drag from a body to give it speed and direction. Each arrow shows where the body would travel in half a time unit without gravity. Zero velocity still lets gravity pull bodies together.
4. For precise placement use **Add at centre** and the position (u) and velocity (u/t) fields. Positive y points up. Coordinates and velocity components are limited to ±1,000,000. Use Fit to find off-screen bodies. **Undo** reverses a single edit. **Discard edits** restores the starting copy.
5. Choose **Run**. The custom experiment opens paused at t = 0. Press **Play** to advance or **Restart** to return to the launch. Try perturbing just the lightest body and watch how the others respond.

You can switch to Simulation without running. An amber dot on Setup marks an unapplied draft. When editing a custom run, Setup opens its original launch. Choose **Use current frame** to start from the playhead instead. The scenario menu keeps one applied **Custom** system alongside the four presets. Reloading or closing the tab clears the custom system and draft.

## Try an experiment

1. Leave **Close encounter** at **t = 3**. All three positions have an error of up to 0.010 distance units. After 2.50 time units, 65 of 100 trials miss A's forecast by more than 0.10 units. B misses in 16 trials and C in 59.
2. Select **Body A** in the results. The circle around the forecast marks the miss distance. A readout shows the radius containing at least 90 of its endpoints, rounded up to 0.001 units. Select A again to restore all three.
3. Drag the timeline to **t = 6**. With identical settings, none of the 100 trials exceed the threshold for any body. Try the peak around t = 7.9.
4. Return to t = 3 and perturb **A** alone. Look at C. Even a body whose position was known exactly can miss its forecast.
5. Change the horizon to explore when the differences grow. Change the miss distance to count the same outcomes against a different tolerance.

Drag the sky to pan. Use the fit button to include all current paths, especially when a body travels far away. Preset cameras stay fixed. Custom framing grows to include the reference paths so far and the forecast horizon. Manual pan, zoom or Fit overrides this until you restart. The timeline shows the time **when the error is introduced**. Each forecast starts afresh on the reference orbit. Presets include three time units of prehistory. Custom trails grow from the launch frame. Forecasts can extend beyond the last time on the slider.

## Interpreting the numbers

The four presets have equal unit masses. Custom systems can have unequal masses. All bodies move in a plane with G = 1. Distance (u) and time (t) are arbitrary simulation units. Close-range gravity is softened over 0.12 distance units. The sizes of glowing bodies are illustrative.

Offsets are independent, uniform in area within a disk around each selected position. Each trial starts with the same velocities and masses as its reference. The same seeded sample is reused across time and settings. The reference prediction follows the unperturbed state. Each miss is measured at the end of the forecast, even if paths separated and rejoined earlier.

The percentages are conditional sample frequencies. Zero misses can occur even if rare outcomes are possible. These hand-picked examples cannot tell us how common sensitive periods are across all three-body systems.

Custom orbits are checked at finer step sizes. If the displayed warning appears, treat late forecasts cautiously. See [custom system validation](ai/notes/002-custom-systems.md) for the stress cases and limitations.

## Code and verification

- [physics.js](physics.js) contains the integrator, starting states and trial model.
- [draft.js](draft.js) and [editor.js](editor.js) manage the Setup tab, editing history and the snapshot used for a custom launch.
- [forecasts.js](forecasts.js) schedules [worker](timeline.js) calculations for the current view and timeline separately. The chart connects samples spaced 0.1 units apart. Brief peaks may fall between samples. [app.js](app.js) evaluates the selected time separately at 0.025 resolution.
- [render.js](render.js) draws the reference orbit, 50 representative alternative trails per body and all 100 endpoints. [index.html](index.html) and [style.css](style.css) provide the controls and guide.
- [physics.test.js](physics.test.js) compares default results at two step sizes. See [validation notes](ai/notes/001-numerical-validation.md) and the [project brief](ai/project-brief.md).

## Publish to GitHub Pages

Push to `master` to run [Test and publish](.github/workflows/pages.yml). Once the tests pass, the workflow packages the static browser assets and deploys them through the `github-pages` environment. The repository uses **GitHub Actions** as its Pages source. To redeploy the current version, choose **Run workflow** on `master` in the Actions tab.

When adding a browser asset, include it in both the [local server](server.js) and the workflow's **Stage browser assets** step. Keep asset paths relative so the site works under `/three-body/`.

# Three-Body Lab

When does a small position error change a forecast? Follow three gravitating bodies, then repeat the forecast from 100 slightly different versions of the present.

[Open the simulator](https://robertmassaioli.github.io/three-body/) · [View deployments](https://github.com/robertmassaioli/three-body/actions/workflows/pages.yml)

## Run locally

Use Node.js 20 or later. No package installation or build is needed.

```sh
npm start
```

Open [Three-Body Lab](http://127.0.0.1:41735/). The server binds to loopback only. Set `PORT` to use another port. Run `npm test` for the physics and convergence checks.

## Try an experiment

1. Leave **Close encounter** at **t = 3**. All three positions have an error of up to 0.010 distance units. After 2.50 time units, 65 of 100 trials miss A's forecast by more than 0.10 units. B misses in 16 trials and C in 59.
2. Select **Body A** in the results. The circle around the forecast marks the miss distance. A readout shows the radius containing at least 90 of its endpoints, rounded up to 0.001 units. Select A again to restore all three.
3. Drag the timeline to **t = 6**. With identical settings, none of the 100 trials exceed the threshold for any body. Try the peak around t = 7.9.
4. Return to t = 3 and perturb **A** alone. Look at C. Even a body whose position was known exactly can miss its forecast.
5. Change the horizon to explore when the differences grow. Change the miss distance to count the same outcomes against a different tolerance.

Drag the sky to pan. Use the fit button to include all current paths, especially when a body travels far away. The camera stays fixed during playback. The timeline shows the time **when the error is introduced**. Each forecast starts afresh on the reference orbit. Past trails include three time units of prehistory and forecasts can extend beyond the last time on the slider.

## Interpreting the numbers

The bodies have equal unit mass and move in a plane with G = 1. Distance (u) and time (t) are arbitrary simulation units. Close-range gravity is softened over 0.12 distance units. The sizes of glowing bodies are illustrative.

Offsets are independent, uniform in area within a disk around each selected position. Velocities stay fixed. The same seeded sample is reused across time and settings. The reference prediction follows the unperturbed state. Each miss is measured at the end of the forecast, even if paths separated and rejoined earlier.

The percentages are conditional sample frequencies. Zero misses can occur even if rare outcomes are possible. These hand-picked examples cannot tell us how common sensitive periods are across all three-body systems.

## Code and verification

- [physics.js](physics.js) contains the integrator, starting states and trial model.
- [timeline.js](timeline.js) computes the timeline in a browser worker. The chart connects samples spaced 0.1 units apart. Brief peaks may fall between samples. [app.js](app.js) evaluates the selected time separately at 0.025 resolution.
- [render.js](render.js) draws the reference orbit, 50 representative alternative trails per body and all 100 endpoints. [index.html](index.html) and [style.css](style.css) provide the controls and guide.
- [physics.test.js](physics.test.js) compares default results at two step sizes. See [validation notes](ai/notes/001-numerical-validation.md) and the [project brief](ai/project-brief.md).

## Publish to GitHub Pages

Push to `master` to run [Test and publish](.github/workflows/pages.yml). Once the tests pass, the workflow packages the static browser assets and deploys them through the `github-pages` environment. The repository uses **GitHub Actions** as its Pages source. To redeploy the current version, choose **Run workflow** on `master` in the Actions tab.

When adding a browser asset, include it in both the [local server](server.js) and the workflow's **Stage browser assets** step. Keep asset paths relative so the site works under `/three-body/`.

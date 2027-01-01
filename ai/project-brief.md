# Three-Body Lab

## Purpose

Give curious people a way to explore Robert's intuition that small errors can be harmless at one instant and consequential at another. Let them compare the three bodies under the same conditions and see how the answer changes as the bodies move.

## Requested scope

Start with three bodies. Show how often a small change now leads each body to a substantially different position later. Use AI Pantry for local project planning.

## First implementation

A local browser simulator offers four example systems, time controls, an adjustable disturbance, a forecast horizon and a miss distance. A chart compares forecasts started at different times. Select a body for a sample radius containing at least 90% of its forecast endpoints.

The plane, equal masses, softened gravity, position-only error and seeded disk sampling are implementation choices. The experiment estimates conditional frequencies in a model. It makes no claim about the prevalence of chaos across astronomical systems.

## Status and open decisions

The first milestone is runnable. See the [walkthrough](../README.md), [proposal](proposals/001-forecast-sensitivity.md) and [validation notes](notes/001-numerical-validation.md). The next question is whether to model velocity measurement error as well. Keep it separate from position error so the two effects can be compared. Real units and imported observations remain outside the current experiment. Pushes to `master` run the tests and deploy the [public simulator](https://robertmassaioli.github.io/three-body/) through GitHub Actions.

## Custom systems

[Body count and relative mass](proposals/002-body-count-and-relative-mass.md) describes how to vary the system while keeping the error experiment comparable. [Place and launch](proposals/003-place-and-launch.md) describes a Setup tab for choosing starting positions and velocities. Both are implemented on the local review branch. See [custom system validation](notes/002-custom-systems.md) for the tested range, performance and numerical limitations.

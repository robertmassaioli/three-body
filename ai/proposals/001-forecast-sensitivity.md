# Compare nearby forecasts

Status — implemented for local use and GitHub Pages

## Question

Can the same small error produce quiet and sensitive intervals along one orbit? A single disturbed trajectory illustrates a possibility but cannot show its frequency. Following one ensemble from the beginning also mixes the effect of today's error with accumulated error from earlier times.

## Approach

1. Integrate an unperturbed orbit and choose a time on it.
2. Create 100 nearby states by perturbing one or all positions. Keep velocities unchanged. Use a uniform disk with a fixed random seed so comparisons share the same disturbances.
3. Advance each state by the same horizon. Compare endpoints with each body's unperturbed endpoint. Show the fraction exceeding a chosen tolerance and the empirical 90th percentile of distance.
4. Repeat at independent start times along the reference orbit, reusing the sample offsets. Move that calculation to a browser worker. Cache endpoint distances so changes to the tolerance only require counting.

The first milestone uses plain JavaScript and Canvas with a local Node server. No external data or runtime packages are required. Start with synthetic planar states to isolate the experiment. Keep the forecast horizon fixed when comparing start times.

## Risks and exit criteria

A numerical error can amplify just like an input error. Check conservation, reversibility, agreement between drawn and counted endpoints and sensitivity to a smaller integration step. Demonstrate both a peak and a quiet interval with unchanged settings. Show the error distribution, sample size and the effect of moving one body in the guide or walkthrough. Record [validation evidence](../notes/001-numerical-validation.md).

## Open questions

- Should users choose between position and velocity errors, or combine both? Start with separate modes so the units are unambiguous.
- Should trials be resampled on demand? Keep fixed offsets for comparisons. An optional independent sample would help people understand the uncertainty in percentages.
- Should the simulator accept custom starting states? Keep the four examples until a custom editor can explain scale, near collisions and the effect of softening.

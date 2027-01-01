# Place and launch a custom system

Status — implemented locally for review. See [validation notes](../notes/002-custom-systems.md). Uses the body list and mass units in [Proposal 002](002-body-count-and-relative-mass.md).

## What someone can try

Pause **Close encounter** at the opening frame. Open **Setup**, choose **Add body** and tap above the other three. Set D to **0.25 × M₀**, give it a little sideways velocity and select **Run**. In **Simulation**, perturb only D and watch A, B and C. Return to Setup, move D farther away and run again with the same errors and forecast horizon.

The question is whether D's position matters more in one arrangement than another. Leave the answer to the experiment.

## Two tabs, one active experiment

Editing during playback risks moving a body when trying to pan. A form alone makes it hard to picture distances. Use a separate **Setup** tab with direct placement and precise numeric fields. Keep **Simulation** as the default view with its existing camera and playback gestures.

| Action | Behaviour |
| --- | --- |
| Open Setup from a preset | Pause and copy the displayed reference positions and velocities. Show the source, for example “Close encounter at t = 3.00”. Leave the preset untouched. |
| Open Setup from a custom run | Restore its original starting state, even if playback has advanced. Offer **Use current frame** to explicitly start a new experiment from the playhead. |
| Choose **Start blank** | Begin an empty draft with Add mode active, a visible origin and a scale bar. Allow zero or one body while editing. |
| Switch back without running | Keep the draft in memory and leave the active simulation paused at its previous time. Show an unapplied changes indicator. **Discard edits** restores the draft's starting snapshot. |
| Choose **Run** | Validate and freeze a copy of the draft as **Custom**. Show the exact start at t = 0 in Simulation, paused for inspection. **Play** advances it. |
| Choose **Restart** in Custom | Return to the last applied t = 0 with the same masses, velocities and experiment settings. Keep the existing preset reset behaviour for presets. |

Keep one custom setup in memory for the session. Switching to a preset should leave **Custom** available. Confirm before replacing unsaved edits with a blank draft or another snapshot. Defer saved libraries, share links, imported data and live editing during playback.

## Placing bodies

- **Add** — click or tap empty space to place a body there with mass 1.00 × M₀ and zero velocity. Keep Add active for repeated placement. Tapping an existing body selects it. Disable Add at the supported limit and say why.
- **Move** — drag the selected body or select it in the list and click a destination. Change position only. Dragging empty space pans the view. Distinguish taps from drags with a small movement threshold and cancel incomplete gestures on Escape or pointer cancellation.
- **Velocity** — drag an arrow from the selected body. Direction sets the heading and length sets speed. Show the arrow scale, for example “arrow length = travel in 0.5 time units without gravity”. Let people set velocity back to zero. Explain that bodies at rest still fall towards each other.
- **Inspect** — show one row per body with letter, colour and mass. The selected row exposes x, y, vx, vy and the mass multiplier. Use distance units for position and distance per time unit for velocity. Support keyboard entry, **Add at centre**, **Remove** and **Undo** so dragging is optional. Undo one complete edit per gesture. Keep the body list usable when markers overlap.

Keep the camera fixed while editing unless the user pans, zooms or chooses **Fit**. Display the scale at phone widths too. Use a single world-to-screen transform and its inverse in [render.js](../../render.js) and [app.js](../../app.js). Convert pointer coordinates relative to the canvas in CSS pixels, account for the camera offset, divide by the zoomed scale and invert y. Never round stored coordinates when displaying them. Moving or resizing the view must leave the draft unchanged.

## Running a draft

Validate finite coordinates, velocities, mass range and body count before Run. Identify invalid fields and the affected body. For a pair closer than 0.12 units, show a warning naming the pair and explaining that gravity is softened at this scale. Allow a deliberate close encounter. Provide a minimum camera extent so coincident or collinear positions always fit.

Keep the draft separate from the active orbit. On Run, preserve the error radius, horizon, miss distance and any surviving target ID. Invalidate old samples, stop old worker jobs and compute the reference, paths and chart from the same snapshot. Never transplant the previous run's percentages.

The existing presets are anchored at t = 3 and integrate backwards for their trails. For custom systems integrate forward directly from the supplied state through t = 12 plus the maximum forecast horizon. Start with an empty past trail and grow it up to three time units. Share the time-to-frame mapping between [app.js](../../app.js) and [timeline.js](../../timeline.js) so both interpret the first sample identically.

## Delivery and acceptance

1. Prototype the tabs with a copy of the current three bodies. Verify copying at t = 3 and running without edits reproduces the opening forecast at custom t = 0. Confirm editing and discarding leaves the original orbit, time and settings intact.
2. Connect the variable body list. Place a fourth body, move it twice, change only its mass, remove it and undo. Verify each operation preserves the other bodies' state. Repeat using only the keyboard and on a touch viewport.
3. Test position round trips after pan, zoom, resize and display density changes. Verify zero and vertical velocity arrows, blank drafts, invalid numbers, coincident bodies, maximum count and rapid successive runs. Confirm the displayed t = 0 matches the draft and the last chart point has a complete forecast.
4. Update the [guide](../../index.html) and [walkthrough](../../README.md). If the editor introduces a new browser module, include it in the [local server](../../server.js) and [Pages workflow](../../.github/workflows/pages.yml). Check both paths before release.

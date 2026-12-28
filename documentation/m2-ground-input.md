# Following a ground operator through rewind

28 December 2026 · M2 · Q02–06, Q09, Q10, Q19, Q24, Q33–37, Q39 and Q40

A shot chosen from the ground panel must survive a review of a different job. The previous desktop replay kept the service tower and flight settings, omitted the chosen ground view and consulted the cursor state for pointer visibility. The web replay kept the angles and missed the ground lens. Both paths now retain the selected mount with pan, tilt and zoom. The desktop restores the original session before deciding whether the ground panel needs a pointer. Verify the live interactions after the owner hold.

## What ran

The original launcher had no ground test in `artifacts/verify/ground-cli-first.log`. The new [observation list](../desktop/Source/Sitara/Private/GroundSteps.inl) supplies local keys and clock targets. The [independent pilot test](../tests/desktop_ground.py) issues native commands for each intended decision, runs actual save, restore and seek operations and compares two ways of advancing time. The Unreal player must reach the same states using its own controls.

- `python3 tests/desktop_ground.py --pilot artifacts/verify/works-pilot` produced `artifacts/verify/ground-tour.log`. All 88 observations agreed between direct advances and 258 requests bounded at 1,200 ticks with both event and rate stops. All 24 events during those advances arrived on their exact ticks. The last state includes 66 events after three independent starts, saved manual control and two rewinds.
- The first brake check in `ground-tour-braking.log` requested a stationary frame seven seconds after a hold at 0.025 m/s. The truck still moved at 0.004 m/s. Retained the measurement at tick 22000 and captured zero speed at 22027. The save is taken there. After moving on, the saved stop and original pre-replay state agree exactly.
- The loading exercise includes a quarter-rate pump start, held discharge, dry interval and restart at 0.05 s of renewed evaporation. At tick 621006 the engineer is checking the final load. One tick later the pilot has control with 1× requested and effective. Boarding and returning from review preserve the flight.
- `python3 tests/desktop_ground.py --pilot artifacts/verify/works-pilot --numeric artifacts/verify/ground-poses --recipe artifacts/verify/tackle.json` exercised the real Three.js camera and moving component routines in memory. The updated crane and level two pivots came from the recipes, the remaining origins from the existing manifest. The [ENU comparison](../tests/ground_frame.py) checked 231 camera poses and 8,280 component poses covering all three lens positions, vertical and horizontal views, cable extension, three axes, visibility and offsets. Maximum origin difference was under 3 × 10⁻¹³ m in double precision. This measures transform arithmetic only. It says nothing about actual survey accuracy. An initial negative control flipped a near-zero coordinate. Changed the fixture to assert a nonzero turn first, then reverse the vertical axis. All eight intentionally corrupted copies were rejected. See `ground-tour-axis.log` and `ground-tour-optics.log`.
- `python3 tests/desktop_suites.py` checked the eight recording suite names, counts and 28 conflicting pairs. Single-worker TypeScript, `node --check web/test/ground.mjs`, 2,355 ground camera projections, 180 panel hit regions and 152 command choices passed. The automatic, manual and interrupted paths reached ticks 620242, 620242 and 626247 in `ground-panel-path.log`.

## Pending desktop and browser checks

These runs require the rebuilt pilot, current asset exports, refreshed clients, a fresh quiet-hours check and available storage. No UE execution, browser session or new frames came from the numeric test.

```sh
python3 tests/desktop_ground.py --numeric artifacts/verify/ground-export
python3 tools/desktop.py --ground-test --mute --offscreen
python3 tools/desktop.py --ground-test --mute --offscreen --low --size 1024x576
(cd web && BASE=http://127.0.0.1:4175 node test/ground.mjs)
```

The UE test requires a unique recording directory and routes events through the player controller. It records applied component transforms in centimetres, the actual camera, HUD and pointer state, events, selection and mist visibility. The checker reads the independent projected angles, orientations, applied pivot coordinates and cable scales, then opens the saved stop with a separate native pilot. Inspect `artifacts/ue/offscreen/ground/` and `ground-low-1024x576/` at the brake, crane, rewind, feed, last check and handover. Verify that the open inspector leaves the scene usable. Inspect `artifacts/cleared/ground/web` for clipping, replay focus and handover. Check title, replay and descent suites again because the desktop launcher now selects each suite once and copies fresh images before calling the checker.

## Replay positioning · 28 December

At tick 22,027 the first full Mac ground run failed a strict comparison of the Track and Live camera positions after a seek through tick zero. The two Z coordinates were −1962.7269076305222 and −1962.726907630522 cm. This was one representable step. The simulated position, viewpoint index, zoom, tilt, pan and aim agreed. See `artifacts/verify/b3-ground-test.log` and `ue-drift/ground-{44,49}.json`.

In the installed UE 5.9 source, `SceneComponent.cpp` lines 1755–1757 form a delta from the previous transform. Line 3468 adds it to the current position. Moving from a different lens can give a different rounding path. The [ground lens](../desktop/Source/Sitara/Private/GroundPanel.h) now places its render eye on a binary grid of 2⁻²⁰ cm. Maximum correction 4.77 nm per axis. This applies only to rendered ground eyes after solving the lens. No change to physics, tape, tolerances or recorded values. The independent projection checks and exact six-field equality test remain in force.

A new regression uses the original eye coordinates and several prior positions. `cmake --build build/native --target ground_grid`, `ctest --test-dir build/native -R '^ground_grid$' --output-on-failure`, `python3 tools/desktop.py --mute --build` and the 1280 × 720 offscreen ground command above passed. The new captured states, events and eyes for 44 and 49 are equal. The equipment components are compared to the solver within the original geometric tolerances. They have sub-micrometre rounding differences, including 3.91 × 10⁻⁸ in one applied truck component. The full route checks 92 observations, 70 camera views and 2,484 components. See `b3-lens-rewind.log`, `b3-ue-high.log` and `artifacts/ue/offscreen/ground`.

The Low repeat with `--low --size 1024x576` passed the same 92 states, 70 poses and 2,484 components. Maximum equipment deviation for both runs was 0.03825 mm. High had 396 lamp poses and Low had 176, each with 26 culled samples. See `b3-ue-low.log` and `artifacts/ue/offscreen/ground-low-1024x576`.

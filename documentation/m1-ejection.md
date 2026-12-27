# Booster ejection · M1 F

27 December 2026 · LV 7, FX.plume 2, FX.mist 2 · Rehearsal reconstruction

From the exterior use Enter three times and 2 to advance through ascent. Press 1 near T+130 s and Y once. Follow the pulse from T+136 to 137.6 s. On the browser, pause at T+137 s, open Inspect, select West booster, ejection, Filter and compare Nose with Base. Undo restores the previous camera. The close-up selects the original model sockets. Both triplets use the same estimated hardware, with different flow rates.

## What moves the boosters

Each joint now opens with continuous point velocity. Discarded stages carry their own propellant. Each main burn uses 203,000 kg. Reassigning 240 kg per booster from the old inert residual to six small motors keeps the launch total at 640 t. For age fraction u over the 1.6 s burn, expended mass is 240 × u²(3 − 2u) kg. The analytic derivative supplies all effects and telemetry. A fraction of 0.554 feeds the forward group. An illustrative 199 s effective specific impulse supplies reaction force along the six individual nozzle axes. The measured motion cannot determine these inputs separately.

Per simulation tick use eight substeps during discharge, evaluate force at mid attitude, use changing mass in the translational RK4 solve and advance angular velocity with the summed moments. The cylindrical inertia, fixed reference centre and tumbling drag area are estimates. Interaction with the core plume, aerodynamic torque, joint flexibility and ambient pressure effects on these short motors remain unresolved. Other releases retain the earlier impulse model. The flight fingerprint begins 9c0182d9. Loading an older vehicle definition would change the trajectory, so retain the older build for older saves.

## Visual comparison

[Measurements and source IDs](../research/geometry.md) and [dated footage and crop recipe](m1-track.md). Compare the same left CY lens at all times. The unknown edit timebase makes frame-to-tick identity unreliable. Match only the image row reached by the forward central jet. Measure its horizontal residual and, where visible, the aft centre's two-dimensional distance. Normalize each by the visible length of the pre-release crown in its pane. Local overlays under `artifacts/kick/v6` show pink observed and cyan projected centres. Glare alone can move picks 4–12 px. This constrains the shape of the visible path, not elapsed time or the actual HS200 force curve. All three films informed iteration.

| Edit and local samples | First finite pulse median / max | Current median / max | Current residual count |
| --- | --- | --- | --- |
| M4 047–050 | 9.59 / 11.42% | 3.92 / 9.65% | 7 |
| M5 012–013 | 10.13 / 11.12% | 5.19 / 8.28% | 4 |
| M6 030–035 | 6.25 / 13.08% | 3.41 / 7.78% | 11 |

The first attempt missed two late rows. A second estimate improved M5 to 3.25 / 7.24% but still missed a late M6 row. Revised socket positions, fan and pulse reach all 12. This still exceeds the 1% / 2% calibrated-view targets. Check the camera, variant and nozzle angles with a separate view. The rendering has a brighter sunlit side, a harder shadow and narrower plume tails than M6. The rehearsal Sun, terrain and camera exposure differ from the film. No film or third-party model is shipped.

- Before and after evidence in `artifacts/kick` includes `plates`, `final`, `v1.log` through `v5.log`, `sweep-v5.log`, `sweep.log` and `v6/{fit.log,jets.jpg,sequence.jpg,close2.jpg}`. The original link geometry intersected the skirt. After splitting brackets and correcting lengths both tiers passed 61 mesh poses each at ticks 3920–3980. This samples at 20 Hz. It does not prove continuous clearance.
- Both exported tiers have six annular exits per booster and a 0.2 mm interface seam. Desktop packets carried 65 vehicle sockets. In both engines at 31 matched ticks, ejection cards appeared only at the four sampled nonzero flows. High peaked at 540 and Low at 300. Replacing a merged flash with distinct streams gave minimum peak minus maximum valley of 71.4 and 93.8 in the Mac blue channel, 92.4 and 112.8 in the browser at T+137 s. No physical radiance calibration.
- The shaded return camera now rotates into darkness. Keep the absolute sunlit test at frame 4. Compare adjacent luminance across three pixels excluding the clock at frame 15. Frames 4, 15 and 17 of the original triangular shadow defect in `artifacts/limb/v2` have 648, 905 and 388 abrupt samples. The corrected older pass and the current one each have zero. The shadow test no longer mistakes a uniformly dark hull for broken shadow triangles.

## Reproduce

With both current Release targets, vehicle pack, Unreal game module and production browser preview ready, run these from the project root. The film tools only draw reference overlays when the local research crops are available.

```sh
python3 tests/profile.py build/assets
python3 tests/desktop_data.py
python3 tests/departure.py artifacts/kick/poses.json
blender --background --factory-startup --python-exit-code 1 --python blender/sweep_ejection.py -- build/assets artifacts/kick/poses.json
python3 tests/ascent.py build/native/ascent
python3 tests/portable.py
python3 tools/desktop.py --track
python3 tools/desktop.py --low --track
(cd web && ART=../artifacts/kick/v6/reg-track node test/track.mjs)
(cd web && ART=../artifacts/kick/v6/reg-survey node test/survey.mjs)
(cd web && ART=../artifacts/kick/v6/reg-study node test/study.mjs)
python3 tests/web_limb.py artifacts/kick/v6/reg-track
python3 tests/jets.py artifacts/kick/v6/reg-track
python3 tools/compare_mount.py artifacts/kick/v6
python3 tools/compare_departure.py artifacts/kick/v6
(cd web && ART=../artifacts/kick/v6/pacing node test/atmosphere-cost.mjs)
```

The independent opening test originally caught a velocity jump. The new runs preserve velocity, expend 240 kg per booster, agree with moments reconstructed from exported sockets and reproduce both diverging bodies after a tick 3933 restore. Main vehicle coast reached 388.904–410.470 km over 1.000008 turns with 26 events. Half-step centre errors peaked at 0.3109 m and 0.0003544 m/s. Early cutoff missed the orbit after exceeding 421 km. Portable nominal, held and failed traces agreed across native and WebAssembly to less than 0.000001 m with cross-load.

## Browser pacing

Chrome 159 on the 36 GB M4 Max at 1280 × 720 on AC. Three passes per backend, three scenes per pass, 45 warm-up and 180 recorded animation intervals per scene. Ascent, release and coast each averaged 60 fps. Worst per-run p95 was 17.6 ms on WebGPU High and 17.5 ms on WebGL 2 Low. Maxima were 17.8 and 18.2 ms. Update plus draw submission p95 reached 4.6 and 4.8 ms respectively. See `artifacts/kick/v6/pacing/cost.json`. This short diagnostic does not qualify a low-end PC or a packaged build.

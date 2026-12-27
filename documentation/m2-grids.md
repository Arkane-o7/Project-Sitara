# M2 · Crew escape grids and revised rehearsal

27 December 2026. Development asset ES, escape data revision 3, model digest `3688a2e4`. [Evidence and limitations](../research/escape.md) · [mechanism and source views](../research/geometry.md) · [flight instructions](m2-escape-controls.md).

## What to look for

At the Earth opening press P, 8, Enter. Open N, confirm with Enter twice and close N. The two sides of each damper telescope together. At 0.25 s the lattice is partway open. At 0.55 s the outward stroke is complete. The panels remain with the released tower. On ordinary ascent the whole set stays folded, including when that tower departs. Open the recorded flight to revisit the decision. Earlier recordings are preserved, but the version guard rejects a different physical model. Use the prior code at `playable-m2-pad-escape-01` for `8067935b` recordings.

## What broke and how it was checked

- The original tower lip normal measured 50.021° from the aft axis. The two larger groups now measure 31° and the inferred upper ports 45°. Tests independently fit inner and outer lip normals, check the added side outlet and compare the 43 ES sockets including ingress in both detail levels. Plane tests and physical thrust directions are separate checks.
- A trial at 45° crossed the hatch during 15 of 65 translated positions, and its supports interfered with the moving bearings. Changes to the estimated clocking, feet, clearances and stroke restored motion. The full bore test subsequently found a foot extending to radius 2.010 m. A mounting face following the cylinder restored the minimum bore to 2.157 m on High and 2.147 m on Low, compared with stowed wing radius 2.109 m. Zero collisions in 60 translation samples per level. No reduction in required clearance.
- Both GLBs passed the two hatch sweeps and the 181 / 181 / 237 service sweep positions. Each of four lattices, paired barrels and paired pistons was tested in 91 angular poses. The hydraulic piston and its intended sleeve occupy the same housing. A second pass uses 46 consecutive, unmodified core states from activation through T+2.25 s, by which point the grids have passed above the tower. All poses cleared the retracted structure. The largest difference between posed vertices from surveyed anchors and core poses was 0.00152 mm. This measures implementation agreement only. No claim of physical precision or continuous collision detection.
- The previous axial projection test rejected 18.53 m² against the 2.41 m radius. Updated the equivalent folded radius and measured the moving lattice. The test retains the 1% projected area and 2.5% LOD budgets. It also checks each deployment increment against a 0.025 m² tolerance. This changed ordinary ascent and the subsequent flight. Re-ran each route continuously before revising its start tape and test observations. Timing assertions cover both sides of critical transitions. The previous direct-entry control touched different terrain. Its height checks now centre on the new contact at 345.986 m, with tighter numerical tolerances.
- The first Mac automation attempt retained four obsolete early commands. The swimmer was correctly interlocked. Updated that schedule against the continuous pilot run. Separate browser checks identified the observation daylight edge, first fresh radio packet and wing motion start as distinct timing dependencies.

## Flight results

| Observation | Earlier | Revised |
| --- | ---: | ---: |
| Folded frontal area, High, m² | 18.281 | 18.525 |
| Max. escape altitude, m | 2,691 | 2,537 |
| Escape splash, s | 228.30 | 204.85 |
| Backup flotation decision at 15 s, heel | 59.9° | 14.7° |
| Escape receipt, range tick | 87844 | 89184 |
| Orbit verified, range tick | 176437 | 176595 |
| Day three splash, range tick | 5106140 | 5106282 |
| Day three receipt, range tick | 5148296 | 5150096 |

The normal offshore exercise reached water about 441 m beyond the model shoreline with an impact speed of 8.67 m/s. The onshore control landed inland at T+185.25 s. All nine trajectory and step-size cases passed. At the automatic backup decision the revised primary bags had already reduced heel below 45°, so the prior secondary command and inflation events were absent. The earlier decision was reproduced using the preserved pilot. Backup faults are still covered separately.

The two command clients wrote identical flight records for pad escape, early return and the three-day flight. Results include 21/119 commands and events for escape, 21/154 for early return and 28/381 for day three. Fresh restores passed at four bookmarks on each route. Sixteen escape transitions and twenty ordinary mission transitions were guarded at 1×. All eight [phase cards](m2-phase-starts.md) matched the corresponding earlier operation and final receipt on native and WASM. The day-three landing forecast from orbit missed by 1.13 km and 1.40 s, within the rehearsal test budget.

## Reproduce and inspect

Use [README](../README.md) and the [paired command checks](m2-escape-controls.md), replacing `api-early`, `api-full` and `api-starts` in output and reference paths with `grid-early`, `grid-full` and `grid-starts`. Use the current Emscripten environment. Check quiet hours and run the storage forecast first. The original GLB in this review is a preserved build of `be88513`, reproducible with its own asset recipe.

```sh
python3 tools/assets.py
python3 tests/escape_area.py
python3 tests/escape_run.py build/native/escape_run
blender --background --factory-startup --python-exit-code 1 --python blender/sweep_grid.py -- build/assets build/native/pilot
blender --background --factory-startup --python-exit-code 1 --python tests/arrays.py -- build/assets build/native/pilot
blender --background --factory-startup -t 3 --python-exit-code 1 --python blender/grid_review.py -- artifacts/pass/grid-stowed/assets/vehicle.glb build/assets/vehicle.glb artifacts/escape-pair/native/flight.json artifacts/grid-review
python3 tools/desktop_data.py
python3 tests/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --escape-test --mute --offscreen --size 1280x720
python3 tools/desktop.py --escape-test --mute --offscreen --low --size 1024x576
```

Inspect local `artifacts/grid-review/{folded,nozzles,deployment,hinges}.png` beside H05 Fig. 22 and H10 Figs. 2–4. The centre and right deployment views come from the pilot's in-flight poses. The same comparison uses `artifacts/ue/offscreen/escape*/escape-{08,09,10,13,15}.png`, `artifacts/grid-web/escape/` and earlier frames in `artifacts/pass/grid-stowed/`. These are local development outputs.

The final native suite passed 75/75 and WASM 74/74. Check `artifacts/verify/grid-{n-all,w-all,portable,early,full,trace,starts-native,starts-wasm}.log`. Mac development High and Low compared all 35 live states, all 12 measured component poses per state and all 119 events. Chrome compared all 12 component transforms at the selected checkpoints on WebGPU, low WebGL and two touch layouts. Late internal seat shaping was checked again in the exported packs and browser. Shadows, plume and sound, physical phones, the packaged app and Windows remain open. See [issues](../KNOWN_ISSUES.md).

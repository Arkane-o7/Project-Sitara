# M2 · Contact between parachutes

28 December 2026 · Study branch. Continue the [image comparison](m2-flyout.md) with a separate mechanical check. See [P52 and its limits](../research/return.md#28-december--inter-canopy-forces-in-an-indian-test). Changes here require full requalification before the launchers can use them.

## Detection

[The driver](../simulation/tests/cluster.cpp) enters the daylight mission via the recorded board, ready, count, arm and burn inputs. It advances at 20 Hz with the existing midpoint substeps. The first main bag leaves at tick 241415. At each output take the mean of the unit vectors from the active suspension anchor to each pressure centre and measure their cone angles from this axis. Log actual forces, descent speed, area fraction, ground speed and pressure-centre distance less radii. The last metric alone cannot demonstrate a fabric collision.

[The intersection check](../simulation/tests/cluster_mesh.hpp) passes those same positions, fill fractions and anchors through the C++ mesh generator one canopy at a time. No GPU, screen or sounds. Project every cloth triangle onto the difference between the two unit axes. A positive separating gap guarantees no intersection for that pair at that tick. A negative gap is a projected overlap, so check actual triangle edges against the opposing faces both ways. Only a strict interior crossing counts. Coplanar, touching and grazing triangles remain inconclusive without a positive gap. No checks of the suspension threads yet.

## Observations before changes

| Time since first bag | All pairs in High and Low | Closest dividing plane |
| --- | --- | ---: |
| 5 s | Separate | 0.2699 m |
| 12.65 s | 6 crossings | −4.8550 m |
| 15 s | 6 crossings | −3.3013 m |
| 35 s | Separate | 0.2235 m |

The first minimum picked from the inland distance diagnostic was 12.65 s. Test the same times at sea. Tick 242000 reproduces the browser specimen at 17.95694°. Mean spread at sea contact is 18.03352°. The last dry tick has 8.56266 m/s vertical descent. The wave-relative collision is 8.52555 m/s normal and 3.36404 m/s tangential at tick 245999. The inland control uses a different burn at tick 180000, hits terrain at tick 231897 and correctly fails.

## Reproduction

Follow [native setup](../README.md). The optional CMake target is excluded from the ordinary build. Pass a jam mask from 1 to 6 or a delayed cutter from −1 to −3 instead of zero to test faults. The second number selects the integration refinement. The third selects `sea`, `inland` or a shorter `sample`.

```sh
python3 tools/quiet.py
cmake --build build/native --target cluster
mkdir -p artifacts/verify
build/native/cluster 0 1 sea >artifacts/verify/sea.csv 2>artifacts/verify/sea.log
python3 tests/cluster.py artifacts/verify/sea.csv artifacts/verify/sea.log --baseline
python3 tests/cluster.py artifacts/verify/sea.csv artifacts/verify/sea.log
```

The last command fails on REC.rig 1. Local evidence is in `artifacts/verify/original-0-1-sea.csv`, `run-original-0-1-sea.log`, `run-original-0-1-inland.log`, `original-baseline.log` and `original-clear.log` in the study checkout. During quiet hours the small driver was compiled directly with Apple Clang C++20, contraction off, linking the existing native pilot objects and core library. CMake integration, player and visual tests remain to run.

## Contact, inertia and angular response

The [study executable](../simulation/src/cluster.hpp) uses the same elastic lines and midpoint as the control. A build definition on that executable enables the additional terms. The two game clients still use the original model. A production change needs a new recording version, recalculated starting states and a repeat of all shared tests.

- Project an oblate section onto the line joining two pressure centres. The support point can be at the skirt or higher up for uneven opening. Differentiate support with respect to motion, orientation and inflation. Push each pair apart along the centre line. Close the 3.5% radial allowance with a hardening spring, taking the existing line stiffness as the initial scale. Damping grows to critical damping on approach. Contact forces sum to zero and apply no net moment about the centre line. Fabric friction and deformation are absent.
- Integrate the dome section to estimate enclosed air. Include relative momentum of incoming air and the rate of change of the local air velocity. Gravity still acts on dry hardware only. External apparent mass, vent losses, wind shear around neighbours and anisotropy remain open. The assumed density derivative applies to the lower troposphere. The isolated full section has volume 975.896 m³, enclosing 1084.864 kg at 1 km in the check atmosphere.
- Blend a local axial and normal law into the main load as reefing releases. P51 informs the coefficient shapes. P52 motivates nonzero cluster trim. Test 0.35 rad and a 1.2 s rate coefficient, bounded at large rates. Keep the measured flow direction at each node. These values, the spring response and the pressure allowance are hypotheses. No timing, motion or angle is read from the film.

The first linear contact law resolved all four sampled frames, yet the 0.35 rad, 1.5 s trial allowed another intersection at 27.75 s. The intermediate hardening spring still permitted a High intersection on the two-main test at 18.85 s. The added check now computes a separate conservative support bound every 50 ms using the difference of the two unit line directions. Toward the other canopy, the largest radius and most adverse axial coordinate of the smooth skin are at the skirt. Include the full radial gore allowance, then compare both real meshes at the time of the smallest bound. This excludes bags before opening, free fabric after water release, suspension threads and contact between output ticks.

### Mechanical results

| Daylight route unless marked | End tick | Normal / side speed in m/s | Smallest bound | Closest checked panels |
| --- | ---: | --- | ---: | ---: |
| Original | 245999 | 8.526 / 3.364 | −4.9343 m | Intersecting |
| Trial | 246156 | 7.832 / 4.850 | 0.0746 m | 0.0784 m |
| Trial at twice the integration rate | 246156 | 7.833 / 4.852 | 0.0744 m | 0.0781 m |
| Third cutter late | 246116 | 8.077 / 1.557 | 0.0746 m | 0.0784 m |
| Third main jammed | 245221 | 9.336 / 4.133 | 0.0598 m | 0.0633 m |
| Third jam at twice the integration rate | 245221 | 9.334 / 4.139 | 0.0594 m | 0.0630 m |
| First two jammed | 243948 | 14.873 / 2.911 | Single main | No pair |
| Inland control with trial | 232021 | 8.625 / 5.827 | 0.0744 m | 0.0781 m |

After the first 15 s, mean descent changed from 8.963 to 8.660 m/s. Maximum horizontal speed changed from 3.377 to 6.469 m/s. Check the lateral response and sea impact against further flight evidence. Reaching the game's afloat state at 14.873 m/s does not establish safe conditions for the crew. The current game threshold is 18 m/s. Peak acceleration over the nominal rig sequence stayed at 3.7265 g. A separate unit test checked action and reaction, the direction of force, support derivatives, 2,048 slices of enclosed volume and 3,077 airflow / rate combinations. The largest discrepancy from the direct support scan was 0.00000128 m. The control recompiled without the study flag reproduces the original CSV byte for byte.

### Independent G103 comparison

The archived WebAssembly state is from ea3e9da. Its bag deployment begins two ticks earlier than the present 62b83e9 control. Combining their transforms failed a vertex check by 0.019 m. Keep the former control separate at 42.60 / 55.32 px on tick 242000. Use freshly generated numeric coordinates for both sides of the following comparison in the actual launch frame. Each level has different vertex density over the raised seams. Averaging the whole vent introduced an axial difference of 0.56 mm. Take the two endpoints of each of the 80 gores at the vent on both levels, requiring agreement to 0.01 mm.

[Fit the camera](../tools/cluster_film.py) to the capsule and three vents. Reserve all 10, 12 and 12 visible outline edges. Compare the first fully open state, then advance by the differences between the film timestamps. This is a sensitivity check. The footage is edited and the relative ages are uncertain. Repeat the last comparison at the old survey tick for continuity.

| Tick | G103 | Mean angle before → after | High median / max before | High after | Low after |
| ---: | --- | --- | --- | --- | --- |
| 241699 | 57 s | 13.58 → 19.20° | 20.72 / 34.47 px | 9.54 / 18.28 px | 9.54 / 18.28 px |
| 241779 | 61 s | 16.51 → 22.11° | 44.40 / 62.85 px | 20.88 / 37.34 px | 20.88 / 37.34 px |
| 241827 | 63.4 s | 17.23 → 21.33° | 46.34 / 59.19 px | 26.21 / 38.50 px | 26.18 / 38.50 px |
| 242000 | 63.4 s | 17.96 → 21.27° | 42.61 / 55.33 px | 26.00 / 45.74 px | 25.92 / 45.74 px |

These are substantial improvements over the control but still exceed the visual targets. The early registration RMS at the four fitted points also worsened from 9.83 to 12.04 px. Recheck with independently measured line lengths, flight loads and a calibrated lens. Ground and orbit clients have not adopted the study.

### Repeat the comparison

The final optional argument creates a new directory of numeric solver geometry. Use a fresh directory on each run.

```sh
python3 tools/quiet.py
cmake --build build/native --target cluster cluster_response cluster_math
build/native/cluster_math
mkdir -p artifacts/verify
cd artifacts/verify
../../build/native/cluster 0 1 sea poses-fresh >fresh.csv 2>fresh.log
../../build/native/cluster_response 0 1 sea poses-limited >limited.csv 2>limited.log
python3 ../../tests/cluster.py fresh.csv fresh.log --baseline
python3 ../../tests/cluster.py limited.csv limited.log
python3 -Werror ../../tools/cluster_film.py poses-fresh poses-limited
```

Repeat the response with `0 2 sea`, `-3 1 sea`, `4 1 sea`, `4 2 sea`, `3 1 sea` and `0 1 inland`, leaving off the geometry folder. Add `--jam 4` or `--jam 3` to the corresponding audit, and `--inland` to the terrain test. The optional `--archive` film test expects the separate older browser survey.

Lightweight source checks used single-worker Clang as above, plus `-DSITARA_CLUSTER_TRIAL=1` on the alternate suspension object. See `artifacts/verify/` under this checkout. Evidence includes `math-results.log`, `photos-compare.log`, `measured-control.log` and `measure-bounds-*.log`. The CSV and corresponding stderr names use prefixes `fresh`, `limited` and `bounds` followed by fault, refinement and route. The added no-fabric guard in the driver avoids sampling an angle before the third bag leaves in the two-jam case. Direct numerical tests passed. Optional CMake target integration, graphical capture, time alignment, complete mission, WebAssembly and performance checks remain open.

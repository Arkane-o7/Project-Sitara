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

# Powered pad departure · M2

27 December 2026. Flight library and command-line validation for the first abort. The user-facing controls and rendered escape sequence still need integration. Use [the previous playable](m2-jettison.md) for the ordinary launch until those checks pass. Keep the [motor and test sources](../research/escape.md) and [mechanical comparison](../research/geometry.md) open with these results.

## Try the flight

After the [usual native build](../README.md), run from the checkout.

```sh
build/native/pad_escape
build/native/escape_run > artifacts/escape.csv
build/native/escape_run --east 0 > artifacts/calm.csv
python3 tests/escape_run.py build/native/escape_run
python3 tests/escape_run.py build/wasm/escape_run.js
```

The trace program seats the crew, checks readiness, counts down, holds at T−7 with the interfaces clear and commands escape. Both clocks appear in the CSV. Age starts at escape ignition, tick counts from the initial pad state. The event log goes to stderr. Supply `--remaining 4.5 --hold 11` to change the decision tick. `--east` is the signed eastward surface setting before directional shear, gusts and decay with height. `--step 2` or `--step 4` refines dynamics without moving the 20 Hz command clock. Use `--drag` and `--density` for dimensionless perturbations. The last row is the first afloat or terminal state.

## What moved

Both boosters, core, cryogenic stage and service module stay on their rotating stations with unspent loads, folded wings, grounded umbilical plug and no ignition. Crew and escape system start at 21,500 kg with the same point velocity they had just before release. Pressure builds on the support, propellant drains, and the reaction falls to zero 8.848 ms after the command. The measuring tick is 0.05 s. The concentrated pitch impulse and growing aerodynamic stability act on a rotating body. No trajectory coordinates are supplied.

| Quantity | Earlier 2018 demonstrator or study | Rehearsal result |
| --- | --- | --- |
| Initial mass | 12.6 t with about 4 t CM | 21.5 t with 5 t CM. High inert case retained |
| Speed at 0.90 s | 70.2 m/s | 56.73 m/s ground relative. Rise 23.75 m from the crew stack reference |
| Maximum altitude | About 3 km | 2690.82 m at 23.95 s |
| Tower release | 20 s, 2907 m, 993 Pa | 20 s, 827.13 Pa before split. CM immediately after split at 2612.73 m, 757.04 Pa |
| Dynamic response | H04 Fig. 12 lateral peak about 8 m/s². Fig. 13 near 160° at 22 s, near zero at 26 s | 4.46 m/s² peak absolute east acceleration, body X peak 2.77. Shield angle 176.67° and 27.12°. Axis and sensor location uncertain |
| Cover | 29.26 s, 2892 m, 964 Pa | 29.30 s, 2556.37 m, 1132.31 Pa, 29.74° shield angle |
| Descent | Drogue 30.56 s, two mains near 52 s | Drogue mortar 30.2 s, three fully open mains by 49.8 s |
| Impact | 263.68 s and about 2.85 km flight range in the postflight account | 228.30 s and 1.51 km horizontal range, 8.765 m/s normal contact |
| Still-air range | Table 1 study 324 to 616 m, nominal 445 m | 394.6 m. Inland contact |

Peak proper load was 7.95 g. The escape store falls from 3950 kg to 764 kg when the pitch, low and four high units have finished. The tower takes its jettison charge and remaining unused high pitch charge away. The 753 kg ejection burn leaves 11 kg. The ordinary flight discards the escape system before burning those other motors. See the [inventory](../missions/gaganyaan/escape.json). Reaction and pressure are solved separately. The event pressure is measured at the still-combined stack and the published frame is the surviving capsule with its own centre and velocity.

### Fit and separation

The exported 34.00 m aft ring cut through folded wings during translation. `artifacts/verify/pad-collar-red.log` shows 39 high-detail hits between 0.20 and 2.10 m travel. Retaining the adapter at the cylindrical seam avoids changing the outer profile. To reproduce the comparison, supply the GLB folder from 5c4c9c1 as the first folder and the current one as the second.

```sh
python3 tools/assets.py --out build/check-collar
python3 tests/escape_section.py artifacts/pass/vehicle-pre-collar build/assets artifacts/escape-geometry/collar.svg
rsvg-convert artifacts/escape-geometry/collar.svg -o artifacts/escape-geometry/collar.png
python3 tests/escape_area.py
```

The section through one folded corner was inspected at +1.00 m. In both resolutions `blender/sweep_escape.py` checks actual triangles at 60 poses spaced by 50 mm, the remaining carrier ring, and the edge-to-axis distances between vertices. The new minimum bore radii are 2.15669 and 2.14744 m. Folded extreme 2.10895 m. Moving the collar leaves 18.28093 and 18.18171 m² projected area. Results in `artifacts/verify/collar-{assets,area,flight,stow}.log`.

The runtime uses a conservative 2.14 m bore, 2.11 m stowed package and a 1.75 m capsule envelope. The relative angle affects both endpoints and the projected rim. The crew stack clears the service module by the 0.35 s sample, the tower clears the capsule by 20.45 s. Conservative minimum radial margins over the overlapping samples were 15.29 and 374.76 mm. Ordinary jettison gave 29.06 mm against the wing envelope. Treat these as game mesh checks, never tolerances for real hardware. The two injected misalignments stop separately with `service-contact` and `fairing-contact`. Zero thrust ends in `escape-no-lift`. The first support test and earlier duplicate pitch marker failed before correction. See `artifacts/verify/{escape-sequence-red,pad-support-red,pad-touch-red,pad-touch}.log`.

### Wind, coast and convergence

`tests/escape_run.py` recomputes radius, speed relative to the rotating Earth, radial speed, dynamic pressure and the local Sentinel-2 shoreline from the public trace and A08 profile. It checks reserve monotonicity, masses, ordering, attitude and timing, then verifies nine cases. The 8 m/s exercise setting reaches E 1496.28 m and N 226.76 m, approximately 570 m beyond the sampled shore. Still air ends 486 m inland. A 3 m/s onshore setting ends 834 m inland. The stronger 11 m/s case remains at sea. A delayed command changes the landing point. Air density factors 0.9 and 1.1 shift peak altitude to 2802.56 and 2602.33 m. Coastal uncertainty remains visible. The exercise ship starts 5.26 km from the pad without an observation of the future contact point.

Doubling and quadrupling integration resolution preserved phases and event order. Maximum component position differences across the 20 Hz stream were below 3.4 mm, maximum speed difference below 0.024 m/s. Near-contact loads remain sensitive to wave phase. Logs in `artifacts/verify/pad-touch-trace.log` and raw samples in `artifacts/pad-sweep/`. Next compare the full recovery, alternative winds, live control and replay. The limits of the experimental wake, tumble, hidden joints and unmeasured pitch motor remain open.

## Regressions

Before the new pack, the high Mac muted return check `python3 tools/desktop.py --demo return --offscreen --size 1280x720 --mute` passed on 84d389f5 with 117 controller states, 383 events (including pause and resume), 3845 independently checked apsides, 45.016355 coast turns and all three transfers. See `artifacts/verify/ue-h13-return.log`. Inspected `handoff.png`, `receivedAll.png` and `report.png` in `artifacts/ue/offscreen/return-30-high-1280x720-proof/`. The night transfer is too dark and the console obscures the boat. The web water checks in `artifacts/water/web/` passed both three- and six-bag cases. Those observations predate this interface change.

Native comparison on 8067935b against 84d389f5 showed identical event and command ticks, no position change to 0.00001 m at orbit, entry, first afloat and recovered, on both short and long flights. This allowed the named start compatibility guard to move to the new digest. Retain the older pilots and recordings. Neither input digest nor stored ticks should be edited to bypass a failed load.

The post-fit build and `ctest --test-dir build/native --output-on-failure -j2` passed 74 cases. The same call under `build/wasm` passed 73. Logs in `artifacts/verify/{build,ctest}-fit-{n,w}.log`. The additional nominal fit check passed both as `build/native/escape` and `node build/wasm/escape.js`. The two pad test stdout logs matched. `blender --background --factory-startup --python-exit-code 1 --python tests/arrays.py -- build/assets build/native/pilot` passed all 845 poses per resolution. The tests use the actual stowed and unfolding leaf transforms. `python3 tools/check_kit.py` passed the brief and fixture.

`python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/pad-full` and the same with `--exercise` and `artifacts/pad-early` matched all commands, bookmarks, frames, stops and events. Compared each pair of `flight.json` files byte for byte. Both ordinary routes recovered the crew. See `artifacts/verify/pad-{early,full}.log`. The test flight introduced here stops at water in the CLI. No claim of crew extraction or interactive client support for the abort at this checkpoint.

`python3 tests/phase_starts.py --pilot build/native/pilot --incompatible artifacts/pass/reference-84d3/recovered.sitara --day artifacts/pad-full --short artifacts/pad-early --output artifacts/pad-starts/native` and the matching WASM call reproduced all seven original starts through the last seat. Last state took 59 work slices in each engine. Logs `artifacts/verify/pad-starts-{native,wasm}.log`. The two 8067 reference pilots are in `artifacts/pass/reference-8067/`.

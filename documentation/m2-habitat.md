# M2 · Power and air through three days

27 December 2026 · Q03, Q06, Q09, Q16, Q19, Q20, Q24, Q37 and Q40

This checkpoint is in the native and WebAssembly **flight core**. It adds dynamics, controls, event edges, a replayable pressure and power failure and the long-coast comparison. Player-facing switches, deploying panel meshes, full pass coordination, physical return, entry and recovery are still in development. The current graphical package runs the preceding [four flights](m1-demonstrations.md). The [research notes](../research/orbit.md) identify public requirements, analogue data and estimates.

## Repeat

Use the project root, C++20, CMake, the configured Emscripten environment and Node. The independent comparison uses Python 3.9, NumPy 2.0.2 and SciPy 1.13.1 here. Local machine was an arm64 M4 Max with 36 GiB, macOS 27.3, Apple Clang 21. The clients both use `gaganyaan.rehearsal.01`, revision 1, seed 271226 and the new [habitat inputs](../missions/gaganyaan/habitat.json).

```sh
cmake -S simulation -B build/orbit -DCMAKE_BUILD_TYPE=Release
cmake --build build/orbit
ctest --test-dir build/orbit --output-on-failure
emcmake cmake -S simulation -B build/orbit-wasm -DCMAKE_BUILD_TYPE=Release
cmake --build build/orbit-wasm
ctest --test-dir build/orbit-wasm --output-on-failure
python3 tests/portable.py --native build/orbit/pilot --wasm build/orbit-wasm/pilot.mjs
python3 tests/habitat.py build/orbit/pilot
python3 tests/habitat.py build/orbit-wasm/pilot.mjs
python3 tests/coast72.py --native build/orbit/pilot --wasm build/orbit-wasm/pilot.mjs --output artifacts/orbit/restore72
build/orbit/coast --sensitivity
```

`tests/habitat.py` launches through the pilot, checks system and command interlocks, takes the scrubber offline, acknowledges and recovers from high carbon dioxide, then cycles the bus, experiment load and radio. Command 21 is a signed single circuit bit. Positive closes, negative opens. Bits 1, 2, 4, 8, 16, 32, 64 and 128 control photovoltaic feed, oxygen regulator, carbon dioxide removal, cooling, radio, experiment, distribution bus and CM battery selection. Command 22 acknowledges current warnings. Only the pilot role can send these to the capsule during orbital operations. The numbers and behavior are **illustrative**.

## What happened

| Check | Evidence in `artifacts/orbit/` and result |
| --- | --- |
| Clean build | **Pass.** 23/23 tests each in `full-orbit.log` and `full-orbit-wasm.log`. Three cross-load and event-edge tests in `parity.log`. Directives for units, bounds, daily loads and source tags rejected malformed data. |
| Electrical recovery | **Fail then pass.** First model conflated the PV output switch with drive power. The panels stayed stowed, so a depleted bus could not restart. Separated the two. Tested isolation of output through a blackout, plus loss of service power before deployment. The latter requires selecting reserve. Recorded draw at 10 s and measured recharge at 60 s. See `habitat.log`, `retry.log` and `recharge.log`. |
| Nominal test orbit | **Pass.** Zero-beta, fixed hinge test with three daily duty cycles, two integration steps. 38.55% full shadow. Temperature 295.985–296.876 K, 8 kg drinking water remaining, bottle inventory 3.442 kg. The difference from total breathed mass includes gas retained in the cabin. Tested saturation, small-disk shadow, dead radio, cooling loss and restoration. |
| Flight data | **Pass.** Actual launch at tick 1200. Deployment begins at 17569, reaches half travel 21 s after upper release and finishes at 18408. Shadow begins at 71010 and ends at 114304. The first certified-orbit sample at 178000 has full battery, 10.6995 kg bottle inventory and 204.16 Pa carbon dioxide. State changes are observable in `habitat`. An unacknowledged alarm limits warp to 1×. Acknowledging it leaves the underlying reading and caution intact. |
| Three days | **Pass.** Started at tick 178000 after qualification and flew a further 5,184,000 fixed ticks. This extends beyond the nominal three days from liftoff to test endurance. During that interval 47 shadow entries, 47 exits and 15 changes to crew rest occurred. Consumption was 7.56 kg oxygen and 18 kg drinking water. End bottle inventory 3.139 kg, drinking water 7.386 kg. No caution. See `restore72/`. |
| Cross-load and seek | **Pass.** At all 433 matched ten-minute samples maximum native–WASM separation was 0.000742 m and 0.000000845 m/s. Same 140 ordered events including the requested warp. Identical tapes. Each accepted the other build's save, sought back ten minutes and reproduced the exact endpoint. `restore72.log`. |
| Orbit convergence | **Pass.** Maximum difference from independent DOP853 at the same 433 samples was 0.15924 m and 0.000181 m/s with 5 m and 0.01 m/s budgets. Same perturbed equations and density table, separate mathematical implementation. Full 20 Hz versus 40 Hz motion integration peaked at 0.000204 m and 0.000000230 m/s. Systems remain at 20 Hz in that check. No warp-based change of step size. |
| Every-tick comparison | **Pass.** Osculating extremes 388873.379–410730.513 m. Charge never below 84.82%. Maximum energy imbalance under 0.000042 J. The refinement run has 139 events because it drives the dynamical model without the player's rate command. `sensitivity.log`. |
| Uncertainty | Halving or doubling upper air density displaced the three-day endpoint by 2191 m and 4383 m. Removing oblateness displaced it by 4841 km. Preserve J2. Use a dispersion study for returns. No claim of agreement with an actual mission. |
| Previous model | **Pass.** Tried `artifacts/package/checks/isolated/offscreen/visit-30-high-1920x1080-proof/final.sitara` in the original pilot and in the updated pilot. The original restored tick 180000. The new one returned SI_INCOMPATIBLE with its session unchanged. Both tests also cover a valid old checksum after certification. Retain the prior game to play old recordings. |

Model digest begins `7f6805c32e45`. The M1 game, digest `9c0182d9f84e`, is archived locally under `artifacts/package/isolated` and has the source tag `playable-m1-flights-01`. The versions use the same recording envelope and different model checksums. Keep recordings separated by model. No save conversion or upgrade is implied.

## Disposition

The resource model and validation are portable. The electronics loads, storage, hinge layout, control responses, duty rotations, homogenous mixing and response thresholds need more flight evidence. Read [limitations](../research/orbit.md). Time acceleration needs short foreground budgets during long restores. Exercise the controls, alarms and back-out path in each renderer. Do not use the previous M1 measurements as performance evidence for this model.

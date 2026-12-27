# M2 · Landing estimate and coastline

27 December 2026 · Input checksum `e3e12957c91643a1187e010af937ac6686f9b3c639d86ad2fbd7b0ad4b12b70d`. Development branch. Focused checks on the Mac CPU. The desktop systems build is unchanged.

## Pilot contract

In the [return exercise](m2-return.md) the planner evaluates a finite burn, release and 120 km entry. It now continues to the surface. At arm, lock, each 20 s refresh after lock and commit, `home.plan.nominalLanding` carries degrees latitude and east longitude, `surface` (land or ocean), a `nearShore` warning, `afterBurn` in seconds from ignition, `toCover` in seconds from interface and `down` in m/s. A missing estimate is null. The timestamp `home.plan.at` matters. The calculation at commit is frozen so it can be compared to the real flight. An estimate does not permit a landing, complete a recovery or prevent a deliberate inland burn.

The [reduced model](../simulation/src/arrival.cpp) starts at the projected interface in the Earth-centred inertial frame. It uses the current atmosphere, wind, J2, Mach drag and ideal lift-up trim. Below 7 km it removes jettisoned mass, carries the remaining cluster as a single mass, and estimates line stretch after 1.4 s for the drogue pair and 1.8 s for mains from pilot command. The delays approximate the measured [baseline exercise](m2-parachutes.md). It evaluates the same reefing functions, using two drogues followed by three mains. Step sizes of 1 and 0.25 s decrease near the surface. The estimate assumes a healthy system. Bank commands, individual canopy inertia, local faults, thermal failure, remaining attitude jet consumption, contact deformation, wave height and ground elevation can change or invalidate it. The flight itself continues to integrate the body and line dynamics separately.

## Chart

The [source and validation record](../research/earth.md) covers A02, A07–09, A26–28 and G19. Made with Natural Earth. Contains modified Copernicus Sentinel data 2026. [Credits](../assets/credits.csv). The checked-in 1,633,818 byte `assets/earth/shore.sit` is the offline simulation input. `tools/shore.py` pins both zip digests, removes the artificial island and duplicate rings, replaces the affected SHAR beach, and indexes oriented polygon runs in meridian strips. The code tests a signed ray and checks adjacent strips near boundaries. It wraps longitude, rejects invalid coordinates and excludes artificial edges at the poles and date line from the proximity test. The build validates the pack digest before embedding and includes it in the model identity. No frame downloads or file access.

## Observations

| Check | Observed |
| --- | --- |
| 23 probes including origin, poles, bad inputs, both pads and a minor island | Passed after the corrections. The unedited map put SLP and FLP in the ocean and the origin on land. |
| Unquantized independent eastward ray, both source layers | 4,860 points, zero disagreements outside intentional edits. |
| Held-out December 2025 Sentinel beach | 81 profiles with 21 m median and 63 m maximum discrepancy. |
| Twelve ignition offsets within one orbit | Six land, six ocean. From each actual entry, half-size steps gave the same class, at most 1,061.97 m and 1.11 s difference from pre-burn prediction. This comparison shares the reduced entry model. |
| Full early flight through the last metre | Tick 180000 ignition. Prediction 18.1733° N, 16.9903° E, actual 18.1750° N, 16.9870° E at 0.82 m. Inland, 389.8 m and 1.80 s difference. Smaller line integration step agreed within 0.003 m. |
| Full short water test with seek | At lock plus 700 s, tick 193041 ignition. Prediction 5.02647° N, 56.38064° E. At tick 245980, three mains, 7.63 m high, 5.023198° N, 56.370201° E. Difference 1,213.90 m and −0.32 s at that height. Seek to burn and go live matched both snapshots. This is an off-target exercise. |

The positional errors measure agreement between models. Real return telemetry remains unavailable. The time comparisons use the stated sample heights above the sphere. No physical hull contact, sea motion, Navy operation or 72-hour return pass is claimed here.

## Reproduction

Checked `python3 tools/quiet.py`. For this checkpoint, lightweight standalone single-worker checks only. Ran `python3 tools/shore.py --cached` and `--embed .local/generated/sitara/shore.inc`, `python3 tools/scenario.py missions/gaganyaan .local/generated/sitara/data.hpp`, `python3 tests/scenario.py` and `python3 tools/check_kit.py`. Used Clang C++20 with contraction disabled and `-Wall -Wextra -Werror -Wpedantic`. Compiled `shore.cpp` with the generated file, linked the focused tests and pilot command harness to current flight sources and existing unchanged low-level math objects. Ran `.local/shore_test`, `python3 tests/shore_reference.py .local/shore_test --site ../../research/local/site`, `.local/mapEstimate`, `.local/canopies`, `python3 tests/return_profile.py --native .local/command_check --case profile --restore` and `python3 tests/water_return.py --native .local/command_check`.

In a fresh tree the standard simulation build is offline. To reproduce external data comparisons, fetch the pinned Natural Earth archives with `python3 tools/shore.py --rebuild` and the local imagery with `python3 tools/site_data.py --compare`. Run `python3 tests/shore_reference.py build/native/shore_test`. A cached regeneration should give SHA-256 `1e31c2f12db4e913c2916b7099b02d979b00d07af0f6a5def6d75afbcf85ef48`. The [authoring recipe](../tools/shore.py) rejects a changed digest.

Deferred during quiet hours. Build matching native and WASM pilots, run `ctest --test-dir build/native -R 'recovery_surface|return_corridor|parachute_sequence|return_api|water_preview' --output-on-failure` and `python3 tests/water_return.py --native build/native/pilot --wasm build/wasm/pilot.mjs`. Check new controls and rendered results once connected. No client or normal build tested here.

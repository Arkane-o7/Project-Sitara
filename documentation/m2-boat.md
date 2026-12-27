# M2 · Search and approach

27 December 2026 · `9b5e9fa67a0ebd7d2e2cbf94927ffa342128706751bae8f7bb5865ba5daadc24`. Focused native checks. [Sources and limits](../research/recovery.md) · [exercise pack](../missions/gaganyaan/recovery.json) · [ship reports](m2-beacon.md).

## Operator

Use `python3 tests/boat.py --native build/native/pilot --restore` after rebuilding. The [exercise](../tests/boat.py) reserves the local ship before countdown. Use action 11 from the current role to select desk 7 after orbit certification. A change back to pilot 1 leaves the crew following the last order. Commands below use vessel target 6. The desk is a command interface until client verification.

| Actor | Action | Value |
| --- | --- | --- |
| 7 | `SI_RECOVER` 41 | 1 launch or follow incoming reports, 2 approach a frozen fix, 3 hold the present position, 4 recall |
| 5 | `SI_DELAY` 42 | Instructor adds 1–1,200 whole seconds to the normal 24 s lead before the first launch |
| 7 | `SI_HELM` 43 | Set manual course over ground, degrees clockwise from true north, [0, 360) |
| 7 | `SI_BOAT_SPEED` 44 | Set the speed limit from 0 to 9.5 m/s. Zero commands a stop against current. |

The ship's origin is its north-facing stern gate. Its hull extends south. The response craft leaves a berth 14 m north of the gate when an operator assigns a reachable report. The exercise boundary is 14 km. Route guidance checks a padded rectangle around the ship. A manually steered craft can strike it or the capsule. The exercise then ends with an explicit cause. Heading change, speed and pressure on the water remain bounded by the boat model.

Reports come from the [receiver](../simulation/src/beacon.cpp). [Guidance](../simulation/src/search.cpp) has no access to the capsule state. It runs an expanding square after reaching an old or predicted fix. A close sighting enables final approach on the ship side. Daylight, swell and ray clearance condition that sighting. The latest coordinates have bounded error. Drift is estimated by filtering successive observations. A local sighting expires after 2.5 seconds. The observer can see the full simulation. An operator should use only the boat instruments and the desk reports. Acquisition and manual helm restore real-time control. Four seconds of stable upright float, relative speed under 1.1 m/s and observed range 6.4–12.6 m allow a handover. Loss of stability withdraws readiness.

[Motion](../simulation/src/boat.cpp) integrates horizontal momentum with capped vector drive, quadratic longitudinal and transverse resistance, heading rate and turn acceleration limits. The hull sees the oscillatory flow. The steering controller compensates the mean current. Position follows a spherical surface. Heave and normal follow the wave sample directly. Work is positive propulsive work relative to local water, excluding idle power and losses. Fuel, planing transitions, added mass, dynamic trim, support ship roll and personnel load shifts are uncalibrated or absent.

## Evidence

The quiet-hours check used the current sources with local chart objects and unchanged low-level code. Run `ctest --test-dir build/native -R 'vessel_search|recovery_desk' --output-on-failure` after the regular build. Add `--wasm build/wasm/pilot.mjs` to the Python command for cross-engine checks.

- [C++ checks](../simulation/tests/boat.cpp) in `.local/localBoat`. With quadratic surge resistance and constant effort the independent solution is v = √(T/k) tanh(t√(Tk)/m). At two seconds it gave 4.13594 m/s and 4.18079 m. The 20 Hz result was 4.13915 m/s and 4.18295 m. Halving the step reduced both errors. Confirmed turn around the full ship, thrust limit, unit heading, speed and travel bounds, identical thrust for twelve seconds with an unseen CM displaced 225 m, and a controlled 79 m optical test with 299 visible and 101 obstructed observations in 400. This last count is for a synthetic geometry and sea phase.
- `python3 tests/boat.py --native .local/command_check --restore --case CASE` passed individually for `approach`, `detour`, `return_to_ship`, `search`, `failures`, `rough`, `delay` and `guards`. First fix after 155 s, ready after 184.35 s, delayed ready after 305.20 s. A manual detour initially left the boat following a fixed waypoint 14 m away. Short rotating arc targets restored stand-off without crossing the capsule. Saved approach, late radio after a blind search, command interlocks, stable handover, blocked rough-water transfer and a branch before vessel collision passed.
- `python3 tests/scenario.py` passed. Updating drag made 16 m/s attainable at full effort. Test impossible speed order and deficient effort separately.
- Pending full native, WASM, engine, visual and auditory verification. One response craft, estimated controller constants and a provisional stationary ship. Swimmers, buoy, towing and transfer to shelter remain separate work.

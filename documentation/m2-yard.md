# Review · Lifts, rollout and supply

> This records the first implementation. [Ground 3](m2-carrier.md) now has 17 checks including the unloading and withdrawal of the transporter. Rebuild both pilots together. Historical timings and save IDs below refer to ground 1.

27 December 2026 · M2 · Q03–06, Q09, Q10, Q16, Q19, Q24, Q34, Q36, Q37, Q39, Q40 · feature/pad-readiness · gaganyaan.rehearsal.01 · ground 1 · model 98cdf48c · seed 271226

The launch team can now receive a vehicle built and loaded in the shared simulation. The default pad shortcut remains available. This checkpoint covers the simulation and command interface only. Desktop and browser scene integration, playthroughs, sound and performance measurements are pending under YARD-01.

## Run the tests

From this checkout, build both [pilot targets](../README.md) with the Emscripten environment available. Tested on macOS 27, arm64, M4 Max with 36 GB unified memory, Apple Clang 21, CMake 4.2, Emscripten 7.0.5 and Node 22. No GPU requirement for these checks.

```sh
python3 tools/quiet.py
python3 tools/check_kit.py
python3 tests/scenario.py
cmake --build build/native --parallel 4
cmake --build build/wasm --parallel 4
ctest --test-dir build/native --output-on-failure -j3
ctest --test-dir build/wasm --output-on-failure -j3
python3 tests/yard.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/readiness/continuous --full
```

`build/native/pilot` reads ordinary lines on stdin. Send `cmd 0 1 1 3 49 0` at the start to enter the high bay as ground engineer. Send `cmd 0 2 3 3 49 1` to check the first load, `cmd 0 3 3 3 49 2` to start, then `advance 2350 3` for the halfway point. Read the `yard` object, pending parts and vehicle mass. Use increasing sequence numbers and the actual current tick on subsequent commands. The [API](../simulation/include/sitara/api.h) lists the orders. The [automated operator](../tests/yard.py) exercises all 16 checks, ordinary boarding, countdown and the long mission.

## Ground state

1. HS.1 is seated. The other booster, empty LC, empty CY, coupled SM/CM and ES are suspended in turn. The crane moves through a quintic final approach with zero endpoint speed and acceleration. The mass used at the hook is the mass added on attachment. Unplaced hardware has no free-flight coordinates or release event. Its catalog entry remains addressable.
2. Clear seven gate openings, jack the pedestal onto the transporter, back out, brake, change tracks at rest, pull forward and anchor. SI_WORKS 3 commands a physical brake or pauses an actuator. The world clock continues. SI_PAUSE freezes the clock separately. The moving restraint follows [rail.cpp](../simulation/src/rail.cpp) in the spinning Earth frame with rail velocity, angular rate and jack velocity. The yard uses a kinematic drive with a bounded acceleration and the stopping distance recalculated at every tick. It does not model traction limits, coupler compliance or wheel slip.
3. Connect services, pump the core, condition the cryogenic path, fill CY and audit the mass before handing back to the pilot. Main supply stops during a hold. A small illustrative upper-stage vapour loss continues while stores remain. During the final check, connected maintenance supply replaces the loss. The ledger ends at handoff. Subsequent pad time retains the existing full, serviced initial condition. Separate fluid circuits and a thermal model remain open.
4. Each step needs review and release. Delegation follows the same checks for the remainder of one segment. The user can take over, stop and resume. The quarter, half and full settings change manual actuator rate, drive ceiling or pump rate. Rate limits near structures and stops still apply. Accelerating the clock changes how quickly simulation ticks are consumed. Every physical tick remains 50 ms.

See [transport evidence, discrepancies and rights](../research/pad.md) for the chosen track and building. In particular the game condenses the approach strokes, reverses 80 m beyond an inferred junction and uses illustrative drive and loading times. No operational procedure or flight prediction is implied.

## Results

| Check | Observed | Evidence under artifacts |
| --- | --- | --- |
| Independent alignment | 57 and 55 profiles, 2.09 and 9.70 m median offsets, 12.35 and 17.19 m roof residual | verify/yard-survey.log, readiness/z20260519.png and z20251215.png |
| Numerical route | Worst tangent residual 8.34 × 10⁻⁸ or less. The two passes over the tail coincide. | verify/yard-real.log and yard-wasm.log |
| Inhibits | Rejected early boarding, late entry, duplicate reviews, wrong roles, paused orders, unreviewed action, invalid geometry and speed choices | tests/scenario.py, simulation/tests/readiness.cpp, tests/yard.py |
| Manual feed | 20 s on quarter feed gives 5 s of full-speed actuator motion. Half pumping halves gross input. Peak rail acceleration 0.003 m/s². | verify/yard-native.log, yard-web.log |
| Manual versus delegated | Both 29,350.50 s to handoff, matching attitude, stores, ECI state, masses, arm positions and 16 approvals and releases | verify/yard-cont.log |
| Response to brakes | At 0.025 m/s and 4.3958 m, forecast 0.1042 m to rest. Stopped at 4.5000 m after 167 ticks. Full stop at 500.304 m before the changeover. Anchored at 2,008.721 m. | readiness/continuous/native/flight.json |
| Mass and timing after holds | 498,000 kg before loading. 142,022.3604 kg supplied minus 22.3604 kg vented. 640,000 kg at handoff after 29,550.70 s. No crew consumption before boarding. | Same trace, tick 591014 |
| Continuous flight | Launch tick 592215, orbit 767607, water 5697235 at 70.903 h MET. Solar elevation +51.88° by an independent approximation. Initial forecast miss 1,400.6 m and +1.09 s. Recovered three crew at tick 5745728. | readiness/continuous/{native,wasm}/flight.json |
| Replay | Both builds agree exactly on 33 accepted inputs, 432 events, 477 observations and seven named saves. All 20 tested critical transitions at 1×. Restored while braking, while venting and after handoff. All three reached the same orbit. | verify/yard-cont.log and saved .sitara files beside each flight |
| Retained flights | All 16 previous bookmarks and 381 + 154 + 119 events reproduced, allowing only the expected change to the model ID. Tested all eight phase starts to the last seat. Older models ca8b66ed and 3688a2e4 rejected without adoption. | verify/yard-previous.log, yard-start-native.log and yard-start-wasm.log |
| Test suites | Native 78/78 in 36.24 s and WASM 77/77 in 46.93 s | verify/yard-tests-native.log and yard-tests-wasm.log |

Before implementation the new integration test had no readiness state or actions. The first trial also allowed late entrance, which could replace an active vehicle at the wrong position. A regression test now requires tick zero. The initial named-start check refused the changed model. Replayed the ordinary flights with their recorded commands and matched physical states and events before updating the named-start guard. Preserved earlier readers and a sample save in `artifacts/pass/reference-ca8b`.

To reproduce the reference flights, use the [mission test](../tests/mission.py) with both pilot paths and `--restore orbit entry afloat recovered --output artifacts/readiness/full`. Repeat with `--exercise --output artifacts/readiness/early`. Run `python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/readiness/escape`. For each executable run `python3 tests/phase_starts.py --pilot PATH --day artifacts/readiness/full --short artifacts/readiness/early --escape artifacts/readiness/escape`. The old-model checks use `--incompatible` with the two retained examples.

## Next physical checks

Keep ordinary starts intact. Compare actual imported rail positions with the shared trajectory. Split the pedestal from the fixed apron. Replace the 660 mm placeholder gauge with two 750 mm tracks. Measure wheel contact in curves, lift and gate clearances, service arms and support transfers in both levels of detail. Compare the building and track junction with R01 and R12. Review the cockpit, close ground views and upper-stage loading in both clients. Windows and modest hardware are still untested.

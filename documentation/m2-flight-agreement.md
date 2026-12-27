# M2 · Flight agreement through recovery

27 December 2026, M4 Max. Data and integrator identifier `900e8c69`, nominal rehearsal only. The standalone C++ pilot and the actual WebAssembly pilot in a Node worker drive [one continuous timeline](../tests/mission.py). This test does not run the rendered game.

## What changed

A step-size study of the [return](m2-return.md) caught 0.4897434 m between the original and half-step entry positions. Leading-edge inertia biased the attitude during sustained thrust. In the early burn probe, the first different pulse was at tick 181705 and 206 pulse intervals differed before entry. The control rate stays 20 Hz. In each powered orbital or re-entry substep, use the propellant at its midpoint for inertial and gyroscopic terms while keeping the commanded pulse and thrust mass integral. Now [the check](../simulation/tests/return.cpp) requires the same main cutoff, separation and entry ticks, the same jet expenditure within 10⁻⁸ kg and below 1 mm and 10⁻⁶ m/s at entry.

| Substeps per control tick | Difference at 120 km, m | Difference, m/s |
| ---: | ---: | ---: |
| 2 | 0.00003640 | 0.0000000467 |
| 4 | 0.00004581 | 0.0000000589 |
| 8 | 0.00004767 | 0.0000000613 |

Despite the improvement, native and WASM still differed after three days. At entry, one coordinate differed by 0.315 mm, with 2.2 µJ difference in the energy balance. Small changes to hull contact grew underwater. The pilot now uses one [binary64 math subset](../simulation/vendor/musl/README.md) and disables contraction. Compare the complete states and events for equality after applying the existing tolerances. This is a reproducibility result on the tested pair. It cannot establish the fidelity of the atmosphere, jets or water model.

Checked instrumented standalone WASM programs after failures in parachute, window and return tests. A drop test exhausted the default 65,536 B stack before it could arm a burn. An explicit 262,144 B stack with stack-pointer bounds checking fixed the fault in the paired drop runs. The pointing test now launches the same Node worker as other WASM tests.

## The flight

| Stop | Tick | Elapsed hours | Mass, kg | Active battery | Events |
| --- | ---: | ---: | ---: | ---: | ---: |
| First certified orbit | 176437 | 2.43385 | 7938.655 | 100% | 35 |
| Entry interface | 5087969 | 70.64957 | 4999.900 | 97.84% | 278 |
| Water contact | 5106139 | 70.90193 | 4700.547 | 87.21% | 329 |
| Last crew received | 5148587 | 71.49149 | 4483.525 | 61.63% | 381 |

There were 28 accepted commands, including scheduling the burn, a ground request, crew readback, observation and recovery orders. Readback reached the ground on tick 195538. The burn began at 5053356 and ended at 5062941. The module separated at 5084273. The cover fired at 5100179, 795.30 s later. This remains 145.30 s longer than [ISRO's 650 s demonstration](https://www.isro.gov.in/System_Demonstration_Model_test.html). See [entry evidence](../research/return.md) for configuration and comparison limits. No imposed burn or re-entry duration.

The first forecast differed from the simulated strike by 761.56 m and +0.494 s. The last forecast differed by 554.1 m and +0.542 s. The capsule met water at 14.63734° N, 72.03869° E in darkness. Two independent Sun calculations near the forecast give −31.58° and −31.47° elevation. The recovery vessel received a radio location at 5106208. Stability at 5106267 preceded full inflation at 5106279 by 0.60 s. Check stability and valve timing independently, retaining the opposite order in the shorter exercise. The stern handoff happened at 5138638 and the well drained at 5146951. Crew arrived in the order 2, 1, 3.

The initial run produced 445 observations, 20 specified critical transitions at 1× and byte-identical `flight.json` files. SHA-256 `2f4e64ecd988019fa1f21033d04698ad2aeb8e88c936e250492054de0938d548`. Both pilots replayed orbit, entry and afloat and returned live. Four separate fresh loads on each pilot matched the complete remaining flight, final save and prior event history. Each save is a command recording. A late load still recomputes earlier flight.

### Boundary probes

Probed the new path directly before changing expected ticks. Held the exercise controls fixed. Bank −60° gave 7000.920 m at 224694 and 6993.553 m at 224695. On the inland path the 400 m and 90 m approach limits engaged at ticks 230992 and 231687, with 399.736 and 89.993 m clearance. The hull struck land on 231887. In the separate sea exercise the boat came alongside at 249687. Stern alignment and handoff moved to 270522 and 272951. Winch entry, alignment, weight transfer and dry deck moved to 275254, 276460, 278306 and 281756 respectively. Keep the checks immediately before and after edges. The historical development numbers in [the first exercise](m2-throughflight.md) belong to `09905b60`. Its recordings cannot be resumed on this integrator.

## Reproduction

From the repository root with the Emscripten environment active and [inputs available](../README.md), first run `python3 tools/quiet.py`.

```sh
cmake -S simulation -B build/native -DCMAKE_BUILD_TYPE=Release
cmake --build build/native -j 5
emcmake cmake -S simulation -B build/wasm -DCMAKE_BUILD_TYPE=Release
cmake --build build/wasm -j 4
ctest --test-dir build/native -j 3 --output-on-failure
ctest --test-dir build/wasm -j 3 --output-on-failure
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/bounded-flight
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --exercise --restore orbit entry afloat recovered --output artifacts/validated-short
python3 tests/homeward.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore --output artifacts/homeward
python3 tests/return_desk.py --native build/native/pilot --wasm build/wasm/pilot.mjs
```

## Checks and limits

Both release pilots produced identical complete files again with the bounds checks active, including all eight fresh loads. `artifacts/verified-flight` is the first run with the shared math and `artifacts/bounded-flight` the checked repeat. `artifacts/validated-short` ended on tick 282488 with 154 events, 21 commands, 205 observations, 20 critical events at normal speed and the same four fresh loads on both pilots. The short strike at 5.02109° N 56.37501° E is an exercise with a locally staged vessel. Independent plan, water and deck desk commands matched. The separate no-duty run in `artifacts/homeward` splashed on tick 5106143 with a 970.2 m final miss. Fresh afloat loads matched. Neither the forecast accuracy nor the two solar calculations measures real flight error.

Native 67/67 including the standalone panel grid check in the interface work in progress, WASM 66/66. Logs in `artifacts/verify/ctest-{native,wasm}.log`, `bounded.log`, `short.log`, `return-desk.log` and `homeward.log`. Diagnostics in `complete.log`, `complete-mid.log` and `stack.log`. The [grid test](../tests/return_panel.cpp) checks 12 size and aspect combinations. These checks do not prove the rendered return controls, flight views, input hardware or loading speed. The scripted offscreen Unreal attitude test reached 134 states and 65 events at 1280×720. Inspected `day.png` and `night.png` under `artifacts/ue/offscreen/attitude-30-high-1280x720-proof`. Daylight sampling starts as the Sun passes +10°. The coastline at 7.80° N 49.40° E has conspicuous steps and needs attention. The other hardware targets remain open.

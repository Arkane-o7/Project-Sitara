# Pad escape · from the launch hold to the last seat

27 December 2026 · Development clients, Mac and browser. These results describe `8067935b` at `playable-m2-pad-escape-01`. See [the updated grid model and flight times](m2-grids.md) for the current rehearsal. A nominal exercise. See the [physical model](m2-pad-escape.md), [evidence](../research/escape.md) and [source limits](../research/geometry.md).

## Fly it

From the Earth screen, P, 8, Enter. The preparation runs five real commands, including a wind selection and a count hold at T−7 s. Open N, read the ground connections and wind east, press Enter once to arm the decision and again to fire. Close N for the exterior. The launcher stays behind. The tower carries the occupied capsule until separation. Watch the shield turn to face the air. Request 3 for fast time between events. Open N after splashdown and switch to the recovery team. Follow the range, boat, tow, well and crew instructions. Review the flight log with F6 on Mac or Flight log in the browser.

The rehearsal selects an estimated offshore wind, not a forecast. The pilot can also order escape during an ordinary unheld count in the short interval after the arm and umbilical clear and before ignition. In the onshore control the same decision reaches land at T+201.10 s and ends the flight. No recovery target is created. A save made at the hold still permits a normal launch.

## What the check exercises

- [Command test](../tests/abort.py) drives pilot and director authority, target types, readiness, pause, timing of the decision, rejected repeats, rescue handover and a failed inland approach. The director requires a working link. The pilot can act locally. Instructor weather selection is separate from the irreversible command.
- At tick 1060 the count pauses at T−7 s. External power has gone. The capsule still uses its service section. A protected order makes two distinct reloadable saves **at that same tick**, with a 21,500 kg pair on internal battery after ignition. Ordinary time seek applies all commands at the selected tick.
- The [desktop](../tests/desktop_escape.py) program opens the picker, presses the keys, checks the first confirmation and actually fires. The later orders use the regular command dispatcher at prescribed ticks. Its comparison reconstructs each client's state and event stream with the native pilot. The [browser test](../web/test/escape.mjs) uses the visible controls and compares against the continuous flight. These are accelerated checks of a live simulation. They do not measure user reaction time or frame rate.
- A missing service disconnect left one stale ground sample at full release. The habitat now drops the link on the same tick. The initial effect system used elapsed flight time even with both boosters restrained. A [regression](../simulation/tests/plume.cpp) reproduced steam at their feet on escape. Both clients now pass the restraint state. The vent may continue, the water and deflection sequence stays off.

## Repeat

Use the [build steps](../README.md), matching motor data and current authored geometry. Check quiet hours and the storage budget first. The desktop examples require the local Mac development environment.

```sh
python3 tools/quiet.py
cmake --build build/native -j3
cmake --build build/wasm -j3
ctest -j2 --test-dir build/native --output-on-failure
ctest -j2 --test-dir build/wasm --output-on-failure
python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/escape-pair
cmp artifacts/escape-pair/{native,wasm}/flight.json
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/api-full
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/api-early --exercise
for target in native wasm; do
  pilot=build/native/pilot
  if [ "$target" = wasm ]; then pilot=build/wasm/pilot.mjs; fi
  python3 tests/phase_starts.py --pilot "$pilot" --day artifacts/api-full --short artifacts/api-early --escape artifacts/escape-pair --output artifacts/api-starts/$target
done
node --experimental-strip-types web/test/return-controls.mjs artifacts/api-full/native/flight.json
python3 tools/desktop_data.py
python3 tests/desktop_data.py
python3 tools/desktop.py --build
python3 tools/desktop.py --escape-test --mute --offscreen --size 1280x720
python3 tools/desktop.py --escape-test --mute --offscreen --low --size 1024x576
```

With the matching web data built and the site served on port 4175, run from `web/`.

```sh
BASE=http://127.0.0.1:4175 ART=../artifacts/escape/web node test/escape.mjs
SAVED=../artifacts/api-early/native/orbit.sitara REF=../artifacts/api-starts/native BASE=http://127.0.0.1:4175 ART=../artifacts/starts/web node test/starts.mjs
```

## Findings

The final suites passed 75/75 native and 74/74 WASM after the plume fix. See local `artifacts/verify/fx-ctest-{native,wasm}.log` and `escape-portable.log`. The kit and return-control checks also passed. The missing command and stale power failures are recorded in `pad-controls-red.jsonl` and `crew-line-red.log`. `plume-esc-red.log` records the original false steam failure. These files are under `artifacts/verify/`.

Both command clients produced identical flight files for the drill. 21 accepted commands, 121 events, 16 guarded transitions at 1×. Splashdown at tick 5626, receipt of all three crew at tick 87844 (MET 01:12:19.20). Four fresh processes per client resumed during fin deployment, split, flotation and completed recovery. All remaining actions and receipts matched. Both pilots also resumed the full-length and early flights at orbit, entry, flotation and the final report. Eight phase cards lead to states checked against the corresponding continuous routes. The eighth is compared with its own held history, before fire.

Browser runs covered Chrome WebGPU 1280×720, WebGL 2 Low 1024×576 and touch emulation at 393×852 and 320×568. Inspect `artifacts/escape/web/`, particularly `gpu-open.png` beside `artifacts/pass/escape-old/web/gpu-open.png`. These are local captures. They are excluded from source control.

The High Mac regression `python3 tools/desktop.py --title-test --mute --offscreen --size 1280x720` also passed after adding the eighth choice. See `artifacts/verify/ue-title-8.log`.

Mac development runs passed on High at 1280×720 and Low at 1024×576. In each run all 35 in-flight states and the complete event stream matched. Inspect the 38 frames per run under `artifacts/ue/offscreen/escape` and `escape-low-1024x576`. Frame 05 is the confirm decision, 09 departure, 15 release, 27 the stern and 37 the report. Look at 13 and 15 together for the dark silhouette. The [phase chooser test](../web/test/starts.mjs) exercised all cards on WebGPU, 5/7/8 on WebGL, 3/5 and 6/8 on the two portrait profiles and 1 at 667×375. Cancelling a long load preserved the earlier manual recording.

This checkpoint covers the controls, telemetry and flight history. The folded model has yet to follow actual fin position. Escape exhaust, the pitch motor, audio placement, shadow visibility and clearance in motion require further checks. This drill neither simulates every in-flight abort mode nor validates the real vehicle's performance. Physical controllers, physical phones, Windows and a rebuilt standalone archive remain untested here.

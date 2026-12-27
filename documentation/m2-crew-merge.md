# Recovery crew in the registered rehearsal

27 December 2026 · M2 · [Camera and route](m2-registration.md) · [Garments and scale](m2-transfer.md) · [Analogue references](../research/recovery.md)

The recovery changes from `32b6f76` and the pad changes from `2bd27fc` now run together. The Unreal STRM 3 reader uses vertex colours and the existing fabric shader for the sewn panels. The lookup still distinguishes the vehicle, solar joint, movable grid and cover layers. No change to the physical revision `ca8b66ed`. Run `python3 tools/desktop.py --mute` or open the corresponding browser preview. Use P, 7, Enter, N for the open helmets and receiving deck. P, 8 opens the separate escape rehearsal.

## Build and repeat

```sh
python3 tools/quiet.py
python3 tools/assets.py
python3 tools/desktop.py --build
python3 tools/desktop_data.py
python3 tests/desktop_data.py
python3 tests/crew_fit.py
python3 tests/deck_fit.py
python3 tests/recovery_scene.py build/native/pilot
python3 tests/recovery_scene.py build/wasm/pilot.mjs
python3 tools/web_data.py
npm --prefix web run build
```

- The original sweep failed before finding a deck because its sample list still used the previous approach. The new sweep takes the opening, ready and first seat ticks from the actual scene script. It checks the 500 tick spacing, each tick of all six passenger orders, both meshes, the final recovered state and all prior tolerances. It found no rack penetrations. Nearest passenger vertices were 20.56 mm apart in the tightest sample. These checks depend on tessellation. They cannot certify continuous clearance.
- The packet test verified 527 and 431 recovery sections respectively, both with 40 sockets. Both pilots verified all 45 recovery states. Compare `artifacts/verify/combine-{glb,build,pack,check,passenger,dock,tests,tests-wasm}.log`. The first failed sweep is `combine-crew.log`.
- Run `python3 tools/desktop.py --mute --offscreen` with one of `--rescue-test`, `--escape-test`, `--probe` and `--title-test`. Repeat with `--low --size 1024x576`. Review `artifacts/ue/offscreen/rescue*/rescue-44.png` and `title*/title-69.png`. The recovery pass compares 45 views on each tier. The escape pass compares 35 live states, 119 events and three transfers. Title tests include the separate manual recording and all seven ordinary start selections.
- Use the browser setup in [registration](m2-registration.md) and run rescue, escape, cross-runtime and starts with ART set to `../artifacts/combine/<name>`. For starts use REF `../artifacts/rail/starts/native` and SAVED `../artifacts/rail/early/native/orbit.sitara`. Five browser layouts covered the eight starts and protected the saved recording. Run `python3 tests/parity.py --wasm artifacts/combine/cross-runtime/{high,low}.json artifacts/ue/offscreen/{high,low}/probe.log` for the 16 states, 34 events and 93 positions per renderer and setting. Largest discrepancy from the pilot was below 0.000009 m.

## Visual review

Compare the original visor in the pre-merge daylight view with the current suit front, side and three-person wide views at tick 283650. Open faces, fabric folds, dark blue pressure hardware, glove bands and the orange carriage are visible. The two attendants share a posture. The crew keep a fixed expression and the hands have no grasp interaction. The daylight receiving scene reads better than the night deck. In the completed mission, the open log still covers the left astronaut on both renderers. Preserve access to all readings and move the result away from the faces. The suits remain training analogues. No new flight-suit identification is implied by this integration. Performance on physical low-end hardware and a refreshed archive are still open.

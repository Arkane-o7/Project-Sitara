# M2 · Starting from a flight phase

27 December 2026. Gaganyaan rehearsal `8067935b`. Development clients. On Earth press P or choose **Choose phase**, then select by number, arrow or pointer. Press Enter or the start button. Escape cancels a pending load. These start separate rehearsals. A suspended flight in Unreal needs a second confirmation to be replaced. The saved recording stays separate.

| Key | Start | Prior operation | Range tick | Crew role | Events |
| ---: | --- | --- | ---: | --- | ---: |
| 1 | First orbit | Flight through orbital verification | 176437 | Pilot | 35 |
| 2 | Atmospheric entry | Day three after the radio, Earth observation, timed return and module separation | 5087969 | Pilot | 278 |
| 3 | Night splashdown | First water contact and cutaway | 5106140 | Pilot | 329 |
| 4 | Stern handoff | Crew still aboard the capsule, before the winch order | 5138335 | Recovery | 350 |
| 5 | Parachute descent | Short exercise, five seconds before protective cover deployment | 239935 | Pilot | 57 |
| 6 | Daylight splashdown | Early manual burn and a practice ship nearby | 245999 | Pilot | 102 |
| 7 | Recovery report | Last crew receipt in the day-three scenario | 5148296 | Recovery | 381 |
| 8 | [Pad escape](m2-escape-controls.md) | Offshore wind, arm and umbilical clear, count held at T−7 | 1060 | Pilot | 9 |

Range time starts at T−60 s, with 20 ticks per second. Start 1 opens with the prior 1,000× request still active. Choose 1 for real time once in flight. Start 4 opens the stern transfer controls. Start 7 preserves all earlier events and access to F6 and F8. The nominal and early splashdown locations see different Sun elevations of −31.58° and +19.42° in this model, calculated from the unit position and Sun vector in the two flight outputs. Keep the two configurations distinct for visual review.

## How loading works

The [input programs](../simulation/src/starts.cpp) specify human and training orders. The [loader](../simulation/src/loader.cpp) integrates from tick zero in a separate session. It rechecks every command and the expected model, event, phase and role. The model checksum deliberately pins this set of orders to the tested data. If the physical model changes, rerun all three flights, examine the new boundaries and update the program before re-enabling it. No view sets the body's position, fuel, canopy state, mission success or a different clock rate. The times listed are **results of simulation**. They describe this rehearsal only.

On Unreal's title screen the worker runs 2,048 ticks per slice. The frame thread owns the existing game and can request cancellation. The browser uses the pilot worker and its normal serialized requests. Its progress indicator reports simulated ticks, so the last part can take longer than an equal part of orbital coast. Both also use the loader for Resume from the opening screen. The desktop in-flight file list and distant replay seeks still rebuild synchronously. Long recordings are portable command histories, without an on-disk cache of physical state. These starts do not recover the player's own unsaved changes.

## Reproduce

Build the native pilot and WASM as in [README](../README.md). Use the Emscripten environment including a supported Python. Running just CMake with the system Python 3.9 failed the compiler version check. Sourcing `emsdk_env.sh` restored the original toolchain. From the source root, create independent reference runs and compare both variants. The two outputs are local test fixtures only.

```sh
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --output artifacts/bounded-flight
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --exercise --output artifacts/validated-short
python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/escape-pair
python3 tests/phase_starts.py --pilot build/native/pilot --output artifacts/starter/native
python3 tests/phase_starts.py --pilot build/wasm/pilot.mjs --output artifacts/starter/wasm
python3 tools/desktop.py --build
python3 tools/desktop.py --title-test --offscreen --mute --size 1280x720
python3 tools/desktop.py --title-test --offscreen --mute --size 1024x576 --low
```

After refreshing the web data and building the preview on port 4175, run the browser checks from `web/`.

```sh
export BASE=http://127.0.0.1:4175
node test/title.mjs
node test/starts.mjs
ART=../artifacts/return/web ONLY=gl,small,final,touch node test/return.mjs
```

## Results for the original seven cards · `900e8c69`

See the [current eight-card verification](m2-escape-controls.md) for the tested ticks above.

- [Pilot checks](../tests/phase_starts.py) failed on the prior executable. Both new pilots matched all seven full starting states, events and command prefixes. Applying the rest of each route matched the uninterrupted final state, save bytes and entire event list. Covered lock during preparation, rejected premature adoption, invalid ID, damaged input, preserving the live game and reloading a training save. Native measured 0.25–8.78 s to prepare and WASM in Node measured 0.30–11.98 s with concurrent jobs on M4 Max. In a separate single run the earlier synchronous native entry restore took 5.11 s. These measurements indicate workload, not a throughput comparison. Never count loading time as simulated coast.
- Full suites passed 67 native and 66 WASM. Repeated the expanded session test separately in both after adding loader lifetime, source buffer, zero-tick, short-budget, pending inputs and maximum-budget checks. Added a small return-panel test covering rounded negative zero at the fixture. The earlier −0.00 m string was misleading.
- [Unreal controller](../tests/desktop_title.py) passed at both quality levels. Each run has 70 captures, including the protected suspended game, cancellation mid-load and all seven starts. The test compares the full state and event history and verifies the sole independent manual recording. Reviewed the home and choice screens, confirmation, progress, entry, two water views and recovery. See local `artifacts/ue/offscreen/title/` and `title-low-1024x576/`, frames 35–40 for navigation and 45, 49, 53, 57, 61, 65 and 69 for arrivals.
- [Chrome](../web/test/starts.mjs) compared all seven on WebGPU 1280×720, starts 5 and 7 on WebGL 2 Low at 1024×576, 3 and 5 at portrait 393×852, 6 at 320×568 and 1 at 667×375. Each viewport checked loading cancellation, recording preservation, the selection dialog, focus and tap areas. Initial sightlines and progress under `artifacts/starts/web/`. Checked opening, about, reduced motion and resume across seven layouts and reran the four [return](m2-return-interface.md) file loads. The native HTTP bridge, a physical gamepad, touch hardware and installed standalone revision remain untested here.
- Kept before views in `artifacts/before-descent/`. The daylight capsule is visible against empty sky at water contact. Night treatment still differs and the sea and chutes are missing. This checkpoint establishes a launch point for inspecting those defects. A first abort, user-flight recovery checkpoints and the earlier readiness phases remain outstanding.

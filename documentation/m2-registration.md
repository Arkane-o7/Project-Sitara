# The rail corridor and the escape path

27 December 2026 · M2 · Physical revision `ca8b66ed` · [Measured corridor and references](../research/pad.md) · [Escape limits](../research/escape.md) · [How to play](../README.md)

On the development Mac run `python3 tools/desktop.py --mute`. On the browser open `flight.html`. From Earth press P, 8, Enter, then N and Enter twice. Close the flight desk with N. Watch the pitch, tower separation, main canopies and coast with 3 for safe acceleration. For the contrasting wind use the default mission and [hold at T−7](m2-inland.md). Revisit the decision and release the hold with H for a normal ascent. Use the earlier build for saves from `3688a2e4`.

## What moved

The rail direction now sets the pedestal, ground hardware, restrained rocket orientation, initial angular velocity in body coordinates, arm route, doors, deck lamps, fixed mounts, shaft acoustic obstruction, vent, water and deflector directions. The two renderers share the physical installation. The pitch impulse acts in vehicle axes. Wind, surface position, sunlight and navigation remain geographic. The actual trajectory changes. Every phase start was regenerated from its command history. We left the wind and landing criteria alone.

The old setup had a reproducible intersection. At tick 4765 a diagonal brace crossed the inland middle main near (41.609, −54.773, 25.700) m in ENU. Replaying this exact fabric with only the brace turned cleared it. Then the new simulated descent cleared it too. Both meshes passed, 10,240 and 2,560 triangles. Run the following from the repo after building the pilot and browser physics.

```sh
python3 tools/site_data.py --compare
python3 tools/rail_survey.py
python3 tests/abort.py --pilot build/native/pilot --compare build/wasm/pilot.mjs --output artifacts/rail/escape
build/native/pad_escape
node build/wasm/pad_escape.js
python3 tests/escape_run.py build/native/escape_run
node web/test/brace.mjs
```

To reproduce the two controls, generate `artifacts/revisit/native/flight.json` using `tests/abort.py` and the pilot from commit `3a7bd42`. From web pass that file as `../artifacts/revisit/native/flight.json` to `node test/brace.mjs`, first with `--expect-intersection` and then with `--registered`. Compare `artifacts/verify/rail-{brace,bounds,bound-wasm,raw,calibration}.log` on the development machine.

| 20 Hz envelope test | Closest in flight | Closest from rig start | Outcome |
| --- | ---: | ---: | --- |
| Ordinary inland | 20.12 m | 81.59 m | Land impact at 4801, T+187.05 |
| Exercise offshore | 19.87 m | 245.11 m | Water at 4894, T+191.70 |

At each step join the previous and current axis-aligned bounds for the crew module, ten deployment bodies, attached line spans and cover. Check against four 22 m square posts from −9 to +126 m relative to the deck and the perimeter cable volumes. The separate test transform uses the independently rounded 45°. Results describe clearances between modeled volumes on these runs. Detached motors, snagging, exact structural deflection, fabric beyond the assumed bounds, arbitrary winds and sub-step curvature remain unverified. This is no operational safety assessment.

## Regression flights

```sh
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --output artifacts/rail/full
python3 tests/mission.py --native build/native/pilot --wasm build/wasm/pilot.mjs --restore orbit entry afloat recovered --exercise --output artifacts/rail/early
for pilot in build/native/pilot build/wasm/pilot.mjs; do
  python3 tests/phase_starts.py --day artifacts/rail/full --short artifacts/rail/early --escape artifacts/rail/escape --pilot "$pilot" --output "artifacts/rail/starts/$(basename "$pilot")"
  python3 tests/attitude_console.py --native "$pilot" --quick
  python3 tests/attitude_console.py --native "$pilot"
done
```

Native and WebAssembly agreed on all commands, snapshots, stops, seat transfers and events, including four separate loads in each return and every phase start through completion. Both rejected the previous recovered recording via `--incompatible artifacts/pass/reference-3688/recovered.sitara`.

| Run | Water tick | Last transfer tick | Events |
| --- | ---: | ---: | ---: |
| Full | 5106282 | 5146158 | 381 |
| Early | 245999 | 283650 | 154 |
| Escape | 4894 | 93714 | 119 |

The full flight arrived at 14.62648° N, 72.03577° E, 942.3 m and +1.449 s from the final prediction. The new approach exceeded the old boat test window. The measured route is 1471.84 m for a 1470.16 m chord. The check now compares the path to the actual separation, limits excess distance and checks the measured length to 0.1 m. The initial attitude also changed the turn. The immediate-count pointing case locks on 177895 and crosses into daylight on 234239. Interrupting after 9.95 seconds and restoring power one tick later gives a fix on 234638, three ticks later on 234640. See `artifacts/verify/route-{full,early}.log` and `rail-{starts-native,starts-wasm,abort,web-attitude}.log`.

## Desktop and browser

Rebuild with `cmake --build build/native`, `cmake --build build/wasm` in the initialized emsdk environment, `python3 tools/desktop.py --build`, `python3 tools/web_data.py` and `npm --prefix web run build`. Use `python3 tools/desktop.py --mute --offscreen` with one proof switch per run. The tool now accepts individual proof modes and rejects combinations that would dispatch the wrong test. Mac passed `--route`, `--cabin`, `--descent-test`, `--rescue-test`, `--track` and `--launch`. Repeat `--probe`, `--escape-test`, `--inland-test` and `--sound` on High and with `--low --size 1024x576`. Inspect `artifacts/ue/offscreen`. Both presets showed the stack leaving the same installed support, cover departure, canopies by the shore and transfer report. At inland impact the Mac terrain looks bare. The web canopies clear the metalwork but generated trees occupy apparent bare ground.

From web, set BASE to the local preview, FLIGHT to `../artifacts/rail/full/native`, REF to `../artifacts/rail/escape/native/flight.json` and ART to a separate subdirectory under `../artifacts/rail/views` per script. Run `node test/<name>.mjs` for escape, inland, services, walk, descent, rescue, return, attitude, water, sound and cross-runtime. The WebGPU and WebGL 2 captures include narrow and touch controls. Compare `python3 tests/parity.py --wasm artifacts/rail/views/cross-runtime/{high,low}.json artifacts/ue/offscreen/{high,low}/probe.log`. Both clients matched 16 states, 34 events and 93 positions. Maximum discrepancy 0.00000812 m rounded. This compares clients to the pilot. It does not imply real-world survey precision.

A receiver placed at the installed vent caught an acoustic offset. Rotating the source and the lift occluder fixed it. A separate wind iteration checks each microphone. The Mac 48 kHz callbacks measured 5.220625 s after release at the remote camera and 0.124958 s at the tower. The solver reported 5.220612 and 0.124950 s. Both passed the mute, mono, pause, vacuum and seat transitions. No speaker or microphone was used. Chrome worklets measured 5.220583 and 0.124958 s in the corresponding desktop views.

The 393 × 852 browser view also measured 5.220583 s at the remote camera. Both CTest runs passed after the acoustic fix, 75 native and 74 WebAssembly. Run `ctest --test-dir build/native --output-on-failure` and repeat in `build/wasm`. See `artifacts/verify/rail-final-suite{,-wasm}.log`, `rail-web-*.log` and `rail-final-sound*.log`. These are development builds on one Mac. No Windows, low-end hardware, refreshed standalone distribution or release claim.

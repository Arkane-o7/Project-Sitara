# M2 · Fly the electrical and air systems

27 December 2026 · Q02, Q03, Q06, Q09, Q11, Q16, Q19, Q20, Q22, Q24, Q25, Q30, Q36, Q37, Q40. [Model and earlier headless checks](m2-habitat.md) · [Array reconstruction](m2-arrays.md) · [Evidence and assumptions](../research/orbit.md).

## Take a shift

From Earth press Enter to begin. Press Enter three times to board, check and count down, then 3 for the fastest permitted rate. Return to 1× with 1 near T+13 minutes and look for the solar wings opening as the orbital module separates. Enter the seat with X. F4 or D-pad Down shows the air, temperature, supplies, source, draw and eight switches. On a phone use Systems. The panel reads the same state in flight as the portable pilot.

Try disconnecting the scrubber in free flight. The pressure of carbon dioxide rises. A new alarm restores real time. Press 1 to request real time before acknowledging, since Z permits the previous warp request to resume. Reconnect the scrubber and monitor the fall. Switch the experiment on and compare demand in shadow. The bus requires a second confirmation before opening. A dark seat can still reach the breaker. These controls and thresholds are rehearsal estimates.

## Rebuild and exercise

Follow the native, web, asset and desktop build instructions in [README](../README.md). Both pilots, the native library, both vehicle packs, both clients and the archive must agree. The current mission is `gaganyaan.rehearsal.01` revision 1, model `d9254509e97eb1004befc96341d201080f764a6efbb6a65b2d12daac743ee32c`. Keep M1 recordings with their old build. A replay comparison against the previous Mac model (`9c0182d9f84e`) correctly failed.

```sh
python3 tests/scenario.py
python3 tests/portable.py
python3 tests/habitat.py build/native/pilot
python3 tests/coast72.py --native build/native/pilot --wasm build/wasm/pilot.mjs --output artifacts/arrays/endurance
build/native/coast --sensitivity
python3 tests/cabin.py build/assets
python3 tests/desktop_data.py
python3 tools/desktop.py --demo systems --offscreen --size 1920x1080
python3 tools/desktop.py --demo systems --offscreen --low --size 1280x720
npm --prefix web run build
# Serve the build on 4173 in a second terminal.
(cd web && BASE=http://127.0.0.1:4173 ART=../artifacts/systems/webcuts node test/systems.mjs)
```

The controller exercise uses the real game input path and stops at prescribed ticks to compare with both command-line pilots. It excludes screenshot I/O and checkpoint frames from active timing. Browser tests use deterministic clock steps. Neither measures frame pacing under normal player input.

## Observations

- Native and WASM CTest each passed 24/24. `artifacts/orbitlive/{native,wasm}.log`. Normal, held and failed trajectories cross-loaded, maximum sampled position difference 1.992 × 10⁻⁷ m. The 72-hour run matched 140 ordered events through tick 5362000, including replay and cross-loading. Maximum position and velocity differences 0.000742 m and 8.45 × 10⁻⁷ m/s. Independent DOP853 difference up to 0.15924 m, 0.000181 m/s. The every-tick check measured apsides between 388873.379 and 410730.513 m, minimum service fraction 0.848286. Varying density by factors 0.5 and 2 displaced the endpoint by 2191 m and 4383 m. Removing J2 displaced it 4841 km. See `artifacts/arrays/{portable,long,sensitivity}.log`. Numerical agreement cannot establish the real trajectory.
- Editor High 1920 × 1080 and Low 1280 × 720 passed at 30 Hz input. `artifacts/systems/focus.log` and `focus-low.log`, capture sets in `artifacts/ue/offscreen/systems-30-*-proof`. Each recorded 138 observations, 60 ordered events, 5734 active frames, 1054 state samples and 124 independent apsides comparisons over 1.241172 turns. The simulation released at tick 2400 and ended the exercise in orbit at 204350 with perigee 389055.64 m, apogee 408066.83 m. The new F4 binding first triggered Unreal's detail-lighting debug mode. Reserved the key, checked colour against `artifacts/systems/colour.jpg` and reject unexpected rendering mode changes in every demonstration.
- The 12 imported layer transforms matched seven snapshots. At half travel the inspector selected SM and cut live geometry. After ten ticks, High wing cap triangles went from 1874 to 1954, Low from 946 to 942. Checked oblique sections, reset and exact unchanged state on returning. The two section views sample different poses of the same flight.
- The controller rejected switches during ascent and pause. CO₂ rose above the assumed 550 Pa threshold at tick 192337. When observed at tick 192350 it was 550.33 Pa and the effective rate was 1×. Acknowledging restored the requested 1000×. The reading continued to rise until the scrubber was restored. It reached 290.20 Pa by 204350. The guarded bus tripped a separate caution and darkened the gauges. Restoring the bus returned consumption to 950 W, radio off yielded 830 W and running the experiment with radio on yielded 1470 W. All values come from simulation.
- Chrome WebGPU 1280 × 720, WebGL 2 at 1024 × 576 and emulated touch at 393 × 852 and 320 × 568 exercised guarded commands, recovery, responsive layout, projection bounds, switching and cuts. CO₂ sampled 689.92 Pa and 248.92 Pa after the longer browser intervals. Same three power draws. A 393 px portrait could grow to 473 px and hide controls. Reflowed the panel, kept 44 px targets and tested tap access. See `artifacts/systems/{portrait,viewport,livecuts}.jpg` and `webcuts.log`. These emulations do not establish phone performance.
- A first standalone Low run passed. High instead timed out on the pad. `artifacts/systems/failure.jpg` shows the orange selection on Explore before Enter. The viewport ignored outside key events but continued reading cursor position. The new focus test failed this screenshot with red-channel readings 41 and 255 for Begin and Explore. Suppressed pointer polling in automated title runs, initialize live hover on the first frame and reject an unexpected destination immediately. The earlier run is retained under `artifacts/package/checks/systems`.

## Regressions and comparisons

- Regenerated Mac high and low replay and map frames for this pilot with `python3 tools/desktop.py --packaged --archive artifacts/package/systems --replay-test`, repeated for `--map-test` and both with `--low`. At tick 178000 pressing Page Up twice formerly reached 65639. The test correctly failed at 114304. The headless records show cutoff and coast start still at 65639, new eclipse boundaries at 71010 and 114304 and certification at 176438. Check the penultimate distinct event from the independent pilot and retain the exact cutoff check. Browser walks back across the additional markers to 65639. Retained the failing comparisons in `artifacts/systems/old-{marks,replay}.log`.
- Ran `cd web` then `BASE=http://127.0.0.1:4173 UE=../artifacts/package/checks/systems ART=../artifacts/systems-v2/reg-replay node test/replay.mjs`. Repeated with `orbit`. WebGPU, WebGL 2 and touch simulation matched. Also ran study on 4173 and native bridge 4174, lab, flight, walk, ingress, cross-runtime with `tests/parity.py`, cadence, handling, track, persistence, title, control, sound and services against the rebuilt web distribution. Logs in `artifacts/systems-v2/reg-*.log`. The 4096-action recording round-tripped. Missing or incompatible data remains unavailable. Vite still warns about the 924.36 kB rendering chunk, 252.87 kB gzip.

## Mac Development package

```sh
python3 tools/package_game.py --output artifacts/package/focus
python3 tools/package_game.py --verify-only --output artifacts/package/focus
verify_sitara_package() {
  python3 tools/desktop.py --packaged --archive artifacts/package/focus "$@"
}
verify_sitara_package --demo systems --offscreen --size 1920x1080
verify_sitara_package --demo systems --offscreen --low --size 1280x720
verify_sitara_package --title-test
verify_sitara_package --files-test
verify_sitara_package --replay-test
verify_sitara_package --inspect
```

All six tests passed after the focus correction. The first two render offscreen. Windowed tests cover title, files, replay and inspection. Each archive run has its own settings and recording folder. Local proof in `artifacts/package/checks/focus`. Compared the four systems runs with `tests/flight_matrix.py` functions `proof` and `compare`. All 76 distinct named checkpoints, event and command digests, all 138 ordered states including repeated labels, 1054 history samples and the 922-byte recording matched. Maximum measured WASM position difference across controller checkpoints was below 1.89 × 10⁻⁷ m. Checked `artifacts/systems/macHigh.jpg`, `mac-panel.jpg` and `mac.jpg` for both deployment levels, cabin warning, loss of power and the inspector.

The save path times serialization, initial write, full device flush, close and verification and rename. High and Low packaged flushes took 12.029 ms and 4.447 ms in these proofs. No relaxation of the durability check. Keep the earlier [observed stall](m1-performance.md) open. Engine warnings include sample-rate query and audio undersupply during some heavily loaded checks. These runs used mute and do not validate audio output. Hardware here is [the same Mac](m1-performance.md). Windows, entry, actual spacecraft communication support, physical phone interaction and low-end frame budgets remain unverified.

The checked copy replaced the default local archive. Verified `python3 tools/package_game.py --verify-only` and repeated `python3 tools/desktop.py --packaged --title-test` including the Earth and pad checks. See `artifacts/systems/local.log`. Matching CLI builds are under `artifacts/pass/reference-d925`. Local application, CLI builds, captures and source photography stay out of source control.

# M1 H · Four flights from the controller

27 December 2026 · Q01, Q03, Q05, Q06, Q12, Q14, Q19, Q22, Q24, Q30, Q32 and Q40

The first three routes ended in verified orbit. The fourth reached 421.44 km and would intersect Earth. These are **game results** from `gaganyaan.rehearsal.01` revision 1, seed 271226, with the [estimated ascent model](m1-ascent.md). The failure is a deliberate instructor exercise. The predicted intersection makes no landing-site claim.

## Run it

Run `python3 tools/desktop.py --packaged` from the project folder. See the [controls](../README.md). Press Enter from Earth to visit the pad. Use P outside the cabin for a directed launch, C to choose the camera yourself, K for control and L for the orbit map. F5 writes a recording. Close the menu with U and open the report with F6.

To repeat the checks, build the native and WebAssembly pilots and desktop data, then package a fresh Development game. Choose an unused archive name. These automated runs have their own settings and recording folders. They drive controller events until the actual outcome and then exit.

```sh
python3 tools/package_game.py --output artifacts/package/isolated
python3 tools/desktop.py --packaged --archive artifacts/package/isolated --demo visit --size 1920x1080 --offscreen
python3 tools/flight_bench.py proof --archive artifacts/package/isolated --offscreen
python3 tools/flight_bench.py compare --archive artifacts/package/isolated --offscreen
```

Omit `--offscreen` to run in windows. Keep the same choice across a set. Use `--demo manual`, `--demo hold` or `--demo arc` for the other paths. Use `--low --size 1280x720` for Low. See the [controller plan](../tests/demonstration.py). Time is quantized at 20 ticks per second. The presentation clock feeds 30, 60 or 144 steps per second into the regular flight update. This specifies the elapsed time offered to the update and says nothing about achieved FPS. The engine still renders every view. It advances only to the next input or observation, carrying unused time. Key and screenshot frames carry zero additional simulation time.

## Flights

| Controller route | What happened |
| --- | --- |
| First visit, 30 Hz | Walked under the stack, checked the HS.1 section and restored the lift approach, rode up, crossed the bridge, opened the hatch, boarded and secured three restraints. After readiness, P followed the service arms and launch. Release tick 2400, service cutoff 66839 and certification 177638. F5 saved at tick 180000. 74 observations, 40 events. |
| Manual, 60 Hz | Same commands and seed. Tower, distant view, follow, capsule and crown, then the HS.1 mount at 4940. At 5120 the booster separated. The viewpoint stayed on that body until impact and returned to the spacecraft. 83 observations. All 45 common labels matched the first visit, with identical ordered events and save bytes. |
| Hold, 60 Hz | Engineer N withdrew clearance at 640. Director H at 685 was refused. After review and a fresh poll, pause at 780 froze both clocks and state. Returned to crew and control with K. H at 1240 ended a 600 tick hold while weather evolved. Exactly one release at 1980 and certification at 177218. 69 observations, 53 events. |
| Miss, 30 Hz | U, Up, Enter twice started a new labelled instructor flight. A 7.7° pitch bias and cutoff at 680 s produced 24 events in 30 observations. At tick 14860 the 421443.55 m altitude and 429218.23 m apogee hid a −3207669.91 m perigee. Both flight and report showed the failure. No orbit certification. |

The first visit finished with perigee 391610.50 m and apogee 408646.19 m. Throughout qualification the model's osculating extremes stayed inside 388905.38–410465.18 m above the reference sphere. Combined SM and CM mass was 7938.655 kg with an estimated 1138.655 kg of SM propellant. The hold shifted the final apsides to 391557.15 and 408781.28 m. The paths differ because the world advanced. See the [scenario band](../missions/gaganyaan/reference.json) and [orbit map](m1-map.md).

## Checks and evidence

Use `artifacts/package/checks/` locally. Under each route, `views.jsonl` records controller and display state. `history.jsonl` records timed snapshots including mass, flight conditions and orbital quantities. The analyser extracts adverse events, holds and controller notices to `warnings.json`, which can be empty on an uneventful mission. `events.json`, `commands.json`, the F5 recording and `final.sitara` preserve the timeline. `index.json` contains independent orbit checks and content hashes. `frames.csv` and `probe.log` are raw observations.

- **Pass on the first packaged High runs.** `flights/` contains the 1920 × 1080 windowed captures on macOS 27.3 (26C62), M4 Max, 36 GiB, Metal 4, UE 5.9 Development, Apple Clang 21. Replayed each command sequence in separate native and WASM pilot processes. Native snapshots, state after restoring, command order, event order and save bytes agreed. Across the four routes the largest measured WASM position difference was 4.23 × 10⁻⁷ m and velocity difference 4.97 × 10⁻¹⁰ m/s or less.
- **Independent orbit check.** Recomputed both apsides from simultaneous inertial positions and velocities. Checked direction and accumulated angles between samples through unpowered coast. Initial 30 Hz sampling gave only 89 readings. Added observations every five simulated minutes. The new nominal sample set has 99 readings, 1.021324 revolutions and maximum apsis difference below 0.000001 m. The held flight covered 1.025115 turns. Mass checks use the sum of attached parts. The negative arc also failed the independent calculation.
- **Fail then pass on resolution.** The original 1080p request yielded a 1500 × 1125 window with a 1179 × 884 scene. The runner now requests the exact window and both scaling fractions. The scene view extension reads the actual view and output rectangles on the render thread. Every active frame must match both requirements.
- **Interrupted tests.** Low manual stopped at tick 8462 and Low hold at 18316 without a simulated pause or recorded flight failure. The initial instrumentation could not distinguish an unsolicited menu from another stopped state. Offscreen manual passed on the same executable with all 53 labelled states matching High. The subsequent test runner excludes viewport input during unattended tests only and records the stopped condition. Keep the failed logs under `flights/`. The precise initiating input was not established.
- **Adjacent regression pass.** `dawn/desktop-*.log` covers 31 packaged checks on the preceding interactive build. Both tiers ran title, probe, camera and director, inspection, track, desk, audio, files, replay, map, walk, cabin, survey and launch. High also ran controller keys.

## Visual comparison

Inspected actual UE frames in `artifacts/pass/visit-iso.jpg`, `full-route-dual.jpg`, `manual-hd.jpg`, `metal-manual.jpg`, `hold.jpg` and `miss.jpg`, plus the original route PNGs. The view labels below correspond to [the shot list](../VISUAL_DIRECTION.md). These are working rehearsal views.

| View | Observed and still to refine |
| --- | --- |
| V01 | The vent plume separates from the white stack against the predawn blue. The foreground apron still looks sparse. No ground worker yet. |
| V02 | Railings converge on the hatch with a lightning tower visible between posts. The hatch and neighbouring walls are uniformly clean. Recheck the sea sightline. |
| V03 | Each seat bezel frames door, restraint and poll indications even on Low. Crew visor response and speech remain open. |
| V04 | Remote towers bracket the stack. Ignition vapour obscures the foot before the vehicle rises. See the separate [propagation study](../research/acoustics.md) for sound. |
| V05 | The camera follows the nose through the tower top. The distant smoke loses definition on Low. |
| V06 | Booster motion diverges on both presets. The horizon advances under the retained mount. The dark frame edge makes the scale of clearance hard to read. |
| V07 | The high ascent view keeps the curved blue edge and later cloud deck. The vehicle is almost black during part of ascent. Check its exposure against shadowed surfaces. |
| V08 | Earth lights and a new terminator appear behind the evolving globe track. The module has a bright ring in shadow. A daylight and night pair from a cabin window still needs review. |
| V09 | Both internal tank volumes appeared within the section. Home restored the full model and the walk resumed at the lift. Detail around supports remains illustrative. |
| Desk and failure | The refused clearance produced a text reason. On the high arc the report identified the surface intersection above 400 km. |

See the open [model and sound issues](../KNOWN_ISSUES.md). No new third-party assets were introduced.

## Timing boundaries

`python3 tools/flight_bench.py time --archive artifacts/package/isolated --resume --offscreen` runs the four flights without screenshots three times on both graphics presets after the proof set. `report` rechecks the results. No numerical performance claim from a screenshot pass. Record offscreen draw timing separately from windowed frame delivery. An offscreen Mac run does not measure display presentation, actual Windows play or low-end hardware.

The active sample contains regular flight updates. Start and action intervals, including F5, are retained separately and the complete session after opening includes them. Draw count differences come from the render-thread callback. CPU wall time uses the interval between game updates. The GPU and thread counters are the latest samples available. Report nearest-rank p95 and p99, ordinary median and all intervals over 100 ms. Process working set and peak are sampled every 60 game frames, texture counters every 60 renders. Metal reports zero local dedicated memory here, leaving full GPU residency unresolved.

At 1000× the guided flight spent only two active samples in external coast before and after the map. Extend this workload before evaluating steady orbital cost. Keep cold start, timing, physical device checks and visual corrections in the M1 follow-up. The full mission still needs M2 and subsequent milestones.

## Rebuild and retry

**Pass.** In `isolated/offscreen` the rebuilt game (executable SHA-256 `147c580064cab691a6f9719b6cb892b501e99efe2a72761e4c853d36838ace53`) reproduced all four windowed High flights from `flights`. The visit, manual flight, hold and miss matched at 46, 53, 45 and 25 labels respectively and each save was byte-identical. The executable includes test-only viewport isolation. The normal keyboard and controller path stays enabled during play.

In a temporary copy of the held flight, changed a snapshot seed, a command tick and an event tick, removed the title hash and truncated the final recording in separate trials. The verifier rejected all five and accepted the original on retry. After the complete matrix, run `python3 tests/flight_matrix.py artifacts/package/checks/isolated/offscreen` to repeat the negative tests and matrix checks. Low and 144 Hz proof completion plus three-pass timing are tracked separately.

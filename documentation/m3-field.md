# Engineering survey · six stations

## How to play in the browser

In [Web-06](http://127.0.0.1:4193/flight.html) or a fresh development build, start **Begin mission**. Before boarding, press **E** or choose **Camera → Engineer**. From one of the First Pad aerial views this starts on that pad. From the crew's launch site it starts at the left spray bar. The small plan uses the same permitted areas as the walk. A white pointer gives position and facing. The dashed line points to the nearest target. Rings indicate measuring stations, crosses mark the model features.

- Use **WASD**, turn by dragging or with the arrow keys and press **Home** to face the current target. The forward and back buttons support hold or the keyboard settings' tap mode. **T** turns around.
- Come to rest within 1.2 m of a numbered station. Use **F**, **Enter** or **Log range**. A measurement is the horizontal distance from your actual standing position to the target in the model. The event log records the station number and the distance on the same tick. The stored value stays fixed as you walk.
- To skip the walk, choose a station in the lower left or press **F** again. Travel among all six is optional. From point 4 the safe walk area goes around the open end of the trench to point 5 and up the far side to 6. The first and last three points are on different pads. Fast travel does not move the crew or advance the clock.
- **K** goes to the vehicle engineer's desk. **C** returns to the crew. Use **F5** to save. The default pilot exercise can still board directly. This survey is independent of the assembly checks and flight director poll.

The sight lines, places and walking speed are described in [the evidence and limits](../research/field.md). The distances use the original in-game meshes and reconstructed dimensions. This is an optional familiarization exercise. It does not imply access to a real loaded launcher.

## Reproduction

From the [normal native and Wasm builds](../README.md), stage both new pilot files and the site data. Use the actual preview port. Stop if either local quiet check reports active hours. Web-06 contains this work.

```sh
python3 tests/field.py build/native/pilot --compare build/wasm/pilot.mjs
python3 tests/field.py build/wasm/pilot.mjs --compare build/native/pilot
python3 -Werror tests/field_mesh.py build/assets build/native/pilot
ctest --test-dir build/native -C Release -j 2 --output-on-failure
ctest --test-dir build/wasm -C Release -j 2 --output-on-failure
cd web
export BASE=http://127.0.0.1:4185
node --experimental-strip-types test/walking-input.mjs ../build/native/pilot
node --experimental-strip-types test/walking-input.mjs ../build/wasm/pilot.mjs
for suite in field walking-resume first-visit walk keyboard-route controller control ingress track
do ART=../artifacts/verify/field-check-$suite node --experimental-strip-types test/$suite.mjs || exit 1
done
```

## Browser and core evidence

28 December 2026 UTC. In `artifacts/verify/field-red.log` the previous native pilot rejected the new action. In `field4-red-field.log` the previous UI lacked an engineer option. On the integrated build the pilot consumes actual commands, movement is limited to real time, and four substeps per 50 ms simulation tick bound movement to 16.375 mm increments. An engineer has separate feet and heading. The recorder reconstructs the six measurements from the input log. The movement command has its existing ID and the optional field command is 50 on the service target. Keep recordings made using that command with this build or newer. Earlier clients are unaware of the added command.

The first pass (field4) ran 91 native and 87 Wasm tests. The geometry test reads the walk boundaries from the pilot then checks both exported LODs. The browser survey tests issued ordinary player inputs in 1280 × 720 WebGPU and 1024 × 576, 393 × 852, 320 × 568, 844 × 390 and 568 × 320 WebGL 2. Observed all six marks, paused motion, separate crew and engineer positions, station handoff, aerial return and boarding. Touch viewports use headless Chrome on the Mac. They cannot certify phone hardware. See the local contact sheets `field5-views.jpg`, `field6-phone.jpg` and `field6-side.jpg`.

A broader resume check in `field8-walking-resume.log` caught two neutral commands on load. Resetting input history only at a recording seek now sends one. The field9 resume check preserved the original bytes and brought the engineer to rest at tick 26 with the saved reading intact. The initial field6 walk binding invocation omitted the pilot argument. The corrected native and Wasm calls in field7 passed, as did the crew route, control, ingress and camera track. The logged distance was originally formatted from the current position even after the player moved. The additional test in `field9-stale.log` required a separate stored value. It now comes from the measurement event.

After the stored-range change, the complete field10 passes ran 91 native and 87 Wasm cases, 65 observations in both transfer directions, the two mesh checks, TypeScript, six browser layouts and all three walking resumes. The saved tick-26 field stop came back with its original bytes and first flagged observation. The field10 evidence is under `artifacts/verify`.

## Unreal survey

In the current development checkout, start `python3 tools/desktop.py --mute` after preparing and building the desktop game. Use **E** before boarding. On foot, use **WASD**, arrows and **Home** as in the browser. **F** or **Enter** records a range or goes to the next point. **1** through **6** move directly. **K** opens the telemetry desk, **C** returns to the pilot and **Tab** hides the plan. The installed desktop package predates the walk. A physical gamepad and small desktop windows remain untested.

28 December 2026 UTC. Initially the former 111-input route had no survey observations. The new route must log all six points from ordinary key commands, take one 1.31 m stride, rotate, recenter, pause, use the desk, return and board. A native compile failed in fm1 because of private heading access. A read-only accessor fixed this. After the capacity check below, the following completed.

```sh
python3 tests/desktop_suites.py
python3 tests/storage_test.py
python3 tools/desktop.py --mute --build
python3 tools/desktop.py --mute --offscreen --ground-test
python3 tools/desktop.py --mute --offscreen --ground-test --low --size 1024x576
python3 -Werror tests/field_camera.py artifacts/verify/field11-field artifacts/verify/fm2-ground{,-low-1024x576}
```

Both Unreal runs matched the solver in 132 observations and checked 2,616 components each. The input recording reached 92 events after 621,027 ticks. The independent comparison reconstructed the tangent frame from the parked tower and pad coordinates and tested 18 field eyes on each Mac run and 36 across the six browser layouts. Maximum error was 0.0201 mm in applied eye position and 2.47 × 10⁻⁹ in the forward unit vector. The High pass ran the eye comparison as a separate command. The Low pass also ran it during the ground suite. The High and Low wheel-light checks passed. Seated role transfer and subsequent crew boarding remain in the proof.

Local evidence lives in `artifacts/verify`. See `fm1-predict.log`, `fm1-cross.log`, `fm2-build.log`, `fm2-ground-test{,-small}.log`, `fm2-joint.log` and `fm2-pixels.log`. Inspect `fm2-stations.jpg` and `fm2-small.jpg` or source frames 102–122 in the two fm2 ground directories. The map and ranges are readable at these resolutions. The First Pad posts are plainly blocky at eye level, the spray bars need more fittings, and the optical feed at the desk is too bright. Both pads still need independent matched ground references. These are measurements inside a training model.

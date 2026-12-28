# Engineering survey · six stations

## How to play in the browser

In a fresh development build, start **Begin mission**. Before boarding, press **E** or choose **Camera → Engineer**. From one of the First Pad aerial views this starts on that pad. From the crew's launch site it starts at the left spray bar. The small plan uses the same permitted areas as the walk. A white pointer gives position and facing. The dashed line points to the nearest target. Rings indicate measuring stations, crosses mark the model features.

- Use **WASD**, turn by dragging or with the arrow keys and press **Home** to face the current target. The forward and back buttons support hold or the keyboard settings' tap mode. **T** turns around.
- Come to rest within 1.2 m of a numbered station. Use **F**, **Enter** or **Log range**. A measurement is the horizontal distance from your actual standing position to the target in the model. The event log records the station number and the distance on the same tick. The stored value stays fixed as you walk.
- To skip the walk, choose a station in the lower left or press **F** again. Travel among all six is optional. From point 4 the safe walk area goes around the open end of the trench to point 5 and up the far side to 6. The first and last three points are on different pads. Fast travel does not move the crew or advance the clock.
- **K** goes to the vehicle engineer's desk. **C** returns to the crew. Use **F5** to save. The default pilot exercise can still board directly. This survey is independent of the assembly checks and flight director poll.

The sight lines, places and walking speed are described in [the evidence and limits](../research/field.md). The distances use the original in-game meshes and reconstructed dimensions. This is an optional familiarization exercise. It does not imply access to a real loaded launcher.

## Reproduction

From the [normal native and Wasm builds](../README.md), stage both new pilot files and the site data. Use the actual preview port. Stop if either local quiet check reports active hours. This development work is newer than Web-05.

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
